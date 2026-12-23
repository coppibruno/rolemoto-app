import {describe, expect, it} from "vitest";
import type {Role} from "../types/role";
import type {UsuarioRole} from "../types/usuario-role";
import {CONFIG_ROLE_AO_VIVO_PADRAO} from "./status-role";
import {classificarMeusRoles, montarContagens, unirComCriados} from "./meus-roles";

const SAIDA = "2026-12-23T15:15:00.000Z";
const aos = (min: number): number => Date.parse(SAIDA) + min * 60_000;

const role = (extra: Partial<Role> = {}): Role =>
  ({
    id: "r1", criadorId: "lider", dataHoraSaida: SAIDA,
    iniciadoEm: null, encerradoEm: null, ...extra,
  }) as Role;

const aceito = {
  roleId: "r1", usuarioId: "ana", aceito: true,
  aceitoEm: SAIDA, recusadoEm: null, createdAt: SAIDA,
} as UsuarioRole;

const status = (r: Role, agora: number) => {
  const config = CONFIG_ROLE_AO_VIVO_PADRAO;
  const piloto = [
    ...classificarMeusRoles("ana", [aceito], new Map([[r.id, r]]), config, agora).values(),
  ];
  const lider = unirComCriados(new Map(), [r], config, agora);
  return {
    piloto: piloto[0].status,
    lider: lider[0].status,
    contagens: montarContagens(piloto),
  };
};

describe("status do rolê na Agenda", () => {
  it("antes da saída e ao vivo conta como confirmado", () => {
    for (const min of [-10, 0, 10, 11 * 60]) {
      const s = status(role(), aos(min));
      expect(s.piloto).toBe("confirmado");
      expect(s.lider).toBe("lider");
      expect(s.contagens).toMatchObject({confirmados: 1, concluidos: 0});
    }
  });

  it("encerrado pelo líder ou pelo tempo vira concluído", () => {
    const encerrado = role({encerradoEm: new Date(aos(30)).toISOString()});
    for (const s of [status(encerrado, aos(31)), status(role(), aos(12 * 60 + 1))]) {
      expect(s.piloto).toBe("concluido");
      expect(s.lider).toBe("concluido");
      expect(s.contagens).toMatchObject({confirmados: 0, concluidos: 1});
    }
  });
});
