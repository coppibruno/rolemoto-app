import {describe, expect, it} from "vitest";
import {montarEventosOrganizados, organizaEvento} from "./eventos-organizados";

const AGORA = new Date("2026-12-18T15:00:00.000Z");
const ev = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  titulo: id,
  tipo: "moto_point" as const,
  fotoCapaUrl: "",
  local: {nome: "Praça", endereco: "", lat: 0, lng: 0},
  dataHoraAbertura: "2026-12-20T17:00:00.000Z",
  dataHoraEncerramento: "2026-12-20T21:00:00.000Z",
  cancelada: false,
  serieId: null,
  criadorId: "org",
  motoclubeId: null,
  organizadorId: null,
  ...extra,
});

describe("eventos organizados (SPEC 091 AP12)", () => {
  it("quem organiza: dono, líder do clube ou criador sem clube", () => {
    expect(organizaEvento(ev("a"), "org", null)).toBe(true);
    expect(organizaEvento(ev("a"), "outro", null)).toBe(false);
    expect(organizaEvento(ev("a", {organizadorId: "dono"}), "dono", null)).toBe(true);
    expect(organizaEvento(ev("a", {motoclubeId: "c1"}), "org", null)).toBe(false);
    expect(organizaEvento(ev("a", {motoclubeId: "c1"}), "lider", "c1")).toBe(true);
  });

  it("separa próximos e passados; cancelado continua na lista", () => {
    const r = montarEventosOrganizados({
      uid: "org",
      clubeLideradoId: null,
      agora: AGORA,
      eventos: [
        ev("futuro"),
        ev("cancelado", {cancelada: true, dataHoraAbertura: "2026-12-22T17:00:00.000Z"}),
        ev("velho", {
          dataHoraAbertura: "2026-12-01T17:00:00.000Z",
          dataHoraEncerramento: "2026-12-01T21:00:00.000Z",
        }),
        ev("alheio", {criadorId: "outro"}),
      ],
      inscritos: new Map([["futuro", 4]]),
    });
    expect(r.proximos.map((e) => e.id)).toEqual(["futuro", "cancelado"]);
    expect(r.proximos[0].inscritos).toBe(4);
    expect(r.proximos[1].cancelada).toBe(true);
    expect(r.passados.map((e) => e.id)).toEqual(["velho"]);
  });

  it("série aparece em uma linha só, com a próxima data", () => {
    const sem = (id: string, abertura: string) => ev(id, {
      serieId: "s1", dataHoraAbertura: abertura, dataHoraEncerramento: null,
    });
    const r = montarEventosOrganizados({
      uid: "org",
      clubeLideradoId: null,
      agora: AGORA,
      eventos: [
        sem("s-0", "2026-12-10T17:00:00.000Z"),
        sem("s-1", "2026-12-24T17:00:00.000Z"),
        sem("s-2", "2026-12-31T17:00:00.000Z"),
      ],
      inscritos: new Map(),
    });
    expect(r.semanais.map((e) => e.id)).toEqual(["s-1"]);
    expect(r.proximos).toEqual([]);
    expect(r.passados).toEqual([]);
  });
});
