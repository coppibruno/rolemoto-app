import {CloudTasksClient} from "@google-cloud/tasks";
import {erroDe, log} from "./log";
import {lembretesEnviarUrl} from "./lembretes";
import {
  CONFIG_ROLE_AO_VIVO_PADRAO,
  janelaAoVivo,
  type ConfigRoleAoVivo,
  type RoleComJanela,
} from "./status-role";

/**
 * SPEC 071 — tarefas do rolê ao vivo no Cloud Tasks, no mesmo padrão de `lembretes.ts`.
 *
 * - `inicio`: dispara em saída − antecedência e manda o push `role_ao_vivo`
 *   (`POST /interno/roles/:id/ao-vivo`).
 * - `fim`: dispara no fim previsto (ou saída + padrão) e chama `aoEncerrarRole`
 *   (`POST /interno/roles/:id/fim`), para as SPECs 072/073 limparem o que for do rolê.
 *
 * O nome da task leva o instante. Editar a saída/fim cancela a antiga e cria outra.
 * O payload leva o instante esperado: o handler recalcula e ignora tarefa velha.
 * No emulator nada é agendado (log e segue).
 */

export type TipoTarefaAoVivo = "inicio" | "fim";

export type PayloadTarefaAoVivo = {
  roleId: string;
  tipo: TipoTarefaAoVivo;
  /** ISO do instante que a tarefa representa (início da janela ou fim base). */
  instante: string;
};

/** Cloud Tasks recusa scheduleTime a mais de 720h (30 dias). */
const LIMITE_AGENDA_MS = 29 * 24 * 60 * 60 * 1000;
/** Diferença tolerada entre o instante da tarefa e o recalculado. */
const TOLERANCIA_INSTANTE_MS = 60 * 1000;
/** Push de início que chega muito atrasado não sai mais. */
export const ATRASO_MAXIMO_INICIO_MS = 30 * 60 * 1000;

const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "rolemoto-bc47f";
const LOCATION = "us-central1";
const QUEUE = "lembretes-role";

const emEmulator = (): boolean => process.env.FUNCTIONS_EMULATOR === "true";

let clienteCache: CloudTasksClient | null = null;
const cliente = (): CloudTasksClient => {
  if (!clienteCache) {
    clienteCache = new CloudTasksClient();
  }
  return clienteCache;
};

const queuePath = (): string =>
  cliente().queuePath(PROJECT_ID, LOCATION, QUEUE);

const baseUrl = (): string => {
  const base =
    process.env.FUNCTIONS_BASE_URL ??
    `https://${LOCATION}-${PROJECT_ID}.cloudfunctions.net/api`;
  return base.replace(/\/$/, "");
};

export const urlTarefaAoVivo = (
  roleId: string,
  tipo: TipoTarefaAoVivo,
): string =>
  `${baseUrl()}/interno/roles/${encodeURIComponent(roleId)}/` +
  (tipo === "inicio" ? "ao-vivo" : "fim");

const nomeTask = (
  roleId: string,
  tipo: TipoTarefaAoVivo,
  instanteMs: number,
): string =>
  `${queuePath()}/tasks/role-ao-vivo-${tipo}-${roleId}-${Math.floor(instanteMs / 1000)}`;

/** Instantes (ms) das duas tarefas. `null` se a saída é inválida. */
export const instantesTarefas = (
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): {inicio: number; fim: number} | null => {
  const janela = janelaAoVivo(role, config);
  if (!janela) {
    return null;
  }
  // O fim agendado ignora `encerradoEm`: o encerrar já chama `aoEncerrarRole`.
  return {inicio: janela.inicio, fim: janela.fimBase};
};

