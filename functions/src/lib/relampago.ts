import {haversineKm} from "./geo";
import type {Relampago, RelampagoCriar} from "../types/relampago";

/**
 * SPEC 083 — Rolê relâmpago. Lib pura: regras, limites e geohash.
 */

export const HORA_MS = 60 * 60 * 1000;
export const DURACAO_RELAMPAGO_MS = 3 * HORA_MS;
export const RENOVACAO_MS = HORA_MS;
export const MAX_RENOVACOES = 2;
export const MAX_CRIADOS_POR_DIA = 3;
export const MAX_MARCADOS = 10;
export const LIMITE_FRASE = 60;
export const LIMITE_DESCRICAO = 200;
export const PRECISAO_MAX_CRIAR_M = 80;
export const RAIO_CHEGUEI_KM = 0.2;
export const DENUNCIAS_PARA_OCULTAR = 3;
export const IDADE_MIN_CONTA_MS = 24 * HORA_MS;
export const JANELA_CASTIGO_MS = 30 * 24 * HORA_MS;
export const DURACAO_CASTIGO_MS = 7 * 24 * HORA_MS;
export const OCULTACOES_PARA_CASTIGO = 2;
export const RAIO_PUSH_KM = 15;
export const POSICAO_VALIDA_MS = 6 * HORA_MS;
export const INTERVALO_POSICAO_MS = 15 * 60 * 1000;
export const MAX_PUSH_POR_DIA = 2;
export const RETENCAO_DOCS_MS = 7 * 24 * HORA_MS;
export const RETENCAO_OCULTOS_MS = 30 * 24 * HORA_MS;
export const RETENCAO_FOTO_MS = 24 * HORA_MS;
export const FOTO_MAX_BYTES = 1_500_000;

export const ERRO_PRECISAO_RELAMPAGO =
  "GPS impreciso. Vá para um lugar aberto e tente de novo.";
export const ERRO_COORDS_RELAMPAGO = "Não foi possível pegar a sua posição";

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

