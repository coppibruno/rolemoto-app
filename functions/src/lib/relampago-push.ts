import {haversineKm} from "./geo";
import {erroDe, log} from "./log";
import {notificarRelampagoPerto} from "./notificacoes";
import {
  POSICAO_VALIDA_MS,
  celulasVizinhas,
  destinatariosPush,
  diaSaoPaulo,
  distanciaTexto,
} from "./relampago";
import {
  bloqueioRepository,
  configRepository,
  relampagoRepository,
} from "../repositories";
import type {Relampago} from "../types/relampago";

const TETO_DESTINATARIOS = 300;

/** SPEC 083 E2 — flag `config/relampago.pushProximidade` (começa desligada). */
export const pushProximidadeLigado = async (): Promise<boolean> => {
  const cfg = await configRepository.ler("relampago");
  return cfg?.pushProximidade === true;
};

/**
 * Push para quem está a até 15 km. Nunca lança. Devolve quantos receberam.
 * Sem posição conhecida, sem push: não há rastreamento em segundo plano.
 */
export const enviarPushProximidade = async (
  r: Relampago,
  agora: number = Date.now(),
): Promise<number> => {
  try {
    if (!(await pushProximidadeLigado())) return 0;
    const desde = new Date(agora - POSICAO_VALIDA_MS).toISOString();
    const candidatos = await relampagoRepository.listarPosicoesPorPrefixos(
      celulasVizinhas(r.lat, r.lng),
      desde,
    );
    // Bloqueio em qualquer sentido com o criador: um set só.
    const bloqueados = await bloqueioRepository.setDoPar(r.criadorId);
    const alvos = new Set(
      destinatariosPush(r, candidatos.slice(0, TETO_DESTINATARIOS), bloqueados, agora),
    );
    if (alvos.size === 0) return 0;
    const posicoes = new Map(candidatos.map((c) => [c.uid, c]));
    const enviados: string[] = [];
    for (const uid of alvos) {
      const pos = posicoes.get(uid);
      if (!pos) continue;
      const km = haversineKm(r.lat, r.lng, pos.lat, pos.lng);
      await notificarRelampagoPerto(uid, r.criadorId, r.id, distanciaTexto(km), r.frase ?? "");
      enviados.push(uid);
    }
    await relampagoRepository.registrarPush(enviados, diaSaoPaulo(agora), r.criadorId);
    await relampagoRepository.atualizar(r.id, {pushEnviadoEm: new Date(agora).toISOString()});
    return enviados.length;
  } catch (error) {
    log.error("Relampago", "Falha no push de proximidade", {id: r.id, ...erroDe(error)});
    return 0;
  }
};
