import type {DocumentSnapshot, Transaction} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {
  camposBuscaClube,
  gruposCom,
  lerGrupos,
  lerResumoUsuario,
  resumoUsuario,
  statusEfetivo,
  tipoDe,
} from "../../lib/motoclube";
import {normalizarBusca} from "../../lib/busca-piloto";
import type {
  ConviteMotoclube,
  MembroMotoclube,
  MotivoEncerramentoMembro,
  Motoclube,
  MotoclubeCreate,
  MotoclubePatch,
  PapelMotoclube,
  StatusConviteMotoclube,
  TipoClube,
} from "../../types/motoclube";
import type {
  MotoclubeRepository,
  ResultadoAceiteConvite,
  ResultadoCriarClube,
  ResultadoEncerrar,
} from "../interfaces/motoclube.repository";
import {toIso, toIsoOrNull} from "./mapper";

type ResultadoAprovar =
  | {ok: true; clube: Motoclube}
  | {ok: false; motivo: "ausente" | "status" | "expirada" | "ja_membro" | "clube_inativo"};

const CLUBES = "motoclubes";
const MEMBROS = "membrosmotoclube";
const CONVITES = "convitesmotoclube";
const SOLICITACOES = "solicitacoesclube";
const USERS = "users";

const idMembro = (clubeId: string, uid: string): string => `${clubeId}_${uid}`;
const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

const numero = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const toClube = (snap: DocumentSnapshot): Motoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    slug: String(d.slug ?? ""),
    nome: String(d.nome ?? ""),
    nomeBusca: String(d.nomeBusca ?? ""),
    sigla: String(d.sigla ?? ""),
    siglaBusca: String(d.siglaBusca ?? ""),
    tipo: tipoDe(d.tipo),
    chatAberto: d.chatAberto === true,
    brasaoUrl: String(d.brasaoUrl ?? ""),
    capaUrl: typeof d.capaUrl === "string" && d.capaUrl ? d.capaUrl : null,
    cidade: String(d.cidade ?? ""),
    uf: String(d.uf ?? ""),
    sedeLat: numero(d.sedeLat),
    sedeLng: numero(d.sedeLng),
    anoFundacao: numero(d.anoFundacao),
    descricao: String(d.descricao ?? ""),
    instagram: typeof d.instagram === "string" && d.instagram ? d.instagram : null,
    liderId: typeof d.liderId === "string" && d.liderId ? d.liderId : null,
    semLider: d.semLider === true,
    totalMembros: Math.max(0, numero(d.totalMembros) ?? 0),
    totalRolesRealizados: Math.max(0, numero(d.totalRolesRealizados) ?? 0),
    kmJuntos: Math.max(0, numero(d.kmJuntos) ?? 0),
    status: d.status === "arquivado" ? "arquivado" : "ativo",
    criadoPor: String(d.criadoPor ?? ""),
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
    arquivadoEm: toIsoOrNull(d.arquivadoEm),
  };
};

const toMembro = (snap: DocumentSnapshot): MembroMotoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    motoclubeId: String(d.motoclubeId ?? ""),
    usuarioId: String(d.usuarioId ?? ""),
    papel: d.papel === "lider" ? "lider" : d.papel === "admin" ? "admin" : "membro",
    cargo: typeof d.cargo === "string" && d.cargo ? d.cargo : null,
    status: d.status === "ativo" ? "ativo" : "encerrado",
    motivoEncerramento: typeof d.motivoEncerramento === "string" ?
      d.motivoEncerramento as MotivoEncerramentoMembro : null,
    entrouEm: toIso(d.entrouEm),
    encerradoEm: toIsoOrNull(d.encerradoEm),
    nomeBusca: String(d.nomeBusca ?? ""),
    chatSilenciado: d.chatSilenciado === true,
    ultimaLeituraChatEm: toIsoOrNull(d.ultimaLeituraChatEm),
  };
};

const STATUS_CONVITE: StatusConviteMotoclube[] =
  ["pendente", "aceito", "recusado", "cancelado", "expirado"];

const toConvite = (snap: DocumentSnapshot): ConviteMotoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    motoclubeId: String(d.motoclubeId ?? ""),
    convidadoId: String(d.convidadoId ?? ""),
    convidadoPor: String(d.convidadoPor ?? ""),
    status: STATUS_CONVITE.includes(d.status) ? d.status : "cancelado",
    expiraEm: toIso(d.expiraEm),
    createdAt: toIso(d.createdAt),
    respondidoEm: toIsoOrNull(d.respondidoEm),
  };
};

