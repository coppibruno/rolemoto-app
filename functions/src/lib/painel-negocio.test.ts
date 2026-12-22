import {describe, expect, it} from "vitest";
import {montarPainelNegocio} from "./painel-negocio";

const agora = new Date("2026-12-18T15:00:00.000Z"); // sexta
const entrada = {
  agora,
  cupons: [
    {ofertaId: "o1", createdAt: "2026-12-18T13:00:00.000Z"},
    {ofertaId: "o1", createdAt: "2026-12-15T13:00:00.000Z"},
    {ofertaId: "o2", createdAt: "2026-12-10T13:00:00.000Z"},
    {ofertaId: "o2", createdAt: "2026-11-20T13:00:00.000Z"},
  ],
  usos: [{ofertaId: "o1", createdAt: "2026-12-18T13:05:00.000Z"}],
  checkins: ["2026-12-18T12:00:00.000Z", "2026-12-01T12:00:00.000Z"],
  avaliacoes: [{createdAt: "2026-12-17T12:00:00.000Z"}],
  nota: 4.5,
  totalAvaliacoes: 10,
  ofertas: [{id: "o1", titulo: "Café"}, {id: "o2", titulo: "Pão"}],
  visitas: [
    {ymd: "2026-12-08", contagens: {visita: 7}},
    {ymd: "2026-12-18", contagens: {visita: 3}},
  ],
  favoritos: 5,
  completo: false,
};

describe("painel do negócio (SPEC 092 AM15)", () => {
  it("básico: hoje, 7 e 30 dias", () => {
    const p = montarPainelNegocio(entrada);
    expect(p.basico.hoje).toEqual({cuponsAbertos: 1, cuponsUsados: 1, checkins: 1, avaliacoes: 0});
    expect(p.basico.seteDias).toEqual({cuponsAbertos: 2, cuponsUsados: 1, checkins: 1, avaliacoes: 1});
    expect(p.basico.trintaDias.cuponsAbertos).toBe(4);
    expect(p.basico.nota).toBe(4.5);
  });

  it("sem plano a API não manda os blocos travados", () => {
    const p = montarPainelNegocio(entrada);
    expect(p.premium).toBeNull();
    expect(p.bloqueado).toHaveLength(4);
    expect(JSON.stringify(p)).not.toContain("visitasPorDia");
  });

  it("com plano traz visitas, ofertas e histórico", () => {
    const p = montarPainelNegocio({...entrada, completo: true});
    expect(p.bloqueado).toEqual([]);
    expect(p.premium?.favoritos).toBe(5);
    expect(p.premium?.ofertas[0]).toEqual({ofertaId: "o1", titulo: "Café", cuponsAbertos: 2, cuponsUsados: 1});
    expect(p.premium?.historico).toHaveLength(12);
    expect(p.premium?.historico[0].cuponsAbertos).toBe(2); // semana de 14/12
    expect(p.premium?.resumoSemanal.cuponsAbertos).toBe(1); // semana de 07/12
    expect(p.premium?.resumoSemanal.visitas).toBe(7);
  });
});
