import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {
  AnexoAviso,
  EstadoChatClube,
  EventoSistemaClube,
  MensagemClube,
  TipoMensagemClube,
} from "../../types/motoclube";
import {toIso, toIsoOrNull} from "./mapper";

const CLUBES = "motoclubes";
const MEMBROS = "membrosmotoclube";

const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

const toMensagem = (snap: DocumentSnapshot): MensagemClube => {
  const d = snap.data() ?? {};
  const a = d.anexo as Record<string, unknown> | null | undefined;
  const e = d.evento as Record<string, unknown> | null | undefined;
  return {
    id: snap.id,
    tipo: d.tipo === "aviso" ? "aviso" : d.tipo === "sistema" ? "sistema" : "normal",
    autorId: typeof d.autorId === "string" ? d.autorId : null,
    texto: String(d.texto ?? ""),
    evento: e && typeof e.tipo === "string" ?
      {
        tipo: e.tipo as EventoSistemaClube,
        ...(typeof e.refId === "string" ? {refId: e.refId} : {}),
      } :
      null,
    anexo: a && typeof a.id === "string" ?
      {
        tipo: a.tipo === "evento" ? "evento" : "role",
        id: a.id,
        titulo: String(a.titulo ?? ""),
        capaUrl: typeof a.capaUrl === "string" && a.capaUrl ? a.capaUrl : null,
        data: toIso(a.data),
      } :
      null,
    cientes: Array.isArray(d.cientes) ?
      d.cientes.filter((x): x is string => typeof x === "string") :
      [],
    apagada: d.apagada === true,
    apagadaPor: typeof d.apagadaPor === "string" ? d.apagadaPor : null,
    criadaEm: toIso(d.criadaEm),
  };
};

const toEstado = (snap: DocumentSnapshot): EstadoChatClube => {
  const d = snap.data() ?? {};
  const h = (d.avisosHoje ?? {}) as Record<string, unknown>;
  return {
    ultimaMensagemEm: toIsoOrNull(d.ultimaMensagemEm),
    ultimaMensagemTexto: String(d.ultimaMensagemTexto ?? ""),
    ultimaMensagemAutorId: typeof d.ultimaMensagemAutorId === "string" ?
      d.ultimaMensagemAutorId : null,
    ultimaMensagemTipo: d.ultimaMensagemTipo === "aviso" || d.ultimaMensagemTipo === "normal" ||
      d.ultimaMensagemTipo === "sistema" ? d.ultimaMensagemTipo as TipoMensagemClube : null,
    ultimoAvisoId: typeof d.ultimoAvisoId === "string" ? d.ultimoAvisoId : null,
    ultimoAvisoEm: toIsoOrNull(d.ultimoAvisoEm),
    avisosHoje: {
      data: String(h.data ?? ""),
      total: typeof h.total === "number" ? h.total : 0,
    },
  };
};

export type NovaMensagemClube = {
  tipo: TipoMensagemClube;
  autorId: string | null;
  texto: string;
  evento?: {tipo: EventoSistemaClube; refId?: string} | null;
  anexo?: AnexoAviso | null;
};

/**
 * SPEC 086 — chat do clube: `motoclubes/{id}/mensagens` e `chat/estado`.
 * Leitura e escrita só pela API.
 */
export class FirestoreClubeChatRepository {
  private mensagens(clubeId: string) {
    return firestore.collection(CLUBES).doc(clubeId).collection("mensagens");
  }

  private refEstado(clubeId: string) {
    return firestore.collection(CLUBES).doc(clubeId).collection("chat").doc("estado");
  }

  async estado(clubeId: string): Promise<EstadoChatClube> {
    if (!idValido(clubeId)) return toEstado({data: () => ({})} as DocumentSnapshot);
    return toEstado(await this.refEstado(clubeId).get());
  }

  /** Estados de vários clubes de uma vez (lista de Mensagens). */
  async estados(clubeIds: string[]): Promise<Map<string, EstadoChatClube>> {
    const ids = [...new Set(clubeIds.filter(idValido))];
    if (ids.length === 0) return new Map();
    const snaps = await firestore.getAll(...ids.map((id) => this.refEstado(id)));
    return new Map(snaps.map((s, i) => [ids[i], toEstado(s)]));
  }

