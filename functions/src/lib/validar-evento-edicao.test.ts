import {describe, expect, it} from "vitest";
import {validarEdicaoEvento} from "./validar-evento";

const hora = (deltaMs: number) => new Date(Date.now() + deltaMs).toISOString();
const H = 3600 * 1000;

const corpo = (extra: Record<string, unknown> = {}) => ({
  titulo: "Moto Point Floripa",
  tipo: "moto_point",
  local: {lat: -27.59, lng: -48.55, endereco: "Av. Beira-Mar, Florianópolis", nome: "Beira-Mar"},
  acesso: "gratis",
  linkIngresso: null,
  atracoes: [],
  fotoCapaUrl: "https://exemplo.com/foto.jpg",
  informacoes: "",
  participacao: "aberto",
  dataHoraAbertura: hora(48 * H),
  dataHoraEncerramento: hora(52 * H),
  ...extra,
});

describe("validarEdicaoEvento", () => {
  it("aceita mudar a abertura para o futuro", () => {
    const r = validarEdicaoEvento(corpo(), {dataHoraAbertura: hora(24 * H), motoclubeId: null});
    expect(r.ok).toBe(true);
  });

  it("rejeita nova abertura no passado", () => {
    const r = validarEdicaoEvento(
      corpo({dataHoraAbertura: hora(-2 * H), dataHoraEncerramento: hora(H)}),
      {dataHoraAbertura: hora(24 * H), motoclubeId: null},
    );
    expect(r).toEqual({ok: false, erro: "a abertura precisa ser no futuro"});
  });

  it("aceita abertura inalterada mesmo já iniciada (evento em andamento)", () => {
    const abertura = hora(-2 * H);
    const r = validarEdicaoEvento(
      corpo({dataHoraAbertura: abertura, dataHoraEncerramento: hora(3 * H)}),
      {dataHoraAbertura: abertura, motoclubeId: null},
    );
    expect(r.ok).toBe(true);
  });

  it("mantém o clube do evento, ignorando o do corpo", () => {
    const r = validarEdicaoEvento(corpo({motoclubeId: "outro"}), {
      dataHoraAbertura: hora(24 * H),
      motoclubeId: null,
    });
    expect(r.ok && r.dados.motoclubeId).toBe(null);
  });
});
