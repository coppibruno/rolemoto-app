import {beforeEach, describe, expect, it, vi} from "vitest";
import type {Role} from "../types/role";

const HORA = 60 * 60 * 1000;
const banco: Role[] = [];

vi.mock("../repositories", () => ({
  roleRepository: {
    listar: async (c: {dataInicioIso: string; dataFimIso?: string; ritmo?: string}) =>
      banco.filter((r) =>
        r.dataHoraSaida >= c.dataInicioIso &&
        (!c.dataFimIso || r.dataHoraSaida <= c.dataFimIso) &&
        (!c.ritmo || r.ritmo === c.ritmo)),
  },
}));
vi.mock("./config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({duracaoPadraoHoras: 12, inicioAntecipadoMaxMin: 60}),
}));

const {listarRolesDoFeed} = await import("./roles-feed");

const iso = (deslocamento: number) => new Date(Date.now() + deslocamento).toISOString();
const role = (id: string, saida: number, extra: Partial<Role> = {}) => {
  banco.push({
    id, criadorId: "ana", ritmo: "moderada", dataHoraSaida: iso(saida),
    iniciadoEm: null, encerradoEm: null, ...extra,
  } as Role);
};
const ids = async (inicio = 0) =>
  (await listarRolesDoFeed({dataInicioIso: iso(inicio)})).map((r) => r.id);

beforeEach(() => {
  banco.length = 0;
});

describe("listarRolesDoFeed", () => {
  it("rolê ao vivo de qualquer piloto continua na lista depois da saída", async () => {
    role("meu", -2 * HORA);
    role("deOutro", -HORA, {criadorId: "bia"});
    role("futuro", HORA);
    expect(await ids()).toEqual(["meu", "deOutro", "futuro"]);
  });

  it("some quando o líder finaliza ou depois de 12 h", async () => {
    role("finalizado", -HORA, {encerradoEm: iso(-HORA / 2)});
    role("quase", -11 * HORA);
    role("venceu", -13 * HORA);
    expect(await ids()).toEqual(["quase"]);
  });

  it("filtro que começa depois de agora (amanhã) não traz o ao vivo", async () => {
    role("vivo", -HORA);
    expect(await ids(24 * HORA)).toEqual([]);
  });
});