  /**
   * Grava a mensagem e atualiza `chat/estado` numa transação. No aviso,
   * confere e conta o limite do dia (`dia` = YYYY-MM-DD de São Paulo).
   */
  async criarMensagem(
    clubeId: string,
    dados: NovaMensagemClube,
    controle: {dia: string; limiteAvisos: number; agora: Date},
  ): Promise<{ok: true; mensagem: MensagemClube} | {ok: false; motivo: "limite_avisos"}> {
    const ref = this.mensagens(clubeId).doc();
    const refEstado = this.refEstado(clubeId);
    const quando = Timestamp.fromDate(controle.agora);
    const r = await firestore.runTransaction(async (tx) => {
      const estado = toEstado(await tx.get(refEstado));
      const patch: Record<string, unknown> = {
        ultimaMensagemEm: quando,
        ultimaMensagemTexto: dados.texto.slice(0, 200),
        ultimaMensagemAutorId: dados.autorId,
        ultimaMensagemTipo: dados.tipo,
      };
      if (dados.tipo === "aviso") {
        const total = estado.avisosHoje.data === controle.dia ? estado.avisosHoje.total : 0;
        if (total >= controle.limiteAvisos) return {ok: false as const};
        patch.avisosHoje = {data: controle.dia, total: total + 1};
        patch.ultimoAvisoId = ref.id;
        patch.ultimoAvisoEm = quando;
      }
      tx.set(ref, {
        id: ref.id,
        tipo: dados.tipo,
        autorId: dados.autorId,
        texto: dados.texto,
        evento: dados.evento ?? null,
        anexo: dados.anexo ?
          {...dados.anexo, data: Timestamp.fromDate(new Date(dados.anexo.data))} :
          null,
        cientes: [],
        apagada: false,
        apagadaPor: null,
        criadaEm: quando,
      });
      tx.set(refEstado, patch, {merge: true});
      return {ok: true as const};
    });
    if (!r.ok) return {ok: false, motivo: "limite_avisos"};
    return {ok: true, mensagem: toMensagem(await ref.get())};
  }

  async buscarMensagem(clubeId: string, id: string): Promise<MensagemClube | null> {
    if (!idValido(clubeId) || !idValido(id)) return null;
    const snap = await this.mensagens(clubeId).doc(id).get();
    return snap.exists ? toMensagem(snap) : null;
  }

  /** Da mais nova para a mais antiga. `antes` = `criadaEm` ISO da última da página anterior. */
  async listarMensagens(
    clubeId: string,
    antes: string | null,
    limite: number,
  ): Promise<MensagemClube[]> {
    if (!idValido(clubeId)) return [];
    let q = this.mensagens(clubeId).orderBy("criadaEm", "desc");
    if (antes) q = q.startAfter(Timestamp.fromDate(new Date(antes)));
    const snap = await q.limit(limite).get();
    return snap.docs.map(toMensagem);
  }

  async apagarMensagem(clubeId: string, id: string, por: string): Promise<boolean> {
    const ref = this.mensagens(clubeId).doc(id);
    const refEstado = this.refEstado(clubeId);
    return firestore.runTransaction(async (tx) => {
      const [snap, sEstado] = await Promise.all([tx.get(ref), tx.get(refEstado)]);
      if (!snap.exists || snap.get("apagada") === true) return false;
      tx.update(ref, {texto: "", anexo: null, apagada: true, apagadaPor: por});
      if (sEstado.get("ultimoAvisoId") === id) {
        tx.update(refEstado, {ultimoAvisoId: null, ultimoAvisoEm: null});
      }
      if (sEstado.get("ultimaMensagemTipo") !== null && sEstado.get("ultimaMensagemEm") &&
        toIso(sEstado.get("ultimaMensagemEm")) === toIso(snap.get("criadaEm"))) {
        tx.update(refEstado, {ultimaMensagemTexto: "Mensagem apagada"});
      }
      return true;
    });
  }

  /** Só aviso ainda não apagado. Idempotente. */
  async marcarCiente(clubeId: string, id: string, uid: string): Promise<boolean> {
    const ref = this.mensagens(clubeId).doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.get("tipo") !== "aviso" || snap.get("apagada") === true) return false;
    await ref.update({cientes: FieldValue.arrayUnion(uid)});
    return true;
  }

  /** Quantas mensagens depois de `desde`, até `teto`. */
  async contarDesde(clubeId: string, desde: string | null, teto: number): Promise<number> {
    if (!idValido(clubeId)) return 0;
    let q = this.mensagens(clubeId).orderBy("criadaEm", "desc");
    if (desde) q = q.where("criadaEm", ">", Timestamp.fromDate(new Date(desde)));
    const r = await q.limit(teto).count().get();
    return r.data().count;
  }

  async marcarLido(clubeId: string, uid: string, agora: Date): Promise<void> {
    const ref = firestore.collection(MEMBROS).doc(`${clubeId}_${uid}`);
    await ref.update({ultimaLeituraChatEm: Timestamp.fromDate(agora)});
  }

  async silenciar(clubeId: string, uid: string, silenciado: boolean): Promise<void> {
    await firestore.collection(MEMBROS).doc(`${clubeId}_${uid}`)
      .update({chatSilenciado: silenciado});
  }
}
