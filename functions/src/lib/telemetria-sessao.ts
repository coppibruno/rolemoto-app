import {createHash, randomBytes, timingSafeEqual} from "crypto";
import {
  aplicarPonto,
  estadoCalculoInicial,
  type PontoGps,
} from "./calcular-metricas-telemetria";
import type {
  TelemetriaSessao,
  TelemetriaSessaoCriada,
} from "../types/telemetria-sessao";
import type {TelemetriaSessaoInterna} from
  "../repositories/interfaces/telemetria-sessao.repository";
import {telemetriaSessaoRepository} from "../repositories";
import {INTERVALO_MINIMO_POSICAO_MS} from "./comboio";
import {carregarConfigComboio, registrarPosicao} from "./comboio-servico";
import {erroDe, log} from "./log";

export const HEADER_SESSAO_TOKEN = "x-rolemoto-sessao-token";

const MAX_SESSAO_MS = 24 * 60 * 60 * 1000;

export const hashTokenSessao = (token: string): string =>
  createHash("sha256").update(token, "utf8").digest("hex");

export const tokensIguais = (a: string, b: string): boolean => {
  const ha = Buffer.from(hashTokenSessao(a), "hex");
  const hb = Buffer.from(b, "hex");
  if (ha.length !== hb.length) return false;
  return timingSafeEqual(ha, hb);
};

export const sessaoParaResposta = (
  doc: TelemetriaSessaoInterna,
): TelemetriaSessao => ({
  id: doc.id,
  usuarioId: doc.usuarioId,
  iniciadoEm: doc.iniciadoEm,
  distanciaKm: doc.distanciaKm,
  velocidadeMaxKmh: doc.velocidadeMaxKmh,
  velocidadeAtualKmh: doc.velocidadeAtualKmh,
  somaVelocidadesKmh: doc.somaVelocidadesKmh,
  quantidadeVelocidades: doc.quantidadeVelocidades,
  tempoMovimentoSegundos: doc.tempoMovimentoSegundos,
  primeiro: doc.primeiro,
  ultimo: doc.ultimo,
  paradoDesde: doc.paradoDesde,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

export const criarTelemetriaSessao = async (
  usuarioId: string,
  roleId: string | null = null,
): Promise<TelemetriaSessaoCriada> => {
  await telemetriaSessaoRepository.excluirPorUsuario(usuarioId);
  const token = randomBytes(32).toString("hex");
  const iniciadoEm = new Date().toISOString();
  const sessao = await telemetriaSessaoRepository.criar({
    usuarioId,
    tokenHash: hashTokenSessao(token),
    iniciadoEm,
    roleId,
    ...estadoCalculoInicial(),
  });
  return {id: sessao.id, token, iniciadoEm};
};

export const parsePontoCapgo = (
  body: Record<string, unknown>,
): {ok: true; ponto: PontoGps} | {ok: false; erro: string} => {
  if (!Number.isFinite(body.latitude) || !Number.isFinite(body.longitude)) {
    return {ok: false, erro: "latitude/longitude inválidos"};
  }
  const lat = body.latitude as number;
  const lng = body.longitude as number;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {ok: false, erro: "coordenadas fora do intervalo"};
  }
  const time =
    typeof body.time === "number" && Number.isFinite(body.time) ?
      body.time :
      Date.now();
  const accuracy =
    typeof body.accuracy === "number" && Number.isFinite(body.accuracy) ?
      body.accuracy :
      null;
  const speed =
    typeof body.speed === "number" && Number.isFinite(body.speed) ?
      body.speed :
      null;
  return {
    ok: true,
    ponto: {lat, lng, t: time, speed, accuracy},
  };
};

export const sessaoExpirada = (iniciadoEmIso: string, agora = Date.now()): boolean => {
  const inicio = Date.parse(iniciadoEmIso);
  if (!Number.isFinite(inicio)) return true;
  return agora - inicio > MAX_SESSAO_MS;
};

export const ingerirPontoSessao = async (
  sessaoId: string,
  tokenPlain: string,
  body: Record<string, unknown>,
): Promise<"ok" | "nao_encontrada" | "token_invalido" | "expirada" | "body_invalido"> => {
  const parseado = parsePontoCapgo(body);
  if (!parseado.ok) {
    return "body_invalido";
  }

  const atual = await telemetriaSessaoRepository.buscarPorId(sessaoId);
  if (!atual) {
    return "nao_encontrada";
  }
  if (!tokensIguais(tokenPlain, atual.tokenHash)) {
    return "token_invalido";
  }
  if (sessaoExpirada(atual.iniciadoEm)) {
    await telemetriaSessaoRepository.excluir(sessaoId);
    return "expirada";
  }

  const ok = await telemetriaSessaoRepository.aplicarPontoTransacao(
    sessaoId,
    atual.tokenHash,
    (estado) => aplicarPonto(estado, parseado.ponto),
  );
  if (ok && atual.roleId) {
    await repassarAoComboio(atual, parseado.ponto, body);
  }
  return ok ? "ok" : "nao_encontrada";
};

/**
 * SPEC 072 CB8 — envio nativo em segundo plano. A sessão aberta com `roleId`
 * repassa ao comboio, no máximo 1 ponto por `intervaloEnvioSeg`, o mesmo POST
 * que o Capgo já faz com a tela apagada. Só grava se o piloto ligou o
 * compartilhamento (presença existe). Nunca lança: o ponto da telemetria vale.
 */
const repassarAoComboio = async (
  sessao: TelemetriaSessaoInterna,
  ponto: PontoGps,
  body: Record<string, unknown>,
): Promise<void> => {
  const roleId = sessao.roleId;
  if (!roleId) return;
  try {
    const config = await carregarConfigComboio();
    if (!config.ativo) return;
    const agora = Date.now();
    const intervalo = Math.max(
      config.intervaloEnvioSeg * 1000 - 2000,
      INTERVALO_MINIMO_POSICAO_MS,
    );
    if (sessao.comboioEnviadoEm !== null && agora - sessao.comboioEnviadoEm < intervalo) {
      return;
    }
    const rumo = typeof body.bearing === "number" && Number.isFinite(body.bearing) &&
      body.bearing >= 0 && body.bearing <= 360 ? body.bearing : null;
    const velocidadeKmh = typeof ponto.speed === "number" && ponto.speed >= 0 ?
      Math.min(Math.round(ponto.speed * 3.6 * 10) / 10, 500) :
      null;
    // Marca qualquer desfecho: fora do ao vivo ou sem compartilhar também não
    // precisa ser reconsultado a cada ponto (o Capgo manda a cada ~2 s).
    await registrarPosicao(roleId, sessao.usuarioId, {
      lat: ponto.lat,
      lng: ponto.lng,
      precisaoM: typeof ponto.accuracy === "number" ? ponto.accuracy : null,
      velocidadeKmh,
      rumo,
    }, agora);
    await telemetriaSessaoRepository.marcarComboioEnviado(sessao.id, agora);
  } catch (error) {
    log.warn("Comboio", "Falha no repasse nativo", {
      sessaoId: sessao.id,
      roleId,
      ...erroDe(error),
    });
  }
};
