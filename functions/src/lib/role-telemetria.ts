import type {PontoGps} from "./calcular-metricas-telemetria";
import {decodificarPolyline, decodificarVelocidades} from "./tracado";
import {validarFotoStory} from "./validar-foto-storage";
import {
  TOLERANCIA_TEMPO_S,
  parsePausas,
  parseTracados,
  segundosPausados,
} from "./pausa-telemetria";
import type {AmostraConquista, AmostraTrecho} from "../types/conquista";
import type {
  ItemHistoricoTelemetria,
  PontoTelemetria,
  RoleTelemetria,
  RoleTelemetriaCreate,
  RoleTelemetriaPatch,
} from "../types/role-telemetria";

/** SPEC 088 Q4: 7 dias corridos, pausas incluídas (era 24 h). */
const MAX_DURACAO_MS = 7 * 24 * 60 * 60 * 1000;
/** SPEC 088 §9.1: viagem de vários dias (era 2.000 km). */
const MAX_DISTANCIA_KM = 10_000;
const MAX_VELOCIDADE_KMH = 350;
const TITULO_MAX = 80;
const TEXTO_PONTO_MAX = 200;
/** Por segmento (`tracados[i]`). */
const TRACADO_SEGMENTO_MAX = 20_000;
/** SPEC 088 §9.2: o `tracado` legado concatena todos os segmentos. */
const TRACADO_MAX = 200_000;
const TRACADO_CARACTERES = /^[?-~]*$/;
const TZ = "America/Sao_Paulo";

const isNumeroFinito = (valor: unknown): valor is number =>
  typeof valor === "number" && Number.isFinite(valor);

const isIso = (valor: unknown): valor is string =>
  typeof valor === "string" && Number.isFinite(Date.parse(valor));

const umaCasa = (n: number): number => Math.round(n * 10) / 10;
const duasCasas = (n: number): number => Math.round(n * 100) / 100;

export const tituloDefaultTelemetria = (encerradoEm: string): string => {
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(encerradoEm));
  const valor = (tipo: Intl.DateTimeFormatPartTypes): string =>
    partes.find((p) => p.type === tipo)?.value ?? "";
  return `Rolê · ${valor("day")}/${valor("month")} ${valor("hour")}:${valor("minute")}`;
};

const validarPonto = (
  valor: unknown,
  campo: string,
): {ok: true; ponto: PontoTelemetria} | {ok: false; erro: string} => {
  if (!valor || typeof valor !== "object") {
    return {ok: false, erro: `${campo} é obrigatório`};
  }
  const o = valor as Record<string, unknown>;
  if (!isNumeroFinito(o.lat) || o.lat < -90 || o.lat > 90) {
    return {ok: false, erro: `${campo}.lat inválido`};
  }
  if (!isNumeroFinito(o.lng) || o.lng < -180 || o.lng > 180) {
    return {ok: false, erro: `${campo}.lng inválido`};
  }
  const nome = o.nome === undefined || o.nome === null ? "" : o.nome;
  const endereco =
    o.endereco === undefined || o.endereco === null ? "" : o.endereco;
  if (typeof nome !== "string" || nome.length > TEXTO_PONTO_MAX) {
    return {ok: false, erro: `${campo}.nome inválido`};
  }
  if (typeof endereco !== "string" || endereco.length > TEXTO_PONTO_MAX) {
    return {ok: false, erro: `${campo}.endereco inválido`};
  }
  return {
    ok: true,
    ponto: {
      lat: o.lat,
      lng: o.lng,
      nome: nome.trim(),
      endereco: endereco.trim(),
    },
  };
};

