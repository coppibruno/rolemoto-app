import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TelemetriaGpsAdapter } from "@/lib/telemetria/telemetria-gps.adapter";
import type { RoleTelemetriaCreate } from "@/types/role-telemetria";

const geocode = vi.fn();
const sync = vi.fn();

vi.mock("@/app/(app)/telemetria/services/geocode-telemetria.service", () => ({
  geocodePontosTelemetria: (...args: unknown[]) => geocode(...args),
}));
vi.mock("@/app/(app)/gravar-role/services/sync-resumo-pendente", () => ({
  tentarSyncResumoPendente: () => sync(),
}));

const { finalizarGravacaoDoRole } = await import("./finalizar-gravacao-role");

const ponto = { lat: -27.6, lng: -48.5 };
const dados = {
  titulo: "Rolê de domingo",
  distanciaKm: 132.4,
  tempoSegundos: 9600,
  pontoInicio: ponto,
  pontoFim: ponto,
  publica: true,
  roleId: "r1",
} as unknown as RoleTelemetriaCreate;

const criarAdapter = (roleId: string | null) => {
  const adapter = {
    getSession: vi.fn().mockResolvedValue(roleId === null ? null : { roleId, iniciadoEm: "x" }),
    stop: vi.fn().mockResolvedValue({ dados }),
    salvarResumoPendente: vi.fn().mockResolvedValue(undefined),
  };
  return adapter as unknown as TelemetriaGpsAdapter & typeof adapter;
};

describe("finalizarGravacaoDoRole", () => {
  beforeEach(() => {
    geocode.mockReset().mockResolvedValue({ pontoInicio: ponto, pontoFim: ponto });
    sync.mockReset();
  });

  it("não mexe quando não há gravação desse rolê", async () => {
    const outro = criarAdapter("r2");
    expect(await finalizarGravacaoDoRole(outro, "r1", "finalizou")).toBeNull();
    expect(outro.stop).not.toHaveBeenCalled();

    const sem = criarAdapter(null);
    expect(await finalizarGravacaoDoRole(sem, "r1", "finalizou")).toBeNull();
  });

  it("para, guarda privado e devolve a telemetria enviada", async () => {
    sync.mockResolvedValue({ tipo: "ok", criado: { id: "t9" } });
    const adapter = criarAdapter("r1");

    const r = await finalizarGravacaoDoRole(adapter, "r1", "encerrado");

    expect(adapter.stop).toHaveBeenCalledOnce();
    expect(adapter.salvarResumoPendente).toHaveBeenCalledWith({
      dados: expect.objectContaining({ publica: false, roleId: "r1" }),
    });
    expect(r).toEqual({
      roleId: "r1",
      titulo: "Rolê de domingo",
      distanciaKm: 132.4,
      tempoSegundos: 9600,
      motivo: "encerrado",
      tipo: "enviado",
      telemetriaId: "t9",
    });
  });

  it("sem internet fica pendente, e geocode falho não trava", async () => {
    geocode.mockRejectedValue(new Error("offline"));
    sync.mockResolvedValue({ tipo: "rede" });
    const adapter = criarAdapter("r1");

    const r = await finalizarGravacaoDoRole(adapter, "r1", "finalizou");

    expect(adapter.salvarResumoPendente).toHaveBeenCalledOnce();
    expect(r).toMatchObject({ tipo: "pendente", motivo: "finalizou" });
  });
});