const criarTask = async (
  roleId: string,
  tipo: TipoTarefaAoVivo,
  instanteMs: number,
): Promise<void> => {
  const ctx = {roleId, tipo, instante: new Date(instanteMs).toISOString()};
  if (instanteMs <= Date.now()) {
    log.info("RoleAoVivo", "Tarefa não agendada", {...ctx, motivo: "passou"});
    return;
  }
  if (instanteMs - Date.now() > LIMITE_AGENDA_MS) {
    log.info("RoleAoVivo", "Tarefa não agendada", {...ctx, motivo: "alem_30_dias"});
    return;
  }
  if (emEmulator()) {
    log.info("RoleAoVivo", "Tarefa ignorada no emulator", ctx);
    return;
  }

  const payload: PayloadTarefaAoVivo = {
    roleId,
    tipo,
    instante: ctx.instante,
  };
  try {
    await cliente().createTask({
      parent: queuePath(),
      task: {
        name: nomeTask(roleId, tipo, instanteMs),
        scheduleTime: {seconds: Math.floor(instanteMs / 1000)},
        httpRequest: {
          httpMethod: "POST",
          url: urlTarefaAoVivo(roleId, tipo),
          body: Buffer.from(JSON.stringify(payload)).toString("base64"),
          headers: {"Content-Type": "application/json"},
          // Mesma audience dos lembretes: `autenticarCloudTasks` valida contra ela.
          oidcToken: {
            serviceAccountEmail: `${PROJECT_ID}@appspot.gserviceaccount.com`,
            audience: lembretesEnviarUrl(),
          },
        },
      },
    });
    log.info("RoleAoVivo", "Tarefa agendada", ctx);
  } catch (error: unknown) {
    const code = (error as {code?: number}).code;
    // 6 = ALREADY_EXISTS — já agendada (idempotente)
    if (code === 6) {
      log.info("RoleAoVivo", "Tarefa já existia", ctx);
      return;
    }
    log.error("RoleAoVivo", "Erro ao agendar", {...ctx, ...erroDe(error)});
  }
};

const apagarTask = async (
  roleId: string,
  tipo: TipoTarefaAoVivo,
  instanteMs: number,
): Promise<void> => {
  const ctx = {roleId, tipo, instante: new Date(instanteMs).toISOString()};
  if (emEmulator()) {
    return;
  }
  try {
    await cliente().deleteTask({name: nomeTask(roleId, tipo, instanteMs)});
    log.info("RoleAoVivo", "Tarefa cancelada", ctx);
  } catch (error: unknown) {
    const code = (error as {code?: number}).code;
    // 5 = NOT_FOUND — já executada ou inexistente (ok)
    if (code === 5) {
      return;
    }
    log.error("RoleAoVivo", "Erro ao cancelar", {...ctx, ...erroDe(error)});
  }
};

/** Agenda o push de início e a tarefa de fim. Nunca lança. */
export const agendarTarefasAoVivo = async (
  roleId: string,
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): Promise<void> => {
  const instantes = instantesTarefas(role, config);
  if (!instantes) {
    return;
  }
  await Promise.all([
    criarTask(roleId, "inicio", instantes.inicio),
    criarTask(roleId, "fim", instantes.fim),
  ]);
};

/** Apaga as duas tarefas (rolê apagado/cancelado). Nunca lança. */
export const cancelarTarefasAoVivo = async (
  roleId: string,
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
  tipos: TipoTarefaAoVivo[] = ["inicio", "fim"],
): Promise<void> => {
  const instantes = instantesTarefas(role, config);
  if (!instantes) {
    return;
  }
  await Promise.all(tipos.map((tipo) => apagarTask(roleId, tipo, instantes[tipo])));
};

/** Só mexe na tarefa cujo instante mudou. Nunca lança. */
export const remarcarTarefasAoVivo = async (
  roleId: string,
  antes: RoleComJanela,
  depois: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): Promise<void> => {
  const velhos = instantesTarefas(antes, config);
  const novos = instantesTarefas(depois, config);
  if (!novos) {
    return;
  }
  const tipos: TipoTarefaAoVivo[] = ["inicio", "fim"];
  await Promise.all(tipos.map(async (tipo) => {
    if (velhos && velhos[tipo] === novos[tipo]) {
      return;
    }
    if (velhos) {
      await apagarTask(roleId, tipo, velhos[tipo]);
    }
    await criarTask(roleId, tipo, novos[tipo]);
  }));
};

type LeituraTarefa =
  | {ok: true; payload: PayloadTarefaAoVivo}
  | {ok: false; motivo: string};

export const lerPayloadTarefaAoVivo = (
  roleIdDaRota: string,
  tipo: TipoTarefaAoVivo,
  body: unknown,
): LeituraTarefa => {
  const bruto = body && typeof body === "object" ?
    body as Record<string, unknown> :
    {};
  const instante = typeof bruto.instante === "string" ? bruto.instante : "";
  if (
    bruto.roleId !== roleIdDaRota ||
    bruto.tipo !== tipo ||
    Number.isNaN(Date.parse(instante))
  ) {
    return {ok: false, motivo: "payload inválido"};
  }
  return {ok: true, payload: {roleId: roleIdDaRota, tipo, instante}};
};

/** true se o instante da tarefa ainda é o do rolê (não foi remarcado). */
export const tarefaAtual = (
  payload: PayloadTarefaAoVivo,
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): boolean => {
  const instantes = instantesTarefas(role, config);
  if (!instantes) {
    return false;
  }
  const esperado = instantes[payload.tipo];
  return Math.abs(Date.parse(payload.instante) - esperado) <= TOLERANCIA_INSTANTE_MS;
};
