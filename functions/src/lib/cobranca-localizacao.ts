import {CloudTasksClient} from "@google-cloud/tasks";
import {carregarConfigComboio} from "./comboio-servico";
import {carregarConfigRoleAoVivo} from "./config-role-ao-vivo";
import {lembretesEnviarUrl} from "./lembretes";
import {erroDe, log} from "./log";
import {notificarLocalizacaoPendente} from "./notificacoes";
import {statusRole} from "./status-role";
import {
  presencaComboioRepository,
  roleRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {UsuarioRole} from "../types/usuario-role";

/**
 * SPEC 076 CR7 — 1 min depois do início, avisa quem confirmou "Compartilhar
 * quando começar" e ainda não está no mapa.
 *
 * O início automático depende de o push silencioso acordar o app, e o iPhone
 * pode atrasar ou descartar esse push (nem entrega com o app encerrado à mão).
 * Sem este aviso a falha passava em silêncio. No emulator só loga.
 */

export const ATRASO_COBRANCA_MS = 60 * 1000;
/** Tarefa muito atrasada (fila parada) não avisa mais. */
const ATRASO_MAXIMO_MS = 15 * 60 * 1000;
const LIMITE_CONFIRMADOS = 500;
const LOTE = 10;

const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "rolemoto-bc47f";
const LOCATION = "us-central1";
const QUEUE = "lembretes-role";

let clienteCache: CloudTasksClient | null = null;
const cliente = (): CloudTasksClient => {
  if (!clienteCache) clienteCache = new CloudTasksClient();
  return clienteCache;
};

const urlCobranca = (roleId: string): string => {
  const base = (process.env.FUNCTIONS_BASE_URL ??
    `https://${LOCATION}-${PROJECT_ID}.cloudfunctions.net/api`).replace(/\/$/, "");
  return `${base}/interno/roles/${encodeURIComponent(roleId)}/cobrar-localizacao`;
};

type Confirmado = Pick<
  UsuarioRole,
  "usuarioId" | "notificar" | "compartilharLocalizacao"
>;

/** Confirmou, não silenciou o rolê e não está no mapa. O líder fica de fora. */
export const pendentesDeLocalizacao = (
  confirmados: Confirmado[],
  noMapa: string[],
  liderId: string,
): string[] => {
  const presentes = new Set(noMapa);
  return confirmados
    .filter((v) =>
      v.compartilharLocalizacao &&
      v.notificar !== false &&
      v.usuarioId !== liderId &&
      !presentes.has(v.usuarioId))
    .map((v) => v.usuarioId);
};

/** Agenda o aviso para daqui a 1 min. Nunca lança. */
export const agendarCobrancaLocalizacao = async (
  roleId: string,
  agora = Date.now(),
): Promise<void> => {
  const instante = agora + ATRASO_COBRANCA_MS;
  const ctx = {roleId, instante: new Date(instante).toISOString()};
  if (process.env.FUNCTIONS_EMULATOR === "true") {
    log.info("Comboio", "Cobrança ignorada no emulator", ctx);
    return;
  }
  try {
    const parent = cliente().queuePath(PROJECT_ID, LOCATION, QUEUE);
    const segundos = Math.floor(instante / 1000);
    await cliente().createTask({
      parent,
      task: {
        name: `${parent}/tasks/comboio-cobrar-${roleId}-${segundos}`,
        scheduleTime: {seconds: segundos},
        httpRequest: {
          httpMethod: "POST",
          url: urlCobranca(roleId),
          body: Buffer.from(JSON.stringify({roleId, instante: ctx.instante})).toString("base64"),
          headers: {"Content-Type": "application/json"},
          oidcToken: {
            serviceAccountEmail: `${PROJECT_ID}@appspot.gserviceaccount.com`,
            audience: lembretesEnviarUrl(),
          },
        },
      },
    });
    log.info("Comboio", "Cobrança agendada", ctx);
  } catch (error: unknown) {
    // 6 = ALREADY_EXISTS (idempotente)
    if ((error as {code?: number}).code === 6) return;
    log.error("Comboio", "Erro ao agendar cobrança", {...ctx, ...erroDe(error)});
  }
};

/** Handler da tarefa. */
export const cobrarLocalizacaoPendente = async (
  roleId: string,
  instante: unknown,
  agora = Date.now(),
): Promise<{ignorado?: string; avisados?: number}> => {
  const previsto = typeof instante === "string" ? Date.parse(instante) : NaN;
  if (Number.isNaN(previsto)) return {ignorado: "payload inválido"};
  if (agora - previsto > ATRASO_MAXIMO_MS) return {ignorado: "tarefa atrasada"};

  const role = await roleRepository.buscarPorId(roleId);
  if (!role || !role.localizacaoAoVivo) return {ignorado: "rolê sem localização"};
  if (!(await carregarConfigComboio()).ativo) return {ignorado: "comboio desligado"};
  if (statusRole(role, agora, await carregarConfigRoleAoVivo()) !== "ao_vivo") {
    return {ignorado: "rolê fora do ao vivo"};
  }

  const [confirmados, presencas] = await Promise.all([
    usuarioRoleRepository.listarConfirmadosDoRole(roleId, LIMITE_CONFIRMADOS),
    presencaComboioRepository.listarPorRole(roleId),
  ]);
  const uids = pendentesDeLocalizacao(
    confirmados,
    presencas.map((p) => p.usuarioId),
    role.criadorId,
  );
  for (let i = 0; i < uids.length; i += LOTE) {
    await Promise.all(uids.slice(i, i + LOTE).map((uid) =>
      notificarLocalizacaoPendente(uid, roleId, role.titulo).catch((error) => {
        log.warn("Comboio", "Falha ao cobrar localização", {roleId, uid, ...erroDe(error)});
      })));
  }
  return {avisados: uids.length};
};