/** Geohash padrão (base32). */
export const geohash = (lat: number, lng: number, precisao = 6): string => {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = "";
  let bit = 0;
  let ch = 0;
  let par = true;
  while (hash.length < precisao) {
    if (par) {
      const meio = (lngMin + lngMax) / 2;
      if (lng >= meio) {
        ch = (ch << 1) | 1;
        lngMin = meio;
      } else {
        ch <<= 1;
        lngMax = meio;
      }
    } else {
      const meio = (latMin + latMax) / 2;
      if (lat >= meio) {
        ch = (ch << 1) | 1;
        latMin = meio;
      } else {
        ch <<= 1;
        latMax = meio;
      }
    }
    par = !par;
    if (++bit === 5) {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
};

/**
 * Células de precisão 4 (~39 x 20 km) que cobrem 15 km em volta: a do ponto e as vizinhas.
 * Amostra deslocamentos de uma célula em cada direção e remove repetidas.
 */
export const celulasVizinhas = (lat: number, lng: number): string[] => {
  const dLat = 0.176;
  const dLng = 0.352;
  const set = new Set<string>();
  for (const a of [-1, 0, 1]) {
    for (const b of [-1, 0, 1]) {
      const la = Math.max(-89.9, Math.min(89.9, lat + a * dLat));
      let ln = lng + b * dLng;
      if (ln > 180) ln -= 360;
      if (ln < -180) ln += 360;
      set.add(geohash(la, ln, 4));
    }
  }
  return [...set];
};

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export type BodyCriar = {
  lat: number;
  lng: number;
  accuracy: number;
  frase: string;
  descricao: string;
  marcados: string[];
};

export const validarBodyCriar = (body: unknown): BodyCriar | {erro: string} => {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const lat = b.lat;
  const lng = b.lng;
  if (
    typeof lat !== "number" || typeof lng !== "number" ||
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180
  ) {
    return {erro: ERRO_COORDS_RELAMPAGO};
  }
  const accuracy = b.accuracy;
  if (
    typeof accuracy !== "number" || !Number.isFinite(accuracy) ||
    accuracy < 0 || accuracy > PRECISAO_MAX_CRIAR_M
  ) {
    return {erro: ERRO_PRECISAO_RELAMPAGO};
  }
  if (b.frase !== undefined && typeof b.frase !== "string") {
    return {erro: "frase inválida"};
  }
  if (b.descricao !== undefined && typeof b.descricao !== "string") {
    return {erro: "descrição inválida"};
  }
  const frase = texto(b.frase);
  const descricao = texto(b.descricao);
  if (frase.length > LIMITE_FRASE) {
    return {erro: `A frase pode ter até ${LIMITE_FRASE} caracteres`};
  }
  if (descricao.length > LIMITE_DESCRICAO) {
    return {erro: `A descrição pode ter até ${LIMITE_DESCRICAO} caracteres`};
  }
  let marcados: string[] = [];
  if (b.marcados !== undefined) {
    if (!Array.isArray(b.marcados) || b.marcados.some((m) => typeof m !== "string")) {
      return {erro: "marcados inválidos"};
    }
    marcados = [...new Set((b.marcados as string[]).map((m) => m.trim()).filter(Boolean))];
  }
  if (marcados.length > MAX_MARCADOS) {
    return {erro: `Você pode marcar até ${MAX_MARCADOS} amigos`};
  }
  return {lat, lng, accuracy, frase, descricao, marcados};
};

export const validarPosicaoReacao = (
  body: unknown,
): {lat: number; lng: number; accuracy: number} | {erro: string} => {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (
    typeof b.lat !== "number" || typeof b.lng !== "number" ||
    !Number.isFinite(b.lat) || !Number.isFinite(b.lng) ||
    Math.abs(b.lat) > 90 || Math.abs(b.lng) > 180
  ) {
    return {erro: ERRO_COORDS_RELAMPAGO};
  }
  const accuracy = typeof b.accuracy === "number" && Number.isFinite(b.accuracy) ? b.accuracy : 0;
  return {lat: b.lat, lng: b.lng, accuracy};
};

export type StatusRelampago = "ativo" | "expirado";

/** Nunca gravado: `ativo` se não expirou, não foi encerrado e não está oculto. */
export const statusRelampago = (
  r: Pick<Relampago, "expiraEm" | "encerradoEm" | "oculto">,
  agora: number = Date.now(),
): StatusRelampago =>
  agora < Date.parse(r.expiraEm) && !r.encerradoEm && !r.oculto ? "ativo" : "expirado";

export const montarRelampago = (
  criadorId: string,
  dados: BodyCriar,
  agora: number = Date.now(),
): RelampagoCriar => ({
  criadorId,
  lat: dados.lat,
  lng: dados.lng,
  geohash: geohash(dados.lat, dados.lng, 6),
  ...(dados.frase ? {frase: dados.frase} : {}),
  ...(dados.descricao ? {descricao: dados.descricao} : {}),
  marcados: dados.marcados.filter((m) => m !== criadorId),
  criadoEm: new Date(agora).toISOString(),
  expiraEm: new Date(agora + DURACAO_RELAMPAGO_MS).toISOString(),
});

export type MotivoRecusaCriar = string;

/** Limites de criação: 1 ativo, 3 em 24 h e castigo por ocultações. */
export const recusaDeCriacao = (
  doCriador: readonly Relampago[],
  agora: number = Date.now(),
): MotivoRecusaCriar | null => {
  if (doCriador.some((r) => statusRelampago(r, agora) === "ativo")) {
    return "Você já tem um rolê relâmpago ativo. Encerre o atual para criar outro.";
  }
  const naJanela = doCriador.filter((r) => agora - Date.parse(r.criadoEm) < 24 * HORA_MS);
  if (naJanela.length >= MAX_CRIADOS_POR_DIA) {
    return `Limite de ${MAX_CRIADOS_POR_DIA} rolês relâmpago por dia atingido. Tente amanhã.`;
  }
  const ocultacoes = doCriador
    .filter((r) => r.oculto && r.ocultoEm)
    .map((r) => Date.parse(r.ocultoEm as string))
    .filter((t) => agora - t < JANELA_CASTIGO_MS)
    .sort((a, b) => b - a);
  if (ocultacoes.length >= OCULTACOES_PARA_CASTIGO && agora - ocultacoes[0] < DURACAO_CASTIGO_MS) {
    return "Seus rolês relâmpago foram denunciados e você está sem criar por 7 dias.";
  }
  return null;
};

export const contaApta = (
  usuario: {createdAt?: string; nome?: string; fotoUrl?: string} | null,
  agora: number = Date.now(),
): string | null => {
  if (!usuario) return "Perfil não encontrado";
  const criada = Date.parse(usuario.createdAt ?? "");
  if (!Number.isFinite(criada) || agora - criada < IDADE_MIN_CONTA_MS) {
    return "Sua conta precisa ter pelo menos 24 horas para criar um rolê relâmpago.";
  }
  if (!usuario.nome?.trim() || !usuario.fotoUrl?.trim()) {
    return "Complete seu perfil com nome e foto para criar um rolê relâmpago.";
  }
  return null;
};

/** Mapa expõe só pinos ativos dentro do raio. */
export const relampagosNoRaio = (
  lista: readonly Relampago[],
  origem: {lat: number; lng: number; raioKm: number},
  agora: number = Date.now(),
): Relampago[] =>
  lista.filter((r) =>
    statusRelampago(r, agora) === "ativo" &&
    haversineKm(origem.lat, origem.lng, r.lat, r.lng) <= origem.raioKm);

export const distanciaMetros = (
  a: {lat: number; lng: number},
  b: {lat: number; lng: number},
): number => haversineKm(a.lat, a.lng, b.lat, b.lng) * 1000;

/** Arredonda para ~110 m (E2: posição aproximada, sem histórico). */
export const arredondar = (n: number): number => Math.round(n * 1000) / 1000;

/** 23h–6h em São Paulo (UTC-3, sem horário de verão desde 2019). */
export const emHorarioSilencioso = (agora: number = Date.now()): boolean => {
  const hora = new Date(agora - 3 * HORA_MS).getUTCHours();
  return hora >= 23 || hora < 6;
};

export const diaSaoPaulo = (agora: number = Date.now()): string =>
  new Date(agora - 3 * HORA_MS).toISOString().slice(0, 10);

export type CandidatoPush = {
  uid: string;
  lat: number;
  lng: number;
  atualizadoEm: string;
  avisar?: boolean;
  pushDia?: string;
  pushQtd?: number;
  pushCriadores?: string[];
};

/** Quem recebe o push de proximidade: até 15 km, posição de até 6 h, aviso ligado, limites. */
export const destinatariosPush = (
  r: Pick<Relampago, "lat" | "lng" | "criadorId">,
  candidatos: readonly CandidatoPush[],
  bloqueados: ReadonlySet<string>,
  agora: number = Date.now(),
): string[] => {
  if (emHorarioSilencioso(agora)) return [];
  const hoje = diaSaoPaulo(agora);
  return candidatos
    .filter((c) => {
      if (c.uid === r.criadorId || c.avisar === false || bloqueados.has(c.uid)) return false;
      if (agora - Date.parse(c.atualizadoEm) > POSICAO_VALIDA_MS) return false;
      if (haversineKm(r.lat, r.lng, c.lat, c.lng) > RAIO_PUSH_KM) return false;
      if (c.pushDia === hoje) {
        if ((c.pushQtd ?? 0) >= MAX_PUSH_POR_DIA) return false;
        if (c.pushCriadores?.includes(r.criadorId)) return false;
      }
      return true;
    })
    .map((c) => c.uid);
};

export const distanciaTexto = (km: number): string =>
  km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${Math.round(km)} km`;
