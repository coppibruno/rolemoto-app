import {beforeEach, describe, expect, it, vi} from "vitest";

type Doc = Record<string, unknown>;
const banco = vi.hoisted(() => ({
  telemetria: [] as Array<{id: string; dados: Doc}>,
  desbravado: new Map<string, Doc>(),
  falharNoSet: false,
}));

vi.mock("./firebase-admin", () => {
  const snapDe = (dados: Doc | undefined) => ({
    exists: dados !== undefined,
    data: () => dados,
    get: (k: string) => dados?.[k],
  });
  return {
    firestore: {
      collection: (nome: string) => {
        if (nome === "rolestelemetria") {
          const consulta = {
            where: () => consulta,
            select: () => consulta,
            get: async () => ({
              docs: banco.telemetria.map((t) => ({id: t.id, get: (k: string) => t.dados[k]})),
            }),
          };
          return consulta;
        }
        return {
          doc: (uid: string) => ({
            get: async () => snapDe(banco.desbravado.get(uid)),
            set: async (d: Doc) => {
              if (banco.falharNoSet) throw new Error("falha forçada");
              banco.desbravado.set(uid, d);
            },
          }),
        };
      },
    },
  };
});

import {
  atualizarDesbravadoSilencioso,
  bandeirasPublicas,
} from "./desbravado-servico";
import {codificarPolyline} from "./tracado";

const FLORIANOPOLIS = {lat: -27.5954, lng: -48.548};
const TIJUCAS = {lat: -27.24, lng: -48.63};
const CURITIBA = {lat: -25.4284, lng: -49.2733};
const MONTEVIDEU = [{lat: -34.9011, lng: -56.1645}, {lat: -34.85, lng: -56.05}];

const timestamp = (iso: string) => ({toDate: () => new Date(iso)});

const role = (id: string, pontos: Array<{lat: number; lng: number}>, iniciadoEm: string) => ({
  id,
  // No Firestore o campo é Timestamp, não texto.
  dados: {tracado: codificarPolyline(pontos), distanciaKm: 10, iniciadoEm: timestamp(iniciadoEm)},
});

beforeEach(() => {
  banco.telemetria = [];
  banco.desbravado.clear();
  banco.falharNoSet = false;
});

describe("BD2 — atualizarDesbravadoSilencioso", () => {
  it("primeiro rolê numa UF traz o estado e o país", async () => {
    banco.telemetria = [role("r1", [TIJUCAS, FLORIANOPOLIS, {lat: -27.45, lng: -48.62}], "2026-03-10T10:00:00.000Z")];
    const novas = await atualizarDesbravadoSilencioso("u1");
    expect(novas.map((n) => n.codigo)).toEqual(["BR-SC", "BR"]);
    expect(banco.desbravado.get("u1")?.estados).toHaveLength(1);
  });

  it("segundo rolê no mesmo estado não traz nada", async () => {
    banco.telemetria = [role("r1", [TIJUCAS, {lat: -27.0, lng: -48.65}], "2026-03-10T10:00:00.000Z")];
    await atualizarDesbravadoSilencioso("u1");
    banco.telemetria.push(role("r2", [TIJUCAS, {lat: -27.1, lng: -48.65}], "2026-04-10T10:00:00.000Z"));
    expect(await atualizarDesbravadoSilencioso("u1")).toEqual([]);
  });

  it("estado novo num país conhecido traz só o estado", async () => {
    banco.telemetria = [role("r1", [TIJUCAS, {lat: -27.0, lng: -48.65}], "2026-03-10T10:00:00.000Z")];
    await atualizarDesbravadoSilencioso("u1");
    banco.telemetria.push(role("r2", [{lat: -25.5, lng: -49.2}, CURITIBA], "2026-04-10T10:00:00.000Z"));
    const novas = await atualizarDesbravadoSilencioso("u1");
    expect(novas.map((n) => n.codigo)).toEqual(["BR-PR"]);
  });

  it("apagar o único rolê de um estado tira a bandeira", async () => {
    banco.telemetria = [
      role("r1", [TIJUCAS, {lat: -27.0, lng: -48.65}], "2026-03-10T10:00:00.000Z"),
      role("r2", MONTEVIDEU, "2026-04-10T10:00:00.000Z"),
    ];
    await atualizarDesbravadoSilencioso("u1");
    expect((banco.desbravado.get("u1")?.paises as Array<{codigo: string}>).map((p) => p.codigo).sort()).toEqual(["BR", "UY"]);
    banco.telemetria = banco.telemetria.filter((t) => t.id !== "r2");
    await atualizarDesbravadoSilencioso("u1");
    expect((banco.desbravado.get("u1")?.paises as Array<{codigo: string}>).map((p) => p.codigo)).toEqual(["BR"]);
  });

  it("rolê pausado usa os segmentos e não liga o intervalo", async () => {
    const seg = (pontos: Array<{lat: number; lng: number}>) => ({tracado: codificarPolyline(pontos), velocidades: ""});
    banco.telemetria = [{
      id: "r1",
      dados: {
        tracado: codificarPolyline([TIJUCAS, CURITIBA]),
        distanciaKm: 5,
        iniciadoEm: timestamp("2026-03-10T10:00:00.000Z"),
        tracados: [seg([TIJUCAS, {lat: -27.2, lng: -48.64}]), seg([{lat: -25.5, lng: -49.2}, {lat: -25.45, lng: -49.25}])],
      },
    }];
    await atualizarDesbravadoSilencioso("u1");
    const estados = banco.desbravado.get("u1")?.estados as Array<{codigo: string; km: number}>;
    const total = estados.reduce((a, b) => a + b.km, 0);
    expect(total).toBeLessThan(30);
  });

  it("falha no recálculo devolve lista vazia e não lança", async () => {
    banco.telemetria = [role("r1", [TIJUCAS, {lat: -27.0, lng: -48.65}], "2026-03-10T10:00:00.000Z")];
    banco.falharNoSet = true;
    await expect(atualizarDesbravadoSilencioso("u1")).resolves.toEqual([]);
  });
});

describe("BD3 — bandeirasPublicas", () => {
  it("sem doc devolve listas vazias", async () => {
    expect(await bandeirasPublicas("ninguem")).toEqual({estados: [], paises: []});
  });

  it("doc antigo sem os campos devolve listas vazias", async () => {
    banco.desbravado.set("u1", {municipios: ["4205407"], kmTotal: 3});
    expect(await bandeirasPublicas("u1")).toEqual({estados: [], paises: []});
  });

  it("devolve nomes em pt-BR, sem km, na ordem gravada", async () => {
    banco.telemetria = [
      role("r1", [TIJUCAS, {lat: -27.0, lng: -48.65}], "2026-03-10T10:00:00.000Z"),
      role("r2", MONTEVIDEU, "2026-05-10T10:00:00.000Z"),
    ];
    await atualizarDesbravadoSilencioso("u1");
    const r = await bandeirasPublicas("u1");
    expect(r.estados.map((e) => [e.codigo, e.nome, e.pais])).toEqual([
      ["BR-SC", "Santa Catarina", "BR"],
      ["UY-MO", "Montevidéu", "UY"],
    ]);
    expect(r.paises.map((p) => [p.codigo, p.nome])).toEqual([["BR", "Brasil"], ["UY", "Uruguai"]]);
    expect(r.estados[0].primeiraVezEm).toBe("2026-03-10T10:00:00.000Z");
    expect(JSON.stringify(r)).not.toContain("km");
  });
});
