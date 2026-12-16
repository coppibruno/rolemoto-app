import {haversineKm} from "./geo";

/**
 * SPEC 072 — comboio: regras puras (sem Firestore).
 *
 * - Estado do ponto: `agora − atualizadoEm > semSinalSeg` → `sem_sinal`.
 * - Afastamento: distância ao participante mais próximo que também compartilha
 *   (e está com sinal), não ao centro do grupo.
 * - Par piloto + mochilinha (vínculo `ativo`, SPEC 070) vira um ponto só, na
 *   posição do piloto. Se só um dos dois compartilha, o ponto é o dele.
 * - Alerta: um por episódio. O episódio acaba quando a pessoa volta ao grupo.
 *
 * A leitura de `config/comboio` fica em `comboio-servico.ts`.
 */

export type ConfigComboio = {
  ativo: boolean;
  intervaloEnvioSeg: number;
  semSinalSeg: number;
  distanciaAfastadoM: number;
  semSinalAlertaSeg: number;
  intervaloAvaliacaoSeg: number;
};

export const CONFIG_COMBOIO_PADRAO: ConfigComboio = {
  ativo: false,
  intervaloEnvioSeg: 12,
  semSinalSeg: 120,
  distanciaAfastadoM: 3000,
  semSinalAlertaSeg: 300,
  intervaloAvaliacaoSeg: 60,
};

/** Abaixo disso a posição leva 429 (por uid). */
export const INTERVALO_MINIMO_POSICAO_MS = 5 * 1000;

/** Limpeza das presenças depois do fim da janela (CB7). */
export const ATRASO_LIMPEZA_MS = 15 * 60 * 1000;

const numeroPositivo = (valor: unknown, padrao: number): number =>
  typeof valor === "number" && Number.isFinite(valor) && valor > 0 ?
    valor :
    padrao;

/** Doc ausente ou campo fora do contrato cai no padrão. */
export const lerConfigComboio = (dados: unknown): ConfigComboio => {
  const bruto = dados && typeof dados === "object" ?
    dados as Record<string, unknown> :
    {};
  const p = CONFIG_COMBOIO_PADRAO;
  return {
    ativo: bruto.ativo === true,
    intervaloEnvioSeg: numeroPositivo(bruto.intervaloEnvioSeg, p.intervaloEnvioSeg),
    semSinalSeg: numeroPositivo(bruto.semSinalSeg, p.semSinalSeg),
    distanciaAfastadoM: numeroPositivo(bruto.distanciaAfastadoM, p.distanciaAfastadoM),
    semSinalAlertaSeg: numeroPositivo(bruto.semSinalAlertaSeg, p.semSinalAlertaSeg),
    intervaloAvaliacaoSeg: numeroPositivo(
      bruto.intervaloAvaliacaoSeg,
      p.intervaloAvaliacaoSeg,
    ),
  };
};

export type EstadoPontoComboio = "ok" | "sem_sinal";

export const estadoPonto = (
  atualizadoEmMs: number,
  agoraMs: number,
  config: Pick<ConfigComboio, "semSinalSeg">,
): EstadoPontoComboio =>
  agoraMs - atualizadoEmMs > config.semSinalSeg * 1000 ? "sem_sinal" : "ok";

export type Coord = {lat: number; lng: number};

export const distanciaM = (a: Coord, b: Coord): number =>
  haversineKm(a.lat, a.lng, b.lat, b.lng) * 1000;

/** Ponto com posição, já lido da presença. */
export type PontoComboio = Coord & {
  uid: string;
  atualizadoEmMs: number;
  /** Episódio de afastamento em curso (ms) ou `null`. */
  afastadoDesdeMs: number | null;
  /** Push do episódio já enviado (ms) ou `null`. */
  alertaEnviadoEmMs: number | null;
  /** SPEC 088: gravação pausada — fica no mapa, fora de afastado e sem sinal. */
  pausado?: boolean;
};

export type PontoFundido<T extends PontoComboio = PontoComboio> = T & {
  /** Uid da mochilinha que vai na garupa (só quando os dois compartilham). */
  acompanhanteUid: string | null;
};

export type ParMochilinha = {pilotoId: string; mochilinhaId: string};

/**
 * Funde o par piloto + mochilinha num ponto só (posição do piloto).
 * Só quando os dois compartilham. A ordem dos pontos é preservada.
 */
export const fundirPares = <T extends PontoComboio>(
  pontos: readonly T[],
  pares: readonly ParMochilinha[],
): PontoFundido<T>[] => {
  const presentes = new Set(pontos.map((p) => p.uid));
  const garupaDe = new Map<string, string>();
  const escondidos = new Set<string>();
  for (const par of pares) {
    if (
      par.pilotoId === par.mochilinhaId ||
      !presentes.has(par.pilotoId) ||
      !presentes.has(par.mochilinhaId) ||
      garupaDe.has(par.pilotoId) ||
      escondidos.has(par.mochilinhaId)
    ) {
      continue;
    }
    garupaDe.set(par.pilotoId, par.mochilinhaId);
    escondidos.add(par.mochilinhaId);
  }
  return pontos
    .filter((p) => !escondidos.has(p.uid))
    .map((p) => ({...p, acompanhanteUid: garupaDe.get(p.uid) ?? null}));
};

