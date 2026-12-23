import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoleDetalhe } from "@/types/role";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ api }));

import { ouvirEntradaNoRole } from "@/lib/eventos-participacao";
import { entraAoAbrir } from "./entrada-automatica";
import { participacaoService } from "./services/participacao.service";

const detalhe = (extra: object = {}): RoleDetalhe =>
  ({ id: "r1", criadorId: "lider", minhaParticipacao: null, ...extra }) as RoleDetalhe;
const piloto = { uid: "ana", admin: false };

describe("entraAoAbrir", () => {
  it("piloto sem vínculo entra", () => {
    expect(entraAoAbrir(detalhe(), piloto)).toBe(true);
  });

  it("líder, admin, quem já tem vínculo e quem é de fora do clube não", () => {
    expect(entraAoAbrir(detalhe(), { uid: "lider", admin: false })).toBe(false);
    expect(entraAoAbrir(detalhe(), { uid: "ana", admin: true })).toBe(false);
    expect(entraAoAbrir(detalhe({ minhaParticipacao: { id: "x" } }), piloto)).toBe(false);
    expect(entraAoAbrir(detalhe({ exclusivoMotoclube: { sigla: "MC" } }), piloto)).toBe(false);
  });
});

describe("participacaoService.solicitar", () => {
  beforeEach(() => {
    api.mockReset();
    vi.stubGlobal("window", new EventTarget());
  });

  it("chamadas simultâneas viram um pedido só e avisam a Agenda uma vez", async () => {
    api.mockResolvedValue({ id: "p1" });
    const avisado = vi.fn();
    ouvirEntradaNoRole(avisado);
    await Promise.all([participacaoService.solicitar("r1"), participacaoService.solicitar("r1")]);
    expect(api).toHaveBeenCalledTimes(1);
    expect(avisado).toHaveBeenCalledTimes(1);
  });

  it("falha não avisa e deixa tentar de novo", async () => {
    api.mockRejectedValueOnce(new Error("rede")).mockResolvedValueOnce({ id: "p1" });
    const avisado = vi.fn();
    ouvirEntradaNoRole(avisado);
    await expect(participacaoService.solicitar("r1")).rejects.toThrow("rede");
    expect(avisado).not.toHaveBeenCalled();
    await participacaoService.solicitar("r1");
    expect(avisado).toHaveBeenCalledTimes(1);
  });
});

describe("participacaoService.entrarNoToque", () => {
  beforeEach(() => {
    api.mockReset();
    vi.stubGlobal("window", new EventTarget());
  });
  afterEach(() => vi.useRealTimers());

  it("envia no toque e a tela seguinte recebe o mesmo pedido", async () => {
    api.mockResolvedValue({ id: "p2" });
    participacaoService.entrarNoToque("r2");
    expect(api).toHaveBeenCalledWith("/roles/r2/participacao", { method: "POST" });
    await expect(participacaoService.pedidoDoToque("r2")).resolves.toEqual({ id: "p2" });
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("esquece ao cancelar e depois da validade", async () => {
    vi.useFakeTimers();
    api.mockResolvedValue({ id: "p3" });
    participacaoService.entrarNoToque("r3");
    await participacaoService.cancelar("r3");
    expect(participacaoService.pedidoDoToque("r3")).toBeNull();
    participacaoService.entrarNoToque("r3");
    vi.advanceTimersByTime(11_000);
    expect(participacaoService.pedidoDoToque("r3")).toBeNull();
  });
});
