import {describe, expect, it} from "vitest";
import {codigoVisivel, cupomValendo, validarCupomEvento} from "./cupom-evento";

const evento = {serieId: null, localId: "l1"};
const oferta = {localId: "l1", ativa: true};
const admin = {admin: true, donoDoLocal: false};

describe("validarCupomEvento", () => {
  it("válido para admin e para o dono", () => {
    expect(validarCupomEvento({ofertaId: "o"}, evento, oferta, admin)).toBeNull();
    expect(validarCupomEvento({ofertaId: "o"}, evento, oferta,
      {admin: false, donoDoLocal: true})).toBeNull();
  });
  it("quem só criou o evento recebe 403", () => {
    expect(validarCupomEvento({ofertaId: "o"}, evento, oferta,
      {admin: false, donoDoLocal: false})?.status).toBe(403);
  });
  it("oferta de outro local, inativa ou ausente → 400", () => {
    for (const o of [{localId: "l2", ativa: true}, {localId: "l1", ativa: false}, null]) {
      expect(validarCupomEvento({ofertaId: "o"}, evento, o, admin)?.status).toBe(400);
    }
  });
  it("série ou sem local → 400", () => {
    expect(validarCupomEvento({ofertaId: "o"}, {...evento, serieId: "s"}, oferta,
      admin)?.status).toBe(400);
    expect(validarCupomEvento({ofertaId: "o"}, {...evento, localId: null}, oferta,
      admin)?.status).toBe(400);
  });
});

describe("codigoVisivel / cupomValendo", () => {
  // Abertura 21/12 22:00 SP (= 22/12 01:00Z), fim 22/12 05:00Z
  const ev = {dataHoraAbertura: "2026-12-22T01:00:00Z", dataHoraEncerramento: "2026-12-22T05:00:00Z"};
  it("código vira à meia-noite de São Paulo do dia da abertura", () => {
    expect(codigoVisivel(ev, new Date("2026-12-21T02:59:59Z"))).toBe(false);
    expect(codigoVisivel(ev, new Date("2026-12-21T03:00:00Z"))).toBe(true);
    expect(codigoVisivel(ev, new Date("2026-12-22T05:00:01Z"))).toBe(false);
  });
  it("cupom vale da abertura ao fim", () => {
    expect(cupomValendo(ev, new Date("2026-12-22T00:59:00Z"))).toBe(false);
    expect(cupomValendo(ev, new Date("2026-12-22T03:00:00Z"))).toBe(true);
    expect(cupomValendo(ev, new Date("2026-12-22T05:01:00Z"))).toBe(false);
  });
});
