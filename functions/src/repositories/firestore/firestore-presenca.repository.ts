import type {DocumentSnapshot} from "firebase-admin/firestore";
import {Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {
  EpisodioPresenca,
  PosicaoPresenca,
  PresencaComboio,
} from "../../types/comboio";
import type {PresencaComboioRepository} from "../interfaces/presenca-comboio.repository";
import {apagarPorCampo} from "./apagar-por-campo";
import {toIso, toIsoOrNull, toTimestamp} from "./mapper";

const COLECAO = "rolespresenca";
const COLECAO_AVALIACAO = "rolesavaliacao";
/** Teto de presenças lidas por rolê (comboio grande, ver §10 da spec). */
const LIMITE_PADRAO = 200;

export const idPresenca = (roleId: string, uid: string): string => `${roleId}_${uid}`;

const numeroOuNull = (valor: unknown): number | null =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : null;

const tsOuNull = (iso: string | null): Timestamp | null =>
  iso === null ? null : toTimestamp(iso);

const toPresenca = (snap: DocumentSnapshot): PresencaComboio => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    roleId: String(d.roleId ?? ""),
    usuarioId: String(d.usuarioId ?? ""),
    lat: numeroOuNull(d.lat),
    lng: numeroOuNull(d.lng),
    precisaoM: numeroOuNull(d.precisaoM),
    velocidadeKmh: numeroOuNull(d.velocidadeKmh),
    rumo: numeroOuNull(d.rumo),
    atualizadoEm: toIsoOrNull(d.atualizadoEm),
    afastadoDesde: toIsoOrNull(d.afastadoDesde),
    alertaEnviadoEm: toIsoOrNull(d.alertaEnviadoEm),
    compartilhandoDesde: toIso(d.compartilhandoDesde),
    pausadoEm: toIsoOrNull(d.pausadoEm),
  };
};

export class FirestorePresencaComboioRepository implements PresencaComboioRepository {
  private ref(roleId: string, uid: string) {
    return firestore.collection(COLECAO).doc(idPresenca(roleId, uid));
  }

  async buscar(roleId: string, uid: string): Promise<PresencaComboio | null> {
    const snap = await this.ref(roleId, uid).get();
    return snap.exists ? toPresenca(snap) : null;
  }

  async ativar(roleId: string, uid: string, agoraIso: string): Promise<PresencaComboio> {
    const ref = this.ref(roleId, uid);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        return toPresenca(snap);
      }
      const novo = {
        roleId,
        usuarioId: uid,
        lat: null,
        lng: null,
        precisaoM: null,
        velocidadeKmh: null,
        rumo: null,
        atualizadoEm: null,
        afastadoDesde: null,
        alertaEnviadoEm: null,
        compartilhandoDesde: toTimestamp(agoraIso),
        pausadoEm: null,
      };
      tx.set(ref, novo);
      return {
        id: ref.id,
        ...novo,
        compartilhandoDesde: agoraIso,
      };
    });
  }

  async gravarPosicao(roleId: string, uid: string, posicao: PosicaoPresenca): Promise<void> {
    await this.ref(roleId, uid).set({
      roleId,
      usuarioId: uid,
      lat: posicao.lat,
      lng: posicao.lng,
      precisaoM: posicao.precisaoM,
      velocidadeKmh: posicao.velocidadeKmh,
      rumo: posicao.rumo,
      atualizadoEm: toTimestamp(posicao.atualizadoEm),
      // SPEC 088: a primeira posição depois de retomar tira o "Pausado".
      pausadoEm: null,
    }, {merge: true});
  }

  async definirPausa(roleId: string, uid: string, pausadoEm: string | null): Promise<void> {
    try {
      await this.ref(roleId, uid).update({pausadoEm: tsOuNull(pausadoEm)});
    } catch (error) {
      // 5 = NOT_FOUND: não está compartilhando.
      if ((error as {code?: number}).code === 5) return;
      throw error;
    }
  }

  async atualizarEpisodio(
    roleId: string,
    uid: string,
    episodio: EpisodioPresenca,
  ): Promise<void> {
    try {
      await this.ref(roleId, uid).update({
        afastadoDesde: tsOuNull(episodio.afastadoDesde),
        alertaEnviadoEm: tsOuNull(episodio.alertaEnviadoEm),
      });
    } catch (error) {
      // 5 = NOT_FOUND: a presença sumiu (parou de compartilhar) no meio da avaliação.
      if ((error as {code?: number}).code === 5) return;
      throw error;
    }
  }

  async listarPorRole(roleId: string, limite = LIMITE_PADRAO): Promise<PresencaComboio[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("roleId", "==", roleId)
      .limit(limite)
      .get();
    return snap.docs.map(toPresenca);
  }

  async apagar(roleId: string, uid: string): Promise<void> {
    await this.ref(roleId, uid).delete();
  }

  async apagarPorRole(roleId: string): Promise<number> {
    const removidos = await apagarPorCampo(COLECAO, "roleId", roleId);
    await firestore.collection(COLECAO_AVALIACAO).doc(roleId).delete();
    return removidos;
  }

  async apagarPorUsuario(uid: string): Promise<number> {
    return apagarPorCampo(COLECAO, "usuarioId", uid);
  }

  async reservarAvaliacao(
    roleId: string,
    agoraMs: number,
    intervaloMs: number,
  ): Promise<boolean> {
    const ref = firestore.collection(COLECAO_AVALIACAO).doc(roleId);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const ultima = snap.exists ? snap.get("ultimaAvaliacaoEm") : null;
      const ultimaMs = ultima instanceof Timestamp ? ultima.toMillis() : null;
      if (ultimaMs !== null && agoraMs - ultimaMs < intervaloMs) {
        return false;
      }
      tx.set(ref, {roleId, ultimaAvaliacaoEm: Timestamp.fromMillis(agoraMs)});
      return true;
    });
  }
}
