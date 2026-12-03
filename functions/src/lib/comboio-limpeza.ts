import {CloudTasksClient} from "@google-cloud/tasks";
import {ATRASO_LIMPEZA_MS} from "./comboio";
import {lembretesEnviarUrl} from "./lembretes";
import {erroDe, log} from "./log";
import {
  CONFIG_ROLE_AO_VIVO_PADRAO,
  janelaAoVivo,
  type ConfigRoleAoVivo,
  type RoleComJanela,
} from "./status-role";

/**
 * SPEC 072 CB7 — tarefa `fim + 15 min` que apaga as presenças do rolê
 * (`POST /interno/roles/:id/limpar-presenca`), no padrão de `role-ao-vivo.ts`.
 *
 * Agendada quando alguém liga o compartilhamento: só rolê com comboio ganha task.
 * O nome leva o instante (ALREADY_EXISTS = já agendada). Se o horário mudar,
 * o próximo "compartilhar" agenda outra; a antiga, ao rodar, só apaga se o rolê
 * já encerrou. No emulator só loga.
 */

const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "rolemoto-bc47f";
const LOCATION = "us-central1";
const QUEUE = "lembretes-role";
const LIMITE_AGENDA_MS = 29 * 24 * 60 * 60 * 1000;

let clienteCache: CloudTasksClient | null = null;
const cliente = (): CloudTasksClient => {
  if (!clienteCache) clienteCache = new CloudTasksClient();
  return clienteCache;
};

const baseUrl = (): string =>
  (process.env.FUNCTIONS_BASE_URL ??
    `https://${LOCATION}-${PROJECT_ID}.cloudfunctions.net/api`).replace(/\/$/, "");

export const urlLimpezaComboio = (roleId: string): string =>
  `${baseUrl()}/interno/roles/${encodeURIComponent(roleId)}/limpar-presenca`;

/** Instante (ms) da limpeza: fim base da janela + 15 min. */
export const instanteLimpezaComboio = (
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): number | null => {
  const janela = janelaAoVivo(role, config);
  return janela ? janela.fimBase + ATRASO_LIMPEZA_MS : null;
};

/** Nunca lança. */
export const agendarLimpezaComboio = async (
  roleId: string,
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): Promise<void> => {
  const instante = instanteLimpezaComboio(role, config);
  if (instante === null) return;
  const ctx = {roleId, instante: new Date(instante).toISOString()};
  if (instante <= Date.now() || instante - Date.now() > LIMITE_AGENDA_MS) {
    log.info("Comboio", "Limpeza não agendada", ctx);
    return;
  }
  if (process.env.FUNCTIONS_EMULATOR === "true") {
    log.info("Comboio", "Limpeza ignorada no emulator", ctx);
    return;
  }
  try {
    const parent = cliente().queuePath(PROJECT_ID, LOCATION, QUEUE);
    await cliente().createTask({
      parent,
      task: {
        name: `${parent}/tasks/comboio-limpar-${roleId}-${Math.floor(instante / 1000)}`,
        scheduleTime: {seconds: Math.floor(instante / 1000)},
        httpRequest: {
          httpMethod: "POST",
          url: urlLimpezaComboio(roleId),
          body: Buffer.from(JSON.stringify({roleId})).toString("base64"),
          headers: {"Content-Type": "application/json"},
          oidcToken: {
            serviceAccountEmail: `${PROJECT_ID}@appspot.gserviceaccount.com`,
            audience: lembretesEnviarUrl(),
          },
        },
      },
    });
    log.info("Comboio", "Limpeza agendada", ctx);
  } catch (error: unknown) {
    if ((error as {code?: number}).code === 6) return;
    log.error("Comboio", "Erro ao agendar limpeza", {...ctx, ...erroDe(error)});
  }
};