export const validarBodyRoleTelemetria = (
  body: Record<string, unknown>,
  uid: string,
):
  | {ok: true; dados: RoleTelemetriaCreate}
  | {ok: false; erro: string} => {
  const numericos = [
    "velocidadeMaxKmh",
    "velocidadeMediaKmh",
    "distanciaKm",
    "tempoSegundos",
    "tempoMovimentoSegundos",
  ] as const;
  for (const campo of numericos) {
    if (body[campo] === undefined) {
      return {ok: false, erro: `${campo} é obrigatório`};
    }
    if (!isNumeroFinito(body[campo]) || body[campo] < 0) {
      return {ok: false, erro: `${campo} inválido`};
    }
  }

  if (!isIso(body.iniciadoEm) || !isIso(body.encerradoEm)) {
    return {ok: false, erro: "timestamps inválidos"};
  }

  const iniciadoMs = Date.parse(body.iniciadoEm);
  const encerradoMs = Date.parse(body.encerradoEm);
  if (encerradoMs <= iniciadoMs) {
    return {ok: false, erro: "encerradoEm deve ser posterior a iniciadoEm"};
  }
  if (encerradoMs - iniciadoMs > MAX_DURACAO_MS) {
    return {ok: false, erro: "duração máxima é 7 dias"};
  }

  const pausasLidas = parsePausas(body.pausas, iniciadoMs, encerradoMs);
  if (!pausasLidas.ok) {
    return pausasLidas;
  }
  const pausas = pausasLidas.pausas;

  const tempoSegundos = Math.floor(body.tempoSegundos as number);
  const tempoMovimentoSegundos = Math.floor(
    body.tempoMovimentoSegundos as number,
  );
  if (tempoMovimentoSegundos > tempoSegundos) {
    return {ok: false, erro: "tempoMovimentoSegundos maior que tempoSegundos"};
  }

  // SPEC 088 §3.2: só confere a soma quando o app novo manda as pausas.
  const temPausa = body.tempoPausadoSegundos !== undefined || pausas.length > 0;
  let tempoPausadoSegundos = 0;
  if (temPausa) {
    if (
      body.tempoPausadoSegundos !== undefined &&
      (!isNumeroFinito(body.tempoPausadoSegundos) || body.tempoPausadoSegundos < 0)
    ) {
      return {ok: false, erro: "tempoPausadoSegundos inválido"};
    }
    tempoPausadoSegundos = body.tempoPausadoSegundos === undefined ?
      segundosPausados(pausas) :
      Math.floor(body.tempoPausadoSegundos as number);
    const relogioS = (encerradoMs - iniciadoMs) / 1000;
    if (Math.abs(tempoSegundos + tempoPausadoSegundos - relogioS) > TOLERANCIA_TEMPO_S) {
      return {ok: false, erro: "tempo pausado não fecha com a duração"};
    }
  }

  const distanciaKm = duasCasas(body.distanciaKm as number);
  const velocidadeMaxKmh = umaCasa(body.velocidadeMaxKmh as number);
  const velocidadeMediaKmh = umaCasa(body.velocidadeMediaKmh as number);

  if (distanciaKm > MAX_DISTANCIA_KM) {
    return {ok: false, erro: "distanciaKm acima do limite"};
  }
  if (velocidadeMaxKmh > MAX_VELOCIDADE_KMH) {
    return {ok: false, erro: "velocidadeMaxKmh acima do limite"};
  }

  const inicio = validarPonto(body.pontoInicio, "pontoInicio");
  if (!inicio.ok) {
    return inicio;
  }
  const fim = validarPonto(body.pontoFim, "pontoFim");
  if (!fim.ok) {
    return fim;
  }

  const tracado =
    body.tracado === undefined || body.tracado === null ? "" : body.tracado;
  if (
    typeof tracado !== "string" ||
    tracado.length > TRACADO_MAX ||
    !TRACADO_CARACTERES.test(tracado)
  ) {
    return {ok: false, erro: "tracado inválido"};
  }

  const tracadoVelocidades =
    body.tracadoVelocidades === undefined || body.tracadoVelocidades === null ?
      "" :
      body.tracadoVelocidades;
  if (
    typeof tracadoVelocidades !== "string" ||
    tracadoVelocidades.length > TRACADO_MAX ||
    !TRACADO_CARACTERES.test(tracadoVelocidades)
  ) {
    return {ok: false, erro: "tracadoVelocidades inválido"};
  }
  if (tracadoVelocidades.length > 0) {
    const nPontos = decodificarPolyline(tracado).length;
    const nVel = decodificarVelocidades(tracadoVelocidades).length;
    if (nPontos < 2 || nVel !== nPontos) {
      return {ok: false, erro: "tracadoVelocidades inválido"};
    }
  }

  const segmentos = parseTracados(body.tracados, textoTracadoSegmento);
  if (!segmentos.ok) {
    return segmentos;
  }

  const tituloBruto = typeof body.titulo === "string" ? body.titulo.trim() : "";
  if (tituloBruto.length > TITULO_MAX) {
    return {ok: false, erro: "titulo inválido"};
  }
  const titulo =
    tituloBruto.length > 0 ?
      tituloBruto :
      tituloDefaultTelemetria(body.encerradoEm);

  const publica = parsePublica(body.publica);
  if (publica === undefined) {
    return {ok: false, erro: "publica inválida"};
  }

  const fotos = body.fotosUrls === undefined || body.fotosUrls === null ?
    {ok: true as const, fotosUrls: []} :
    parseFotosTelemetria(body.fotosUrls, uid);
  if (!fotos.ok) {
    return fotos;
  }

  return {
    ok: true,
    dados: {
      titulo,
      velocidadeMaxKmh,
      velocidadeMediaKmh,
      distanciaKm,
      tempoSegundos,
      tempoMovimentoSegundos,
      iniciadoEm: body.iniciadoEm,
      encerradoEm: body.encerradoEm,
      pontoInicio: inicio.ponto,
      pontoFim: fim.ponto,
      tracado,
      tracadoVelocidades,
      publica,
      fotosUrls: fotos.fotosUrls,
      ...(temPausa ? {tempoPausadoSegundos, pausas} : {}),
      ...(segmentos.tracados ? {tracados: segmentos.tracados} : {}),
    },
  };
};

