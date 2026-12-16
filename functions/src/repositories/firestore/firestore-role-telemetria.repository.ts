import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {MedalhaTelemetria, NovidadeMedalha} from "../../types/conquista";
import type {
  PausaTelemetria,
  PontoTelemetria,
  RoleTelemetria,
  RoleTelemetriaNovo,
  RoleTelemetriaPatch,
  TracadoSegmento,
} from "../../types/role-telemetria";
import type {RoleTelemetriaRepository} from "../interfaces/role-telemetria.repository";
import {toIso, toTimestamp} from "./mapper";

const COLECAO = "rolestelemetria";
const LIMITE_PADRAO = 50;
const LIMITE_MAX = 100;

const toPonto = (valor: unknown): PontoTelemetria => {
  const o = valor && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
  return {
    lat: Number(o.lat ?? 0),
    lng: Number(o.lng ?? 0),
    nome: String(o.nome ?? ""),
    endereco: String(o.endereco ?? ""),
  };
};

const toFotos = (valor: unknown): string[] =>
  Array.isArray(valor) ?
    valor.filter((item): item is string => typeof item === "string" && item.length > 0) :
    [];

/** Sem o traçado: listas não precisam dos KB do polyline por item. */
const toResumo = (snap: DocumentSnapshot): RoleTelemetria => {
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    usuarioId: String(data.usuarioId ?? ""),
    titulo: String(data.titulo ?? ""),
    velocidadeMaxKmh: Number(data.velocidadeMaxKmh ?? 0),
    velocidadeMediaKmh: Number(data.velocidadeMediaKmh ?? 0),
    distanciaKm: Number(data.distanciaKm ?? 0),
    tempoSegundos: Number(data.tempoSegundos ?? 0),
    tempoMovimentoSegundos: Number(data.tempoMovimentoSegundos ?? 0),
    iniciadoEm: toIso(data.iniciadoEm),
    encerradoEm: toIso(data.encerradoEm),
    pontoInicio: toPonto(data.pontoInicio),
    pontoFim: toPonto(data.pontoFim),
    publica: data.publica === undefined ? true : Boolean(data.publica),
    fotosUrls: toFotos(data.fotosUrls),
    roleId: typeof data.roleId === "string" && data.roleId ? data.roleId : null,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
};

const NOVIDADES_MEDALHA = new Set<string>(["primeira", "recorde", "passagem"]);

const toMedalha = (valor: unknown): MedalhaTelemetria | null => {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  const novidade = String(o.novidade ?? "");
  const conquistaId = String(o.conquistaId ?? "");
  if (!conquistaId || !NOVIDADES_MEDALHA.has(novidade)) return null;
  const base = {
    conquistaId,
    nome: String(o.nome ?? ""),
    lat: Number(o.lat ?? 0),
    lng: Number(o.lng ?? 0),
    novidade: novidade as NovidadeMedalha,
  };
  if (o.tipo === "trecho") {
    const media = Number(o.velocidadeMediaKmh);
    return {
      ...base,
      tipo: "trecho",
      latFim: Number(o.latFim ?? 0),
      lngFim: Number(o.lngFim ?? 0),
      raioMetros: Number(o.raioMetros ?? 0),
      tempoSegundos: Number(o.tempoSegundos ?? 0),
      velocidadeMediaKmh: o.velocidadeMediaKmh === null || !Number.isFinite(media) ? null : media,
    };
  }
  return {...base, velocidadeMaxKmh: Number(o.velocidadeMaxKmh ?? 0)};
};

const toMedalhas = (valor: unknown): MedalhaTelemetria[] =>
  Array.isArray(valor) ?
    valor.map(toMedalha).filter((m): m is MedalhaTelemetria => m !== null) :
    [];

const toPausas = (valor: unknown): PausaTelemetria[] | undefined => {
  if (!Array.isArray(valor)) return undefined;
  return valor
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object")
    .map((p) => ({
      inicioEm: toIso(p.inicioEm),
      fimEm: toIso(p.fimEm),
      lat: Number(p.lat ?? 0),
      lng: Number(p.lng ?? 0),
    }));
};

const toTracados = (valor: unknown): TracadoSegmento[] | undefined => {
  if (!Array.isArray(valor)) return undefined;
  return valor
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
    .map((t) => ({tracado: String(t.tracado ?? ""), velocidades: String(t.velocidades ?? "")}));
};

/** SPEC 088: só aparecem em rolês gravados com pausa. */
const camposPausa = (data: Record<string, unknown>) => {
  const pausas = toPausas(data.pausas);
  const tracados = toTracados(data.tracados);
  return {
    ...(typeof data.tempoPausadoSegundos === "number" ?
      {tempoPausadoSegundos: data.tempoPausadoSegundos} :
      {}),
    ...(pausas ? {pausas} : {}),
    ...(tracados ? {tracados} : {}),
  };
};

