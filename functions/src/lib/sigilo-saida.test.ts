import {describe, expect, it} from "vitest";
import {
  TEXTO_LOCAL_OCULTO,
  diaDaSaida,
  ocultarSaida,
  saidaReservada,
} from "./sigilo-saida";

const saida = {lat: -27.59, lng: -48.54, endereco: "Rua Secreta, 10", nome: "Posto"};
const parada = {lat: -27.7, lng: -48.6, endereco: "Parada", nome: "Café"};
const destino = {lat: -28.0, lng: -49.0, endereco: "Serra", nome: "Mirante"};

describe("saidaReservada", () => {
  const fechado = {acesso: "fechado" as const, criadorId: "lider"};

  it("esconde para quem não foi aceito no rolê fechado", () => {
    expect(saidaReservada(fechado, "outro", false)).toBe(true);
    expect(saidaReservada(fechado, null, false)).toBe(true);
  });

  it("libera para o líder e para o aceito", () => {
    expect(saidaReservada(fechado, "lider", false)).toBe(false);
    expect(saidaReservada(fechado, "outro", true)).toBe(false);
  });

  it("rolê aberto nunca esconde", () => {
    expect(saidaReservada({acesso: "aberto", criadorId: "lider"}, "outro", false)).toBe(false);
  });
});

describe("diaDaSaida", () => {
  it("mantém o dia em São Paulo e troca a hora por meio-dia", () => {
    // 08/12 20:00 em SP
    expect(diaDaSaida("2026-12-08T23:00:00.000Z")).toBe("2026-12-08T15:00:00.000Z");
    // 08/12 23:30 em SP já é dia 09 em UTC
    expect(diaDaSaida("2026-12-09T02:30:00.000Z")).toBe("2026-12-08T15:00:00.000Z");
  });
});

describe("ocultarSaida", () => {
  it("troca a saída pela 1ª parada, sem nome nem endereço", () => {
    const dto = ocultarSaida({
      dataHoraSaida: "2026-12-08T23:00:00.000Z",
      localSaida: saida,
      paradas: [parada],
      destinoFinal: destino,
    });
    expect(dto.saidaOculta).toBe(true);
    expect(dto.dataHoraSaida).toBe("2026-12-08T15:00:00.000Z");
    expect(dto.localSaida).toEqual({
      lat: parada.lat,
      lng: parada.lng,
      nome: "",
      endereco: TEXTO_LOCAL_OCULTO,
    });
    expect(JSON.stringify(dto)).not.toContain("Rua Secreta");
  });

  it("sem paradas usa o destino", () => {
    const dto = ocultarSaida({
      dataHoraSaida: "2026-12-08T23:00:00.000Z",
      localSaida: saida,
      paradas: [],
      destinoFinal: destino,
    });
    expect(dto.localSaida.lat).toBe(destino.lat);
  });
});
