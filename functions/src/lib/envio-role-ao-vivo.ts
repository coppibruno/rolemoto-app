import {agendarCobrancaLocalizacao} from "./cobranca-localizacao";
import {carregarConfigRoleAoVivo} from "./config-role-ao-vivo";
import {aoEncerrarRole} from "./encerrar-role";
import {erroDe, log} from "./log";
import {notificarRoleAoVivo, sinalizarInicioLocalizacao} from "./notificacoes";
import {
  ATRASO_MAXIMO_INICIO_MS,
  tarefaAtual,
  type PayloadTarefaAoVivo,
} from "./role-ao-vivo";
import {janelaAoVivo, statusRole} from "./status-role";
import {roleRepository, usuarioRoleRepository} from "../repositories";
import type {Role} from "../types/role";

type ResultadoTarefa = {ignorado?: string; enviados?: number; encerrado?: true};

/** Teto de confirmados lidos por rolê no disparo. */
const LIMITE_CONFIRMADOS = 500;
const LOTE = 10;

/**
 * SPEC 076 — passos de início: push "O rolê começou" ao líder e aos aceitos.
 * Com consentimento de localização o texto convida a compartilhar.
 * Devolve quantos destinatários foram tentados. Não lança.
 */
export const dispararInicioRoleAoVivo = async (
  role: Role,
): Promise<number> => {
  const confirmados = await usuarioRoleRepository.listarConfirmadosDoRole(
    role.id,
    LIMITE_CONFIRMADOS,
  );
  const destinos: {uid: string; consentiu: boolean}[] = [
    {uid: role.criadorId, consentiu: role.localizacaoAoVivo},
    ...confirmados
      .filter((v) => v.notificar !== false && v.usuarioId !== role.criadorId)
      .map((v) => ({
        uid: v.usuarioId,
        consentiu: role.localizacaoAoVivo && v.compartilharLocalizacao,
      })),
  ].filter((d) => Boolean(d.uid));

  for (let i = 0; i < destinos.length; i += LOTE) {
    await Promise.all(destinos.slice(i, i + LOTE).map(async (d) => {
      try {
        await notificarRoleAoVivo(d.uid, role.id, role.titulo, d.consentiu);
        if (d.consentiu) {
          await sinalizarInicioLocalizacao(d.uid, role.id);
        }
      } catch (error) {
        log.warn("RoleAoVivo", "Falha em um destinatário", {
          roleId: role.id,
          uid: d.uid,
          ...erroDe(error),
        });
      }
    }));
  }
  // O push silencioso pode não acordar o app (iPhone): confere em 1 min.
  if (destinos.some((d) => d.consentiu && d.uid !== role.criadorId)) {
    await agendarCobrancaLocalizacao(role.id);
  }
  return destinos.length;
};

/**
 * Push `role_ao_vivo` para o criador e os confirmados (com `notificar`).
 * Reavalia o rolê: apagado, remarcado ou fora do ao vivo não envia.
 * Não lança — o handler consome a task.
 */
export const enviarPushRoleAoVivo = async (
  payload: PayloadTarefaAoVivo,
): Promise<ResultadoTarefa> => {
  const ctx = {roleId: payload.roleId, instante: payload.instante};
  try {
    const role = await roleRepository.buscarPorId(payload.roleId);
    if (!role) {
      return {ignorado: "rolê não encontrado"};
    }
    const config = await carregarConfigRoleAoVivo();
    if (!tarefaAtual(payload, role, config)) {
      log.info("RoleAoVivo", "Tarefa velha ignorada", ctx);
      return {ignorado: "tarefa velha"};
    }
    const agora = Date.now();
    if (statusRole(role, agora, config) !== "ao_vivo") {
      return {ignorado: "rolê fora do ao vivo"};
    }
    const janela = janelaAoVivo(role, config);
    if (janela && agora - janela.inicio > ATRASO_MAXIMO_INICIO_MS) {
      return {ignorado: "tarefa atrasada"};
    }

    const enviados = await dispararInicioRoleAoVivo(role);
    log.info("RoleAoVivo", "Push de início enviado", {...ctx, destinatarios: enviados});
    return {enviados};
  } catch (error) {
    log.error("RoleAoVivo", "Erro no push de início", {...ctx, ...erroDe(error)});
    return {ignorado: "falha no envio"};
  }
};

/** Tarefa de fim: a janela fechou sozinha. Chama o ponto de extensão. */
export const processarFimRoleAoVivo = async (
  payload: PayloadTarefaAoVivo,
): Promise<ResultadoTarefa> => {
  const ctx = {roleId: payload.roleId, instante: payload.instante};
  try {
    const role = await roleRepository.buscarPorId(payload.roleId);
    if (!role) {
      return {ignorado: "rolê não encontrado"};
    }
    const config = await carregarConfigRoleAoVivo();
    if (!tarefaAtual(payload, role, config)) {
      log.info("RoleAoVivo", "Tarefa velha ignorada", ctx);
      return {ignorado: "tarefa velha"};
    }
    if (statusRole(role, Date.now(), config) !== "encerrado") {
      return {ignorado: "rolê ainda não encerrou"};
    }
    await aoEncerrarRole(role.id, "fim_da_janela");
    return {encerrado: true};
  } catch (error) {
    log.error("RoleAoVivo", "Erro na tarefa de fim", {...ctx, ...erroDe(error)});
    return {ignorado: "falha no processamento"};
  }
};
