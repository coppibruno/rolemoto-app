import type {DocumentSnapshot} from "firebase-admin/firestore";
import {Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {VALIDADE_SOLICITACAO_MS} from "../../lib/motoclube";
import type {SolicitacaoClube, StatusSolicitacaoClube} from "../../types/motoclube";
import {toIso, toIsoOrNull} from "./mapper";

const COL = "solicitacoesclube";

const STATUS: StatusSolicitacaoClube[] =
  ["pendente", "aprovada", "recusada", "cancelada", "expirada"];

const idDe = (clubeId: string, uid: string): string => `${clubeId}_${uid}`;
const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

const toSolicitacao = (snap: DocumentSnapshot): SolicitacaoClube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    clubeId: String(d.clubeId ?? ""),
    usuarioId: String(d.usuarioId ?? ""),
    mensagem: typeof d.mensagem === "string" && d.mensagem ? d.mensagem : null,
    status: STATUS.includes(d.status) ? d.status : "cancelada",
    respondidaPor: typeof d.respondidaPor === "string" ? d.respondidaPor : null,
    criadaEm: toIso(d.criadaEm),
    respondidaEm: toIsoOrNull(d.respondidaEm),
    expiraEm: toIso(d.expiraEm),
  };
};

/**
 * SPEC 086 — `solicitacoesclube`. Id `{clubeId}_{usuarioId}`: no máximo uma
 * solicitação por pessoa e clube; pedir de novo reaproveita o doc.
 */
export class FirestoreSolicitacaoClubeRepository {
  private col() {
    return firestore.collection(COL);
  }

  async buscar(clubeId: string, uid: string): Promise<SolicitacaoClube | null> {
    if (!idValido(clubeId) || !idValido(uid)) return null;
    const snap = await this.col().doc(idDe(clubeId, uid)).get();
    return snap.exists ? toSolicitacao(snap) : null;
  }

  /**
   * Cria ou renova. Falha se já houver uma pendente ainda válida, ou se a
   * recusa anterior estiver dentro da carência (`liberaEm`).
   */
  async criar(
    clubeId: string,
    uid: string,
    mensagem: string | null,
    agora: Date,
    liberaEm: (anterior: SolicitacaoClube | null) => string | null,
  ): Promise<
    | {ok: true; solicitacao: SolicitacaoClube}
    | {ok: false; motivo: "pendente" | "carencia"; podeSolicitarEm?: string}
  > {
    const ref = this.col().doc(idDe(clubeId, uid));
    const r = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const anterior = snap.exists ? toSolicitacao(snap) : null;
      if (anterior && anterior.status === "pendente" &&
        Date.parse(anterior.expiraEm) > agora.getTime()) {
        return {ok: false as const, motivo: "pendente" as const};
      }
      const libera = liberaEm(anterior);
      if (libera) {
        return {ok: false as const, motivo: "carencia" as const, podeSolicitarEm: libera};
      }
      tx.set(ref, {
        clubeId,
        usuarioId: uid,
        mensagem,
        status: "pendente",
        respondidaPor: null,
        criadaEm: Timestamp.fromDate(agora),
        respondidaEm: null,
        expiraEm: Timestamp.fromDate(new Date(agora.getTime() + VALIDADE_SOLICITACAO_MS)),
      });
      return {ok: true as const};
    });
    if (!r.ok) return r;
    return {ok: true, solicitacao: (await this.buscar(clubeId, uid)) as SolicitacaoClube};
  }

  /** Pendentes ainda válidas, da mais antiga para a mais nova. */
  async listarPendentes(clubeId: string, agora: Date): Promise<SolicitacaoClube[]> {
    if (!idValido(clubeId)) return [];
    const snap = await this.col()
      .where("clubeId", "==", clubeId)
      .where("status", "==", "pendente")
      .get();
    return snap.docs
      .map(toSolicitacao)
      .filter((s) => Date.parse(s.expiraEm) > agora.getTime())
      .sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
  }

  /** Muda o status se ainda estiver `pendente`. */
  async responder(
    clubeId: string,
    uid: string,
    status: "recusada" | "cancelada",
    por: string | null,
    agora: Date,
  ): Promise<boolean> {
    const ref = this.col().doc(idDe(clubeId, uid));
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("status") !== "pendente") return false;
      tx.update(ref, {status, respondidaPor: por, respondidaEm: Timestamp.fromDate(agora)});
      return true;
    });
  }

  /** Rotina diária: pendentes vencidas viram `expirada`. */
  async expirarVencidas(agora: Date): Promise<number> {
    const snap = await this.col()
      .where("status", "==", "pendente")
      .where("expiraEm", "<=", Timestamp.fromDate(agora))
      .get();
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = firestore.batch();
      for (const d of snap.docs.slice(i, i + 400)) batch.update(d.ref, {status: "expirada"});
      await batch.commit();
    }
    return snap.size;
  }
}