const textoTracadoSegmento = (texto: unknown): texto is string =>
  typeof texto === "string" &&
  texto.length <= TRACADO_SEGMENTO_MAX &&
  TRACADO_CARACTERES.test(texto);

const CHAVES_PATCH = new Set(["publica", "fotosUrls"]);

/** Aceita `publica`, `fotosUrls` ou os dois. Outra chave, ou nenhuma das duas: 400. */
export const validarPatchTelemetria = (
  body: Record<string, unknown>,
  uid: string,
): {ok: true; dados: RoleTelemetriaPatch} | {ok: false; erro: string} => {
  const chaves = Object.keys(body);
  if (chaves.length === 0 || chaves.some((chave) => !CHAVES_PATCH.has(chave))) {
    return {ok: false, erro: "body inválido"};
  }
  const dados: RoleTelemetriaPatch = {};
  if ("publica" in body) {
    if (typeof body.publica !== "boolean") {
      return {ok: false, erro: "publica inválida"};
    }
    dados.publica = body.publica;
  }
  if ("fotosUrls" in body) {
    const fotos = parseFotosTelemetria(body.fotosUrls, uid);
    if (!fotos.ok) {
      return fotos;
    }
    dados.fotosUrls = fotos.fotosUrls;
  }
  return {ok: true, dados};
};

export const MAX_FOTOS_TELEMETRIA = 4;
export const ERRO_FOTOS_TELEMETRIA = "fotosUrls inválidas";

/** Lista inteira, 0..4, cada URL do Storage em `telemetria/{uid}/`. */
export const parseFotosTelemetria = (
  valor: unknown,
  uid: string,
): {ok: true; fotosUrls: string[]} | {ok: false; erro: string} => {
  if (!Array.isArray(valor) || valor.length > MAX_FOTOS_TELEMETRIA) {
    return {ok: false, erro: ERRO_FOTOS_TELEMETRIA};
  }
  const fotosUrls: string[] = [];
  for (const item of valor) {
    if (!validarFotoStory(item, `telemetria/${uid}`).ok) {
      return {ok: false, erro: ERRO_FOTOS_TELEMETRIA};
    }
    fotosUrls.push((item as string).trim());
  }
  return {ok: true, fotosUrls};
};

/** `undefined` no body → privado (padrão do POST). `undefined` de retorno = inválido. */
export const parsePublica = (valor: unknown): boolean | undefined => {
  if (valor === undefined || valor === null) {
    return false;
  }
  if (typeof valor !== "boolean") {
    return undefined;
  }
  return valor;
};

