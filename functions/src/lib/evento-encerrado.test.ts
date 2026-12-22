import {describe, expect, it} from "vitest";
import {eventoEncerrado, fimDoEventoMs} from "./evento-encerrado";

describe("evento encerrado (SPEC 092 AM2)", () => {
  // 2026-12-20 14:00 em São Paulo (UTC-3)
  const abertura = "2026-12-20T17:00:00.000Z";

  it("sem encerramento vale até 23:59 do dia da abertura", () => {
    const ev = {dataHoraAbertura: abertura, dataHoraEncerramento: null};
    expect(fimDoEventoMs(ev)).toBe(Date.parse("2026-12-21T02:59:59.999Z"));
    expect(eventoEncerrado(ev, new Date("2026-12-20T20:00:00.000Z"))).toBe(false);
    expect(eventoEncerrado(ev, new Date("2026-12-21T03:00:00.000Z"))).toBe(true);
  });

  it("com encerramento vale o encerramento", () => {
    const ev = {dataHoraAbertura: abertura, dataHoraEncerramento: "2026-12-20T19:00:00.000Z"};
    expect(eventoEncerrado(ev, new Date("2026-12-20T18:59:00.000Z"))).toBe(false);
    expect(eventoEncerrado(ev, new Date("2026-12-20T19:01:00.000Z"))).toBe(true);
  });
});
