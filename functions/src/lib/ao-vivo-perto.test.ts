import {describe, expect, it} from "vitest";
import {
  filtrarAoVivoPerto,
  janelaBuscaAoVivo,
  type CriteriosAoVivoPerto,
} from "./ao-vivo-perto";
import {CONFIG_ROLE_AO_VIVO_PADRAO} from "./status-role";
import type {Role} from "../types/role";

const HORA = 60 * 60 * 1000;
const AGORA = Date.parse("2026-12-12T12:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();

// Florianópolis; ~0,9 grau de latitude ≈ 100 km.
const FLORIPA = {lat: -27.59, lng: -48.55};
const ponto = (lat: number, lng: number) => ({lat, lng, endereco: "", nome: ""});

const role = (extra: Partial<Role> = {}): Role => ({
  id: "r1",
  titulo: "Serra",
  descricao: "",
  fotoCapaUrl: "",
  ritmo: "moderada",
  dataHoraSaida: iso(AGORA - 2 * HORA),
  localSaida: ponto(FLORIPA.lat, FLORIPA.lng),
  paradas: [],
  destinoFinal: ponto(-28.0, -49.0),
  acesso: "aberto",
  fixado: false,
  dataHoraFimPrevisto: null,
  iniciadoEm: null,
  localizacaoAoVivo: true,
  encerradoEm: null,
  criadorId: "lider",
  createdAt: iso(AGORA - 48 * HORA),
  updatedAt: iso(AGORA - 48 * HORA),
  ...extra,
});

const criterios = (
  extra: Partial<CriteriosAoVivoPerto> = {},
): CriteriosAoVivoPerto => ({
  uid: "eu",
  origem: FLORIPA,
  vinculos: new Set(),
  bloqueados: new Set(),
  visivel: () => true,
  agora: AGORA,
  config: CONFIG_ROLE_AO_VIVO_PADRAO,
  ...extra,
});

const ids = (lista: Array<{role: Role}>) => lista.map((i) => i.role.id);

describe("filtrarAoVivoPerto", () => {
  it("rolê aberto, ao vivo e perto entra com a distância", () => {
    const [item] = filtrarAoVivoPerto([role()], criterios());
    expect(item.role.id).toBe("r1");
    expect(item.distanciaKm).toBeCloseTo(0, 5);
  });

  it("rolê fechado não entra: o ponto de encontro é sigilo", () => {
    expect(filtrarAoVivoPerto([role({acesso: "fechado"})], criterios())).toEqual([]);
  });

  it("agendado e encerrado não entram", () => {
    const agendado = role({id: "a", dataHoraSaida: iso(AGORA + 3 * HORA)});
    const encerrado = role({id: "e", encerradoEm: iso(AGORA - HORA)});
    expect(filtrarAoVivoPerto([agendado, encerrado], criterios())).toEqual([]);
  });

  it("iniciado antes da saída já conta como ao vivo", () => {
    const cedo = role({
      dataHoraSaida: iso(AGORA + 30 * 60 * 1000),
      iniciadoEm: iso(AGORA - 10 * 60 * 1000),
    });
    expect(ids(filtrarAoVivoPerto([cedo], criterios()))).toEqual(["r1"]);
  });

  it("fica de fora o próprio rolê, o com vínculo e o de quem está bloqueado", () => {
    expect(filtrarAoVivoPerto([role({criadorId: "eu"})], criterios())).toEqual([]);
    expect(
      filtrarAoVivoPerto([role()], criterios({vinculos: new Set(["r1"])})),
    ).toEqual([]);
    expect(
      filtrarAoVivoPerto([role()], criterios({bloqueados: new Set(["lider"])})),
    ).toEqual([]);
  });

  it("rolê só do clube some para quem é de fora", () => {
    expect(filtrarAoVivoPerto([role()], criterios({visivel: () => false}))).toEqual([]);
  });

  it("mede até o ponto mais perto da rota, não só a saída", () => {
    const longe = role({
      localSaida: ponto(-25.43, -49.27), // Curitiba
      paradas: [ponto(-26.3, -48.85)], // Joinville, ~150 km
      destinoFinal: ponto(-27.1, -48.6), // ~55 km
    });
    const [item] = filtrarAoVivoPerto([longe], criterios());
    expect(item.distanciaKm).toBeGreaterThan(50);
    expect(item.distanciaKm).toBeLessThan(60);
  });

  it("acima de 100 km de todos os pontos não entra", () => {
    const portoAlegre = role({
      localSaida: ponto(-30.03, -51.23),
      destinoFinal: ponto(-29.17, -51.18),
    });
    expect(filtrarAoVivoPerto([portoAlegre], criterios())).toEqual([]);
  });

  it("ordena do mais perto e corta em três", () => {
    const lista = [0.5, 0.1, 0.3, 0.2].map((dLat, i) =>
      role({
        id: `r${i}`,
        localSaida: ponto(FLORIPA.lat + dLat, FLORIPA.lng),
        destinoFinal: ponto(FLORIPA.lat + dLat, FLORIPA.lng),
      }));
    expect(ids(filtrarAoVivoPerto(lista, criterios()))).toEqual(["r1", "r3", "r2"]);
  });
});

describe("janelaBuscaAoVivo", () => {
  it("cobre o início antecipado e o fim empurrado por início atrasado", () => {
    const janela = janelaBuscaAoVivo(AGORA, CONFIG_ROLE_AO_VIVO_PADRAO);
    expect(janela.dataFimIso).toBe(iso(AGORA + HORA));
    expect(janela.dataInicioIso).toBe(iso(AGORA - 24 * HORA));
  });
});