/**
 * Distância (m) de cada ponto ao vizinho mais próximo que está com sinal.
 * `null` quando não há vizinho com sinal (sozinho no mapa).
 */
export const distanciasVizinhoMaisProximo = (
  pontos: readonly PontoComboio[],
  agoraMs: number,
  config: Pick<ConfigComboio, "semSinalSeg">,
): Map<string, number | null> => {
  const comSinal = pontos.filter(
    (p) => !p.pausado && estadoPonto(p.atualizadoEmMs, agoraMs, config) === "ok",
  );
  const resultado = new Map<string, number | null>();
  for (const ponto of pontos) {
    let menor: number | null = null;
    for (const outro of comSinal) {
      if (outro.uid === ponto.uid) continue;
      const d = distanciaM(ponto, outro);
      if (menor === null || d < menor) menor = d;
    }
    resultado.set(ponto.uid, menor);
  }
  return resultado;
};

export type MotivoForaComboio = "afastado" | "sem_sinal";

/** Situação de um ponto agora (sem olhar o episódio). */
export const motivoFora = (
  ponto: PontoComboio,
  distanciaVizinho: number | null,
  agoraMs: number,
  config: ConfigComboio,
): MotivoForaComboio | null => {
  if (ponto.pausado) return null;
  if (agoraMs - ponto.atualizadoEmMs > config.semSinalAlertaSeg * 1000) {
    return "sem_sinal";
  }
  if (
    estadoPonto(ponto.atualizadoEmMs, agoraMs, config) === "ok" &&
    distanciaVizinho !== null &&
    distanciaVizinho >= config.distanciaAfastadoM
  ) {
    return "afastado";
  }
  return null;
};

/** Para o líder: afastado do vizinho mais próximo (o sem sinal vem pelo `estado`). */
export const estaAfastado = (
  ponto: PontoComboio,
  distanciaVizinho: number | null,
  agoraMs: number,
  config: ConfigComboio,
): boolean =>
  !ponto.pausado &&
  estadoPonto(ponto.atualizadoEmMs, agoraMs, config) === "ok" &&
  distanciaVizinho !== null &&
  distanciaVizinho >= config.distanciaAfastadoM;

export type DecisaoAlerta = {
  uid: string;
  /** Novo estado do episódio a gravar na presença. */
  afastadoDesdeMs: number | null;
  alertaEnviadoEmMs: number | null;
  /** Push a enviar agora (um por episódio). */
  alertar: MotivoForaComboio | null;
};

/**
 * Decide os alertas da rodada. Devolve só os pontos cujo episódio mudou.
 * O líder não gera alerta. Pontos já fundidos: a mochilinha do par não entra.
 */
export const decidirAlertas = (
  pontos: readonly PontoComboio[],
  liderId: string,
  agoraMs: number,
  config: ConfigComboio,
): DecisaoAlerta[] => {
  const distancias = distanciasVizinhoMaisProximo(pontos, agoraMs, config);
  const decisoes: DecisaoAlerta[] = [];
  for (const ponto of pontos) {
    if (ponto.uid === liderId) continue;
    const motivo = motivoFora(ponto, distancias.get(ponto.uid) ?? null, agoraMs, config);
    if (!motivo) {
      if (ponto.afastadoDesdeMs !== null || ponto.alertaEnviadoEmMs !== null) {
        decisoes.push({
          uid: ponto.uid,
          afastadoDesdeMs: null,
          alertaEnviadoEmMs: null,
          alertar: null,
        });
      }
      continue;
    }
    if (ponto.alertaEnviadoEmMs !== null) continue;
    decisoes.push({
      uid: ponto.uid,
      afastadoDesdeMs: ponto.afastadoDesdeMs ?? agoraMs,
      alertaEnviadoEmMs: agoraMs,
      alertar: motivo,
    });
  }
  return decisoes;
};

export type PosicaoValida = {
  lat: number;
  lng: number;
  precisaoM: number | null;
  velocidadeKmh: number | null;
  rumo: number | null;
};

const numeroOpcional = (
  valor: unknown,
  min: number,
  max: number,
): number | null | undefined => {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "number" || !Number.isFinite(valor)) return undefined;
  if (valor < min || valor > max) return undefined;
  return valor;
};

/** Body do `POST /roles/:id/comboio/posicao`. */
export const parsePosicaoComboio = (
  body: unknown,
): {ok: true; posicao: PosicaoValida} | {ok: false; erro: string} => {
  const o = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const {lat, lng} = o;
  if (
    typeof lat !== "number" || typeof lng !== "number" ||
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < -90 || lat > 90 || lng < -180 || lng > 180
  ) {
    return {ok: false, erro: "lat/lng inválidos"};
  }
  const precisaoM = numeroOpcional(o.precisaoM, 0, 100_000);
  const velocidadeKmh = numeroOpcional(o.velocidadeKmh, 0, 500);
  const rumo = numeroOpcional(o.rumo, 0, 360);
  if (precisaoM === undefined) return {ok: false, erro: "precisaoM inválida"};
  if (velocidadeKmh === undefined) return {ok: false, erro: "velocidadeKmh inválida"};
  if (rumo === undefined) return {ok: false, erro: "rumo inválido"};
  return {ok: true, posicao: {lat, lng, precisaoM, velocidadeKmh, rumo}};
};
