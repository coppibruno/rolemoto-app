import {beforeEach, describe, expect, it, vi} from "vitest";

const banco = vi.hoisted(() => ({
  role: null as Record<string, unknown> | null,
  confirmados: [] as Record<string, unknown>[],
  noMapa: [] as string[],
  comboioAtivo: true,
}));
const push = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));
const createTask = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));

vi.mock("@google-cloud/tasks", () => ({
  CloudTasksClient: class {
    queuePath = () => "fila";
    createTask = createTask;
  },
}));
vi.mock("./log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));
vi.mock("./notificacoes", () => ({notificarLocalizacaoPendente: push}));
vi.mock("./lembretes", () => ({lembretesEnviarUrl: () => "audiencia"}));
vi.mock("./comboio-servico", () => ({
  carregarConfigComboio: async () => ({ativo: banco.comboioAtivo}),
}));
vi.mock("./config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({duracaoPadraoHoras: 12, inicioAntecipadoMaxMin: 60}),
}));
vi.mock("../repositories", () => ({
  roleRepository: {buscarPorId: async () => banco.role},
  usuarioRoleRepository: {listarConfirmadosDoRole: async () => banco.confirmados},
  presencaComboioRepository: {
    listarPorRole: async () => banco.noMapa.map((usuarioId) => ({usuarioId})),
  },
}));

const {agendarCobrancaLocalizacao, cobrarLocalizacaoPendente} =
  await import("./cobranca-localizacao");

const INICIO = "2026-12-23T16:11:15.000Z";
const PREVISTO = "2026-12-23T16:12:15.000Z";
const AGORA = Date.parse(PREVISTO);
const piloto = (usuarioId: string, extra = {}) =>
  ({usuarioId, notificar: true, compartilharLocalizacao: true, ...extra});
const avisados = () => push.mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.clearAllMocks();
  banco.comboioAtivo = true;
  banco.noMapa = ["lider"];
  banco.confirmados = [piloto("ana")];
  banco.role = {
    id: "r1", criadorId: "lider", titulo: "Tabacaria", localizacaoAoVivo: true,
    dataHoraSaida: "2026-12-23T16:30:00.000Z", iniciadoEm: INICIO, encerradoEm: null,
  };
});

describe("cobrança de localização", () => {
  it("avisa quem confirmou e não apareceu no mapa", async () => {
    expect(await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA)).toEqual({avisados: 1});
    expect(push).toHaveBeenCalledWith("ana", "r1", "Tabacaria");
  });

  it("não avisa quem está no mapa, não confirmou, silenciou ou é o líder", async () => {
    banco.noMapa = ["bia"];
    banco.confirmados = [
      piloto("bia"),
      piloto("caio", {compartilharLocalizacao: false}),
      piloto("davi", {notificar: false}),
      piloto("lider"),
      piloto("ana"),
    ];
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA);
    expect(avisados()).toEqual(["ana"]);
  });

  it("não avisa com rolê encerrado, sem localização, apagado ou comboio desligado", async () => {
    const role = banco.role;
    banco.role = {...role, encerradoEm: "2026-12-23T16:12:00.000Z"};
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA);
    banco.role = {...role, localizacaoAoVivo: false};
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA);
    banco.role = null;
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA);
    banco.role = role;
    banco.comboioAtivo = false;
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA);
    expect(push).not.toHaveBeenCalled();
  });

  it("ignora tarefa atrasada ou sem instante", async () => {
    await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA + 16 * 60_000);
    await cobrarLocalizacaoPendente("r1", undefined, AGORA);
    expect(push).not.toHaveBeenCalled();
  });

  it("um envio que falha não impede os outros", async () => {
    banco.confirmados = [piloto("ana"), piloto("bia")];
    push.mockRejectedValueOnce(new Error("fcm"));
    expect(await cobrarLocalizacaoPendente("r1", PREVISTO, AGORA)).toEqual({avisados: 2});
    expect(avisados()).toEqual(["ana", "bia"]);
  });

  it("agenda para 1 min depois e não lança se a fila falhar", async () => {
    await agendarCobrancaLocalizacao("r1", Date.parse(INICIO));
    const {task} = createTask.mock.calls[0][0] as {
      task: {scheduleTime: {seconds: number}; httpRequest: {url: string; body: string}};
    };
    expect(task.scheduleTime.seconds).toBe(AGORA / 1000);
    expect(task.httpRequest.url).toMatch(/\/interno\/roles\/r1\/cobrar-localizacao$/);
    expect(JSON.parse(Buffer.from(task.httpRequest.body, "base64").toString()).instante)
      .toBe(PREVISTO);
    createTask.mockRejectedValueOnce(new Error("fila"));
    await expect(agendarCobrancaLocalizacao("r1")).resolves.toBeUndefined();
  });
});
