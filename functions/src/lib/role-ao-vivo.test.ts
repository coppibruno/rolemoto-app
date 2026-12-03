import {describe, expect, it, vi} from "vitest";

vi.mock("./log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));
vi.mock("./lembretes", () => ({lembretesEnviarUrl: () => "http://x/lembretes/enviar"}));

const {instantesTarefas, lerPayloadTarefaAoVivo, tarefaAtual} = await import("./role-ao-vivo");

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const SAIDA = Date.parse("2026-12-05T10:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();
const role = (saida = SAIDA, iniciado: number | null = null) => ({
  dataHoraSaida: iso(saida),
  iniciadoEm: iniciado === null ? null : iso(iniciado),
  encerradoEm: null,
});

describe("tarefas do rolê ao vivo — AV5", () => {
  it("início = saída; fim = início + 12 h (ou início manual + 12 h)", () => {
    expect(instantesTarefas(role())).toEqual({inicio: SAIDA, fim: SAIDA + 12 * HORA});
    expect(instantesTarefas(role(SAIDA, SAIDA - 30 * MIN))).toEqual({
      inicio: SAIDA - 30 * MIN,
      fim: SAIDA - 30 * MIN + 12 * HORA,
    });
  });

  it("tarefa velha (saída remarcada) não vale", () => {
    const payload = {roleId: "r1", tipo: "inicio" as const, instante: iso(SAIDA)};
    expect(tarefaAtual(payload, role())).toBe(true);
    expect(tarefaAtual(payload, role(SAIDA + HORA))).toBe(false);
  });

  it("início manual deixa a tarefa de início da saída velha", () => {
    const payload = {roleId: "r1", tipo: "inicio" as const, instante: iso(SAIDA)};
    expect(tarefaAtual(payload, role(SAIDA, SAIDA - 20 * MIN))).toBe(false);
  });

  it("payload precisa bater com a rota", () => {
    const body = {roleId: "r1", tipo: "inicio", instante: iso(SAIDA)};
    expect(lerPayloadTarefaAoVivo("r1", "inicio", body).ok).toBe(true);
    expect(lerPayloadTarefaAoVivo("r2", "inicio", body).ok).toBe(false);
    expect(lerPayloadTarefaAoVivo("r1", "fim", body).ok).toBe(false);
    expect(lerPayloadTarefaAoVivo("r1", "inicio", {...body, instante: "x"}).ok).toBe(false);
  });
});