const nomeBuscaDoUsuario = (snap: DocumentSnapshot): string => {
  const d = snap.data() ?? {};
  return normalizarBusca(`${String(d.nome ?? "")} ${String(d.apelido ?? "")}`);
};

const ts = (iso: string): Timestamp => Timestamp.fromDate(new Date(iso));

/** Doc `chat/estado` de um clube sem mensagens. */
const estadoVazio = (): Record<string, unknown> => ({
  ultimaMensagemEm: null,
  ultimaMensagemTexto: "",
  ultimaMensagemAutorId: null,
  ultimaMensagemTipo: null,
  ultimoAvisoId: null,
  ultimoAvisoEm: null,
  avisosHoje: {data: "", total: 0},
});

/**
 * SPEC 086 — grava (ou remove, com `resumo = null`) o resumo do clube no
 * doc do usuário: `motoclube` para Motoclube, `grupos` para Grupo.
 */
const dadosResumoUsuario = (
  clube: Pick<Motoclube, "id" | "tipo">,
  user: DocumentSnapshot,
  resumo: ReturnType<typeof resumoUsuario> | null,
): Record<string, unknown> => {
  if (clube.tipo === "grupo") return {grupos: gruposCom(user.get("grupos"), clube.id, resumo)};
  if (resumo) return {motoclube: resumo};
  return lerResumoUsuario(user.get("motoclube"))?.id === clube.id ? {motoclube: null} : {};
};

/** Campos que entram no resumo de `users.motoclube`. */
const CAMPOS_RESUMO = ["nome", "sigla", "brasaoUrl", "slug"] as const;

export class FirestoreMotoclubeRepository implements MotoclubeRepository {
  private col(nome: string) {
    return firestore.collection(nome);
  }

  async criar(dados: MotoclubeCreate): Promise<ResultadoCriarClube> {
    const ref = this.col(CLUBES).doc();
    return firestore.runTransaction(async (tx) => {
      const [slugSnap, liderSnap] = await Promise.all([
        tx.get(this.col(CLUBES).where("slug", "==", dados.slug).limit(1)),
        tx.get(this.col(USERS).doc(dados.liderId)),
      ]);
      if (!slugSnap.empty) return {ok: false as const, motivo: "slug" as const};
      if (!liderSnap.exists) return {ok: false as const, motivo: "lider_ausente" as const};
      const tipo: TipoClube = dados.tipo === "grupo" ? "grupo" : "motoclube";
      const atual = tipo === "motoclube" ? lerResumoUsuario(liderSnap.get("motoclube")) : null;
      if (atual) {
        return {ok: false as const, motivo: "lider_com_clube" as const, clubeDoLider: atual.nome};
      }
      const agora = FieldValue.serverTimestamp();
      const doc = {
        id: ref.id,
        ...dados,
        tipo,
        chatAberto: false,
        ...camposBuscaClube(dados.nome, dados.sigla),
        semLider: false,
        totalMembros: 1,
        totalRolesRealizados: 0,
        kmJuntos: 0,
        status: "ativo",
        createdAt: agora,
        updatedAt: agora,
        arquivadoEm: null,
      };
      tx.set(ref, doc);
      tx.set(this.col(MEMBROS).doc(idMembro(ref.id, dados.liderId)), {
        id: idMembro(ref.id, dados.liderId),
        motoclubeId: ref.id,
        usuarioId: dados.liderId,
        papel: "lider",
        cargo: null,
        status: "ativo",
        motivoEncerramento: null,
        entrouEm: agora,
        encerradoEm: null,
        nomeBusca: nomeBuscaDoUsuario(liderSnap),
        chatSilenciado: false,
        ultimaLeituraChatEm: null,
      });
      tx.set(ref.collection("chat").doc("estado"), estadoVazio());
      tx.update(liderSnap.ref, dadosResumoUsuario(
        {id: ref.id, tipo},
        liderSnap,
        resumoUsuario({id: ref.id, ...dados}, "lider", null),
      ));
      return {ok: true as const, clube: null as unknown as Motoclube};
    }).then(async (r) => {
      if (!r.ok) return r;
      return {ok: true as const, clube: toClube(await ref.get())};
    });
  }

  async buscarPorId(id: string): Promise<Motoclube | null> {
    if (!idValido(id)) return null;
    const snap = await this.col(CLUBES).doc(id).get();
    return snap.exists ? toClube(snap) : null;
  }

  async buscarPorSlug(slug: string): Promise<Motoclube | null> {
    if (!slug) return null;
    const snap = await this.col(CLUBES).where("slug", "==", slug).limit(1).get();
    return snap.empty ? null : toClube(snap.docs[0]);
  }