export const paraItemHistoricoTelemetria = (
  doc: RoleTelemetria,
): ItemHistoricoTelemetria => ({
  id: doc.id,
  tipo: "telemetria",
  titulo: doc.titulo,
  distanciaKm: doc.distanciaKm,
  tempoSegundos: doc.tempoSegundos,
  encerradoEm: doc.encerradoEm,
  publica: doc.publica,
  fotoUrl: doc.fotosUrls?.[0] ?? "",
  pontoInicio: doc.pontoInicio,
  pontoFim: doc.pontoFim,
});

export const MAX_AMOSTRAS_CONQUISTA = 6;
export const MAX_PONTOS_AMOSTRA = 120;
const PROVIDER_MAX = 16;
const CONQUISTA_ID_MAX = 128;

const numeroOuNull = (valor: unknown): number | null =>
  isNumeroFinito(valor) ? valor : null;

const parsePontoAmostra = (valor: unknown): PontoGps | null => {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  if (
    !isNumeroFinito(o.lat) || Math.abs(o.lat) > 90 ||
    !isNumeroFinito(o.lng) || Math.abs(o.lng) > 180 ||
    !isNumeroFinito(o.t)
  ) {
    return null;
  }
  const provider =
    typeof o.provider === "string" && o.provider.length <= PROVIDER_MAX ?
      o.provider :
      null;
  return {
    lat: o.lat,
    lng: o.lng,
    t: o.t,
    speed: numeroOuNull(o.speed),
    accuracy: numeroOuNull(o.accuracy),
    provider,
  };
};

const parseAmostra = (valor: unknown): AmostraConquista | null => {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  const conquistaId = typeof o.conquistaId === "string" ? o.conquistaId.trim() : "";
  if (!conquistaId || conquistaId.length > CONQUISTA_ID_MAX || !Array.isArray(o.pontos)) {
    return null;
  }
  const pontos = o.pontos
    .map(parsePontoAmostra)
    .filter((p): p is PontoGps => p !== null)
    .slice(0, MAX_PONTOS_AMOSTRA);
  return {conquistaId, pontos};
};

/**
 * `amostras` opcional do `POST /telemetria` (SPEC 056). Nunca recusa o passeio:
 * pedaço fora de tipo some e o excedente é cortado.
 */
export const parseAmostrasConquista = (valor: unknown): AmostraConquista[] => {
  if (!Array.isArray(valor)) return [];
  return valor
    .map(parseAmostra)
    .filter((a): a is AmostraConquista => a !== null)
    .slice(0, MAX_AMOSTRAS_CONQUISTA);
};

export const parseLimiteTelemetria = (raw: unknown): number => {
  const n = typeof raw === "string" ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isFinite(n) || n < 1) {
    return 50;
  }
  return Math.min(n, 100);
};

export const MAX_AMOSTRAS_TRECHO = 6;
export const MAX_PONTOS_BORDA_TRECHO = 20;

const pontosDe = (valor: unknown): PontoGps[] | null =>
  Array.isArray(valor) ?
    valor
      .map(parsePontoAmostra)
      .filter((p): p is PontoGps => p !== null)
      .slice(0, MAX_PONTOS_BORDA_TRECHO) :
    null;

const parseAmostraTrecho = (valor: unknown): AmostraTrecho | null => {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  const conquistaId = typeof o.conquistaId === "string" ? o.conquistaId.trim() : "";
  if (!conquistaId || conquistaId.length > CONQUISTA_ID_MAX) return null;
  const pontosA = pontosDe(o.pontosA);
  const pontosB = pontosDe(o.pontosB);
  if (!pontosA || !pontosB) return null;
  return {conquistaId, pontosA, pontosB};
};

/**
 * `amostrasTrecho` opcional do `POST /telemetria` (SPEC 077 §4.1). Como as
 * amostras de pino, nunca recusa o passeio.
 */
export const parseAmostrasTrecho = (valor: unknown): AmostraTrecho[] => {
  if (!Array.isArray(valor)) return [];
  return valor
    .map(parseAmostraTrecho)
    .filter((a): a is AmostraTrecho => a !== null)
    .slice(0, MAX_AMOSTRAS_TRECHO);
};