const toDoc = (snap: DocumentSnapshot): RoleTelemetria => ({
  ...toResumo(snap),
  ...camposPausa(snap.data() ?? {}),
  tracado: String(snap.data()?.tracado ?? ""),
  tracadoVelocidades: String(snap.data()?.tracadoVelocidades ?? ""),
  medalhas: toMedalhas(snap.data()?.medalhas),
  fotosUrls: toFotos(snap.data()?.fotosUrls),
});

export class FirestoreRoleTelemetriaRepository
implements RoleTelemetriaRepository {
  async buscarPorId(id: string): Promise<RoleTelemetria | null> {
    const snap = await firestore.collection(COLECAO).doc(id).get();
    if (!snap.exists) {
      return null;
    }
    return toDoc(snap);
  }

  async criar(dados: RoleTelemetriaNovo): Promise<RoleTelemetria> {
    const ref = await firestore.collection(COLECAO).add({
      usuarioId: dados.usuarioId,
      titulo: dados.titulo,
      velocidadeMaxKmh: dados.velocidadeMaxKmh,
      velocidadeMediaKmh: dados.velocidadeMediaKmh,
      distanciaKm: dados.distanciaKm,
      tempoSegundos: dados.tempoSegundos,
      tempoMovimentoSegundos: dados.tempoMovimentoSegundos,
      iniciadoEm: toTimestamp(dados.iniciadoEm),
      encerradoEm: toTimestamp(dados.encerradoEm),
      pontoInicio: dados.pontoInicio,
      pontoFim: dados.pontoFim,
      tracado: dados.tracado,
      tracadoVelocidades: dados.tracadoVelocidades,
      publica: dados.publica,
      fotosUrls: dados.fotosUrls,
      roleId: dados.roleId ?? null,
      ...(dados.tempoPausadoSegundos !== undefined ?
        {tempoPausadoSegundos: dados.tempoPausadoSegundos} :
        {}),
      ...(dados.pausas ?
        {
          pausas: dados.pausas.map((p) => ({
            ...p,
            inicioEm: toTimestamp(p.inicioEm),
            fimEm: toTimestamp(p.fimEm),
          })),
        } :
        {}),
      ...(dados.tracados ? {tracados: dados.tracados} : {}),
      medalhas: [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    const criado = await this.buscarPorId(ref.id);
    return criado as RoleTelemetria;
  }

  async listarPorUsuario(
    usuarioId: string,
    opcoes?: {limite?: number; roleId?: string},
  ): Promise<RoleTelemetria[]> {
    const limite = Math.min(
      Math.max(opcoes?.limite ?? LIMITE_PADRAO, 1),
      LIMITE_MAX,
    );
    let consulta = firestore
      .collection(COLECAO)
      .where("usuarioId", "==", usuarioId);
    if (opcoes?.roleId) {
      // Índice: usuarioId + roleId + encerradoEm desc.
      consulta = consulta.where("roleId", "==", opcoes.roleId);
    }
    const snap = await consulta
      .orderBy("encerradoEm", "desc")
      .limit(limite)
      .get();
    return snap.docs.map(toResumo);
  }

  async listarPorRole(roleId: string, limite: number): Promise<RoleTelemetria[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("roleId", "==", roleId)
      .limit(limite)
      .get();
    return snap.docs
      .map(toResumo)
      .sort((a, b) => b.encerradoEm.localeCompare(a.encerradoEm));
  }

  async contarPorUsuario(usuarioId: string): Promise<number> {
    const snap = await firestore
      .collection(COLECAO)
      .where("usuarioId", "==", usuarioId)
      .count()
      .get();
    return snap.data().count;
  }

  async atualizar(
    id: string,
    dados: RoleTelemetriaPatch,
  ): Promise<RoleTelemetria | null> {
    const ref = firestore.collection(COLECAO).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    const payload: Record<string, unknown> = {updatedAt: FieldValue.serverTimestamp()};
    if (dados.publica !== undefined) {
      payload.publica = dados.publica;
    }
    if (dados.fotosUrls !== undefined) {
      payload.fotosUrls = dados.fotosUrls;
    }
    await ref.update(payload);
    return this.buscarPorId(id);
  }

  async atualizarMedalhas(
    id: string,
    medalhas: MedalhaTelemetria[],
  ): Promise<void> {
    await firestore.collection(COLECAO).doc(id).update({medalhas});
  }

  async excluir(id: string): Promise<void> {
    await firestore.collection(COLECAO).doc(id).delete();
  }
}