  async buscarPorIds(ids: string[]): Promise<Motoclube[]> {
    const unicos = [...new Set(ids.filter(idValido))];
    if (unicos.length === 0) return [];
    const snaps = await firestore.getAll(...unicos.map((id) => this.col(CLUBES).doc(id)));
    return snaps.filter((s) => s.exists).map(toClube);
  }

  async slugsComPrefixo(base: string): Promise<string[]> {
    const snap = await this.col(CLUBES)
      .where("slug", ">=", base)
      .where("slug", "<=", `${base}`)
      .get();
    return snap.docs.map((d) => String(d.get("slug") ?? ""));
  }

  async listar(filtro: {status?: "ativo" | "arquivado"; tipo?: TipoClube}): Promise<Motoclube[]> {
    const consulta = filtro.status ?
      this.col(CLUBES).where("status", "==", filtro.status) :
      this.col(CLUBES);
    const snap = await consulta.get();
    const todos = snap.docs.map(toClube);
    // Doc antigo sem `tipo` vale `motoclube` (toClube), então o filtro é em memória.
    return filtro.tipo ? todos.filter((c) => c.tipo === filtro.tipo) : todos;
  }

  async atualizar(id: string, patch: MotoclubePatch): Promise<Motoclube | null | "slug"> {
    if (!idValido(id)) return null;
    const ref = this.col(CLUBES).doc(id);
    const antes = await ref.get();
    if (!antes.exists) return null;
    const atual = toClube(antes);
    if (patch.slug && patch.slug !== atual.slug) {
      const ocupado = await this.buscarPorSlug(patch.slug);
      if (ocupado && ocupado.id !== id) return "slug";
    }
    const gravar: Record<string, unknown> = {...patch, updatedAt: FieldValue.serverTimestamp()};
    if (patch.nome !== undefined || patch.sigla !== undefined) {
      Object.assign(gravar, camposBuscaClube(patch.nome ?? atual.nome, patch.sigla ?? atual.sigla));
    }
    await ref.update(gravar);
    const depois = toClube(await ref.get());
    const mudouResumo = CAMPOS_RESUMO.some(
      (c) => patch[c] !== undefined && patch[c] !== atual[c],
    );
    if (mudouResumo) await this.sincronizarResumos(id);
    return depois;
  }

  private async gravarEmLote(
    itens: {ref: FirebaseFirestore.DocumentReference; dados: Record<string, unknown>}[],
  ): Promise<void> {
    for (let i = 0; i < itens.length; i += 400) {
      const batch = firestore.batch();
      for (const item of itens.slice(i, i + 400)) {
        batch.set(item.ref, item.dados, {merge: true});
      }
      await batch.commit();
    }
  }

  /**
   * SPEC 086 — idempotente: faz o resumo do clube nos `users` dos membros
   * ativos refletir o estado atual (tipo, papel, cargo, nome, brasão).
   * Com `remover`, tira o resumo dos `uids` dados.
   */
  async sincronizarResumos(
    clubeId: string,
    opcoes: {remover?: string[]} = {},
  ): Promise<void> {
    const clube = await this.buscarPorId(clubeId);
    if (!clube) return;
    const remover = opcoes.remover ?? [];
    const membros = remover.length > 0 ? [] : await this.listarMembrosAtivos(clubeId);
    const uids = remover.length > 0 ? remover : membros.map((m) => m.usuarioId);
    if (uids.length === 0) return;
    const porUid = new Map(membros.map((m) => [m.usuarioId, m]));
    const snaps = await firestore.getAll(...uids.map((u) => this.col(USERS).doc(u)));
    const itens: {ref: FirebaseFirestore.DocumentReference; dados: Record<string, unknown>}[] = [];
    for (const snap of snaps) {
      if (!snap.exists) continue;
      const m = porUid.get(snap.id);
      const resumo = m && clube.status === "ativo" ? resumoUsuario(clube, m.papel, m.cargo) : null;
      const dados: Record<string, unknown> = {};
      const ehGrupo = clube.tipo === "grupo";
      // Resumo no campo certo para o tipo atual…
      Object.assign(dados, dadosResumoUsuario(clube, snap, resumo));
      // …e fora do campo do outro tipo (troca de tipo).
      if (resumo && ehGrupo && lerResumoUsuario(snap.get("motoclube"))?.id === clubeId) {
        dados.motoclube = null;
      }
      if (resumo && !ehGrupo && lerGrupos(snap.get("grupos")).some((g) => g.id === clubeId)) {
        dados.grupos = gruposCom(snap.get("grupos"), clubeId, null);
      }
      if (Object.keys(dados).length > 0) itens.push({ref: snap.ref, dados});
    }
    await this.gravarEmLote(itens);
  }

  async arquivar(id: string, agoraIso: string): Promise<Motoclube | null> {
    const clube = await this.buscarPorId(id);
    if (!clube) return null;
    const [membros, convites] = await Promise.all([
      this.listarMembrosAtivos(id),
      this.listarConvitesDoClube(id, "pendente"),
    ]);
    const quando = ts(agoraIso);
    await this.gravarEmLote([
      ...membros.flatMap((m) => [
        {
          ref: this.col(MEMBROS).doc(m.id),
          dados: {status: "encerrado", motivoEncerramento: "arquivado", encerradoEm: quando},
        },
      ]),
      ...convites.map((c) => ({
        ref: this.col(CONVITES).doc(c.id),
        dados: {status: "cancelado", respondidoEm: quando},
      })),
    ]);
    await this.col(CLUBES).doc(id).update({
      status: "arquivado",
      arquivadoEm: quando,
      totalMembros: 0,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await this.sincronizarResumos(id, {remover: membros.map((m) => m.usuarioId)});
    await this.cancelarSolicitacoesDoClube(id, "recusada", agoraIso);
    return this.buscarPorId(id);
  }

  async atualizarEstatisticas(
    id: string,
    valores: {totalRolesRealizados: number; kmJuntos: number},
  ): Promise<void> {
    if (!idValido(id)) return;
    await this.col(CLUBES).doc(id).update(valores);
  }

  /** Vínculos ativos em qualquer tipo de clube (Motoclube e Grupos). */
  async membrosAtivosDoUsuario(uid: string): Promise<MembroMotoclube[]> {
    if (!idValido(uid)) return [];
    const snap = await this.col(MEMBROS)
      .where("usuarioId", "==", uid)
      .where("status", "==", "ativo")
      .get();
    return snap.docs.map(toMembro);
  }

  /** Vínculos encerrados porque o clube foi arquivado (chat só leitura). */
  async membrosArquivadosDoUsuario(uid: string): Promise<MembroMotoclube[]> {
    if (!idValido(uid)) return [];
    const snap = await this.col(MEMBROS)
      .where("usuarioId", "==", uid)
      .where("motivoEncerramento", "==", "arquivado")
      .limit(20)
      .get();
    return snap.docs.map(toMembro);
  }

  /** O vínculo com o (único) Motoclube. Grupos não contam. */
  async membroAtivoDoUsuario(uid: string): Promise<MembroMotoclube | null> {
    const todos = await this.membrosAtivosDoUsuario(uid);
    if (todos.length === 0) return null;
    const clubes = await this.buscarPorIds(todos.map((m) => m.motoclubeId));
    const motoclubes = new Set(clubes.filter((c) => c.tipo === "motoclube").map((c) => c.id));
    return todos.find((m) => motoclubes.has(m.motoclubeId)) ?? null;
  }

  async membro(clubeId: string, uid: string): Promise<MembroMotoclube | null> {
    if (!idValido(clubeId) || !idValido(uid)) return null;
    const snap = await this.col(MEMBROS).doc(idMembro(clubeId, uid)).get();
    return snap.exists ? toMembro(snap) : null;
  }

  async listarMembrosAtivos(clubeId: string): Promise<MembroMotoclube[]> {
    if (!idValido(clubeId)) return [];
    const snap = await this.col(MEMBROS)
      .where("motoclubeId", "==", clubeId)
      .where("status", "==", "ativo")
      .get();
    return snap.docs.map(toMembro);
  }

  async uidsQueJaForamMembros(clubeId: string): Promise<string[]> {
    if (!idValido(clubeId)) return [];
    const snap = await this.col(MEMBROS).where("motoclubeId", "==", clubeId).get();
    return snap.docs.map((d) => String(d.get("usuarioId") ?? "")).filter(Boolean);
  }

  async encerrarMembro(
    clubeId: string,
    uid: string,
    motivo: MotivoEncerramentoMembro,
    agoraIso: string,
  ): Promise<ResultadoEncerrar> {
    if (!idValido(clubeId) || !idValido(uid)) return {ok: false, motivo: "ausente"};
    const refClube = this.col(CLUBES).doc(clubeId);
    const refMembro = this.col(MEMBROS).doc(idMembro(clubeId, uid));
    const r = await firestore.runTransaction(async (tx) => {
      const refUser = this.col(USERS).doc(uid);
      const [sc, sm, su] = await Promise.all([
        tx.get(refClube),
        tx.get(refMembro),
        tx.get(refUser),
      ]);
      if (!sc.exists || !sm.exists) return {ok: false as const};
      const membro = toMembro(sm);
      if (membro.status !== "ativo") return {ok: false as const};
      const eraLider = membro.papel === "lider";
      tx.update(refMembro, {
        status: "encerrado",
        motivoEncerramento: motivo,
        encerradoEm: ts(agoraIso),
      });
      const patchClube: Record<string, unknown> = {
        totalMembros: FieldValue.increment(-1),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (eraLider) {
        patchClube.liderId = null;
        patchClube.semLider = true;
      }
      tx.update(refClube, patchClube);
      // Conta já apagada: não recria o doc de `users`.
      if (su.exists) {
        const dados = dadosResumoUsuario(toClube(sc), su, null);
        if (Object.keys(dados).length > 0) tx.update(refUser, dados);
      }
      return {ok: true as const, eraLider};
    });
    if (!r.ok) return {ok: false, motivo: "ausente"};
    const clube = await this.buscarPorId(clubeId);
    return {ok: true, clube: clube as Motoclube, eraLider: r.eraLider};
  }

  async atualizarCargo(clubeId: string, uid: string, cargo: string | null): Promise<boolean> {
    const clube = await this.buscarPorId(clubeId);
    const membro = await this.membro(clubeId, uid);
    if (!clube || !membro || membro.status !== "ativo") return false;
    await this.col(MEMBROS).doc(membro.id).update({cargo});
    await this.sincronizarResumos(clubeId);
    return true;
  }

  private trocarPapel(
    tx: Transaction,
    clube: Motoclube,
    uid: string,
    papel: PapelMotoclube,
    cargo: string | null,
  ): void {
    tx.update(this.col(MEMBROS).doc(idMembro(clube.id, uid)), {papel});
    // Grupo: o resumo em `users.grupos` é refeito por `sincronizarResumos` depois.
    if (clube.tipo === "motoclube") {
      tx.set(
        this.col(USERS).doc(uid),
        {motoclube: resumoUsuario(clube, papel, cargo)},
        {merge: true},
      );
    }
  }

  /** Líder define `admin` ou `membro` para outro membro ativo. */
  async definirPapel(
    clubeId: string,
    uid: string,
    papel: "admin" | "membro",
  ): Promise<boolean> {
    const membro = await this.membro(clubeId, uid);
    if (!membro || membro.status !== "ativo" || membro.papel === "lider") return false;
    await this.col(MEMBROS).doc(membro.id).update({papel});
    await this.sincronizarResumos(clubeId);
    return true;
  }

  async transferirLideranca(clubeId: string, deUid: string, paraUid: string): Promise<boolean> {
    const refClube = this.col(CLUBES).doc(clubeId);
    const ok = await firestore.runTransaction(async (tx) => {
      const [sc, sDe, sPara] = await Promise.all([
        tx.get(refClube),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, deUid))),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, paraUid))),
      ]);
      if (!sc.exists || !sDe.exists || !sPara.exists) return false;
      const clube = toClube(sc);
      const de = toMembro(sDe);
      const para = toMembro(sPara);
      if (clube.liderId !== deUid || de.status !== "ativo" || de.papel !== "lider") return false;
      if (para.status !== "ativo") return false;
      this.trocarPapel(tx, clube, deUid, "membro", de.cargo);
      this.trocarPapel(tx, clube, paraUid, "lider", para.cargo);
      tx.update(refClube, {
        liderId: paraUid,
        semLider: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (ok) await this.sincronizarResumos(clubeId);
    return ok;
  }

  async definirLiderAdmin(
    clubeId: string,
    novoUid: string,
    agoraIso: string,
  ): Promise<{ok: true} | {ok: false; motivo: "ausente" | "outro_clube"; clubeDoUsuario?: string}> {
    const refClube = this.col(CLUBES).doc(clubeId);
    const r = await firestore.runTransaction(async (tx) => {
      const [sc, su, sm] = await Promise.all([
        tx.get(refClube),
        tx.get(this.col(USERS).doc(novoUid)),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, novoUid))),
      ]);
      if (!sc.exists || !su.exists) return {ok: false as const, motivo: "ausente" as const};
      const clube = toClube(sc);
      if (clube.liderId === novoUid) return {ok: true as const};
      const resumo = lerResumoUsuario(su.get("motoclube"));
      const jaMembro = sm.exists && toMembro(sm).status === "ativo";
      if (clube.tipo === "motoclube" && resumo && resumo.id !== clubeId) {
        return {ok: false as const, motivo: "outro_clube" as const, clubeDoUsuario: resumo.nome};
      }
      let liderAntigo: MembroMotoclube | null = null;
      if (clube.liderId) {
        const sl = await tx.get(this.col(MEMBROS).doc(idMembro(clubeId, clube.liderId)));
        liderAntigo = sl.exists ? toMembro(sl) : null;
      }
      if (liderAntigo && liderAntigo.status === "ativo") {
        this.trocarPapel(tx, clube, liderAntigo.usuarioId, "membro", liderAntigo.cargo);
      }
      const patchClube: Record<string, unknown> = {
        liderId: novoUid,
        semLider: false,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (jaMembro) {
        this.trocarPapel(tx, clube, novoUid, "lider", toMembro(sm).cargo);
      } else {
        tx.set(this.col(MEMBROS).doc(idMembro(clubeId, novoUid)), {
          id: idMembro(clubeId, novoUid),
          motoclubeId: clubeId,
          usuarioId: novoUid,
          papel: "lider",
          cargo: null,
          status: "ativo",
          motivoEncerramento: null,
          entrouEm: ts(agoraIso),
          encerradoEm: null,
          nomeBusca: nomeBuscaDoUsuario(su),
          chatSilenciado: false,
          ultimaLeituraChatEm: null,
        });
        tx.update(su.ref, dadosResumoUsuario(clube, su, resumoUsuario(clube, "lider", null)));
        patchClube.totalMembros = FieldValue.increment(1);
      }
      tx.update(refClube, patchClube);
      return {ok: true as const};
    });
    if (r.ok) await this.sincronizarResumos(clubeId);
    return r;
  }

  /** Vínculo novo (membro comum): doc do membro, total e resumo no usuário. */
  private escreverEntrada(
    tx: Transaction,
    refMembro: FirebaseFirestore.DocumentReference,
    clube: Motoclube,
    refUser: FirebaseFirestore.DocumentReference,
    sUser: DocumentSnapshot,
    uid: string,
    agoraIso: string,
  ): void {
    tx.set(refMembro, {
      id: refMembro.id,
      motoclubeId: clube.id,
      usuarioId: uid,
      papel: "membro",
      cargo: null,
      status: "ativo",
      motivoEncerramento: null,
      entrouEm: ts(agoraIso),
      encerradoEm: null,
      nomeBusca: nomeBuscaDoUsuario(sUser),
      chatSilenciado: false,
      ultimaLeituraChatEm: null,
    });
    tx.update(this.col(CLUBES).doc(clube.id), {
      totalMembros: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.update(refUser, dadosResumoUsuario(clube, sUser, resumoUsuario(clube, "membro", null)));
  }

  /**
   * SPEC 086 — aprovar solicitação: cria o membro, fecha a solicitação como
   * `aprovada` e cancela convites pendentes do mesmo clube. Tudo numa transação.
   */
  async aprovarSolicitacao(
    clubeId: string,
    uid: string,
    aprovadaPor: string,
    agora: Date,
  ): Promise<ResultadoAprovar> {
    if (!idValido(clubeId) || !idValido(uid)) return {ok: false, motivo: "ausente"};
    const agoraIso = agora.toISOString();
    const refSolic = this.col(SOLICITACOES).doc(idMembro(clubeId, uid));
    const refClube = this.col(CLUBES).doc(clubeId);
    const refUser = this.col(USERS).doc(uid);
    const refMembro = this.col(MEMBROS).doc(idMembro(clubeId, uid));
    const r = await firestore.runTransaction(async (tx) => {
      const [sSolic, sClube, sUser, sMembro, convites] = await Promise.all([
        tx.get(refSolic),
        tx.get(refClube),
        tx.get(refUser),
        tx.get(refMembro),
        tx.get(this.col(CONVITES)
          .where("convidadoId", "==", uid)
          .where("status", "==", "pendente")),
      ]);
      if (!sSolic.exists || !sUser.exists) return {ok: false as const, motivo: "ausente" as const};
      if (sSolic.get("status") !== "pendente") {
        return {ok: false as const, motivo: "status" as const};
      }
      const expira = toIso(sSolic.get("expiraEm"));
      if (Date.parse(expira) <= agora.getTime()) {
        tx.update(refSolic, {status: "expirada"});
        return {ok: false as const, motivo: "expirada" as const};
      }
      if (!sClube.exists || sClube.get("status") !== "ativo") {
        return {ok: false as const, motivo: "clube_inativo" as const};
      }
      if (sMembro.exists && toMembro(sMembro).status === "ativo") {
        return {ok: false as const, motivo: "ja_membro" as const};
      }
      const clube = toClube(sClube);
      this.escreverEntrada(tx, refMembro, clube, refUser, sUser, uid, agoraIso);
      tx.update(refSolic, {
        status: "aprovada",
        respondidaPor: aprovadaPor,
        respondidaEm: ts(agoraIso),
      });
      for (const c of convites.docs) {
        if (c.get("motoclubeId") === clubeId) {
          tx.update(c.ref, {status: "cancelado", respondidoEm: ts(agoraIso)});
        }
      }
      return {ok: true as const};
    });
    if (!r.ok) return r;
    return {ok: true, clube: (await this.buscarPorId(clubeId)) as Motoclube};
  }

  /**
   * SPEC 086 §4.4 — troca o tipo do clube. Grupo → Motoclube é bloqueada se
   * algum membro já estiver em outro Motoclube (devolve quem impede).
   */
  async trocarTipo(
    clubeId: string,
    novo: TipoClube,
  ): Promise<
    | {ok: true; mudou: boolean}
    | {ok: false; motivo: "ausente"}
    | {ok: false; motivo: "impedidos"; impedidos: {uid: string; nome: string}[]}
  > {
    const clube = await this.buscarPorId(clubeId);
    if (!clube) return {ok: false, motivo: "ausente"};
    if (clube.tipo === novo) {
      await this.sincronizarResumos(clubeId);
      return {ok: true, mudou: false};
    }
    if (novo === "motoclube") {
      const membros = await this.listarMembrosAtivos(clubeId);
      const snaps = membros.length === 0 ? [] :
        await firestore.getAll(...membros.map((m) => this.col(USERS).doc(m.usuarioId)));
      const impedidos = snaps
        .filter((u) => {
          const r = lerResumoUsuario(u.get("motoclube"));
          return u.exists && r !== null && r.id !== clubeId;
        })
        .map((u) => ({uid: u.id, nome: String(u.get("nome") ?? "")}));
      if (impedidos.length > 0) return {ok: false, motivo: "impedidos", impedidos};
    }
    await this.col(CLUBES).doc(clubeId).update({
      tipo: novo,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await this.sincronizarResumos(clubeId);
    return {ok: true, mudou: true};
  }

  /** Recusa as solicitações pendentes do clube (sem push). */
  async cancelarSolicitacoesDoClube(
    clubeId: string,
    status: "recusada" | "cancelada",
    agoraIso: string,
  ): Promise<number> {
    if (!idValido(clubeId)) return 0;
    const snap = await this.col(SOLICITACOES)
      .where("clubeId", "==", clubeId)
      .where("status", "==", "pendente")
      .get();
    await this.gravarEmLote(snap.docs.map((d) => ({
      ref: d.ref,
      dados: {status, respondidaEm: ts(agoraIso)},
    })));
    return snap.size;
  }

  async criarConvite(dados: {
    motoclubeId: string;
    convidadoId: string;
    convidadoPor: string;
    expiraEm: string;
  }): Promise<ConviteMotoclube> {
    const ref = this.col(CONVITES).doc();
    await ref.set({
      id: ref.id,
      ...dados,
      status: "pendente",
      expiraEm: ts(dados.expiraEm),
      createdAt: FieldValue.serverTimestamp(),
      respondidoEm: null,
    });
    return toConvite(await ref.get());
  }

  async buscarConvite(id: string): Promise<ConviteMotoclube | null> {
    if (!idValido(id)) return null;
    const snap = await this.col(CONVITES).doc(id).get();
    return snap.exists ? toConvite(snap) : null;
  }

  async listarConvitesDoClube(
    clubeId: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]> {
    if (!idValido(clubeId)) return [];
    let q = this.col(CONVITES).where("motoclubeId", "==", clubeId);
    if (status) q = q.where("status", "==", status);
    const snap = await q.get();
    return snap.docs.map(toConvite).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listarConvitesDoUsuario(
    uid: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]> {
    if (!idValido(uid)) return [];
    let q = this.col(CONVITES).where("convidadoId", "==", uid);
    if (status) q = q.where("status", "==", status);
    const snap = await q.get();
    return snap.docs.map(toConvite).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async responderConvite(
    id: string,
    status: StatusConviteMotoclube,
    agoraIso: string,
  ): Promise<boolean> {
    if (!idValido(id)) return false;
    const ref = this.col(CONVITES).doc(id);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("status") !== "pendente") return false;
      tx.update(ref, {status, respondidoEm: ts(agoraIso)});
      return true;
    });
  }

  async aceitarConvite(id: string, agora: Date): Promise<ResultadoAceiteConvite> {
    if (!idValido(id)) return {ok: false, motivo: "ausente"};
    const ref = this.col(CONVITES).doc(id);
    const agoraIso = agora.toISOString();
    const r = await firestore.runTransaction(async (tx) => {
      const sConv = await tx.get(ref);
      if (!sConv.exists) return {ok: false as const, motivo: "ausente" as const};
      const convite = toConvite(sConv);
      const efetivo = statusEfetivo(convite, agora);
      if (efetivo === "expirado") {
        tx.update(ref, {status: "expirado"});
        return {ok: false as const, motivo: "expirado" as const};
      }
      if (efetivo !== "pendente") return {ok: false as const, motivo: "status" as const};
      const refClube = this.col(CLUBES).doc(convite.motoclubeId);
      const refUser = this.col(USERS).doc(convite.convidadoId);
      const refMembro = this.col(MEMBROS).doc(idMembro(convite.motoclubeId, convite.convidadoId));
      const refSolic = this.col(SOLICITACOES)
        .doc(idMembro(convite.motoclubeId, convite.convidadoId));
      const [sClube, sUser, outros, sMembro, sSolic] = await Promise.all([
        tx.get(refClube),
        tx.get(refUser),
        tx.get(this.col(CONVITES)
          .where("convidadoId", "==", convite.convidadoId)
          .where("status", "==", "pendente")),
        tx.get(refMembro),
        tx.get(refSolic),
      ]);
      if (!sClube.exists || sClube.get("status") !== "ativo") {
        return {ok: false as const, motivo: "clube_inativo" as const};
      }
      if (!sUser.exists) return {ok: false as const, motivo: "ausente" as const};
      const clube = toClube(sClube);
      if (clube.tipo === "motoclube" && lerResumoUsuario(sUser.get("motoclube"))) {
        return {ok: false as const, motivo: "ja_tem_clube" as const};
      }
      if (sMembro.exists && toMembro(sMembro).status === "ativo") {
        return {ok: false as const, motivo: "ja_tem_clube" as const};
      }
      // Entrar num Motoclube cancela os outros convites a Motoclubes (Grupos seguem).
      const refsOutros = clube.tipo === "motoclube" ?
        outros.docs
          .filter((d) => d.id !== id)
          .map((d) => this.col(CLUBES).doc(String(d.get("motoclubeId") ?? "_"))) :
        [];
      // getAll() sem argumentos lança erro: sem outro convite pendente não há o que buscar.
      const clubesOutros = refsOutros.length > 0 ? await tx.getAll(...refsOutros) : [];
      const tipoPorClube = new Map(clubesOutros.map((c) => [c.id, tipoDe(c.get("tipo"))]));
      this.escreverEntrada(tx, refMembro, clube, refUser, sUser, convite.convidadoId, agoraIso);
      tx.update(ref, {status: "aceito", respondidoEm: ts(agoraIso)});
      if (sSolic.exists && sSolic.get("status") === "pendente") {
        tx.update(refSolic, {status: "aprovada", respondidaEm: ts(agoraIso)});
      }
      const cancelados: string[] = [];
      for (const doc of outros.docs) {
        if (doc.id === id) continue;
        if (clube.tipo !== "motoclube") continue;
        if (tipoPorClube.get(String(doc.get("motoclubeId"))) !== "motoclube") continue;
        tx.update(doc.ref, {status: "cancelado", respondidoEm: ts(agoraIso)});
        cancelados.push(doc.id);
      }
      return {ok: true as const, cancelados, clubeId: clube.id};
    });
    if (!r.ok) return r;
    const clube = await this.buscarPorId(r.clubeId);
    return {ok: true, clube: clube as Motoclube, cancelados: r.cancelados};
  }

  async cancelarConvitesDe(uid: string, agoraIso: string): Promise<number> {
    if (!idValido(uid)) return 0;
    const [recebidos, enviados] = await Promise.all([
      this.col(CONVITES).where("convidadoId", "==", uid).where("status", "==", "pendente").get(),
      this.col(CONVITES).where("convidadoPor", "==", uid).where("status", "==", "pendente").get(),
    ]);
    const docs = [...recebidos.docs, ...enviados.docs];
    await this.gravarEmLote(docs.map((d) => ({
      ref: d.ref,
      dados: {status: "cancelado", respondidoEm: ts(agoraIso)},
    })));
    return docs.length;
  }
}
