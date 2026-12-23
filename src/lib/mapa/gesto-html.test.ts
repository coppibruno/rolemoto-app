import { describe, expect, it } from "vitest";
import { manterGestoNoHtml } from "./gesto-html";

const montar = () => {
  const documento = new EventTarget();
  const mapa = Object.assign(new EventTarget(), { style: { pointerEvents: "" } });
  const parar = manterGestoNoHtml(mapa, documento);
  const emitir = (tipo: string, alvo: EventTarget, dedos: number) => {
    const evento = new Event(tipo);
    Object.defineProperty(evento, "target", { value: alvo });
    Object.defineProperty(evento, "touches", { value: { length: dedos } });
    documento.dispatchEvent(evento);
  };
  return { mapa, parar, emitir };
};

describe("manterGestoNoHtml", () => {
  it("tira o mapa do caminho enquanto dura o gesto que começou no HTML", () => {
    const { mapa, emitir } = montar();
    const chip = new EventTarget();
    emitir("touchstart", chip, 1);
    expect(mapa.style.pointerEvents).toBe("none");
    emitir("touchend", chip, 0);
    expect(mapa.style.pointerEvents).toBe("");
  });

  it("só devolve o mapa quando o último dedo sai", () => {
    const { mapa, emitir } = montar();
    const chip = new EventTarget();
    emitir("touchstart", chip, 2);
    emitir("touchend", chip, 1);
    expect(mapa.style.pointerEvents).toBe("none");
    emitir("touchcancel", chip, 0);
    expect(mapa.style.pointerEvents).toBe("");
  });

  it("não mexe em toque que começa no próprio mapa", () => {
    const { mapa, emitir } = montar();
    emitir("touchstart", mapa, 1);
    expect(mapa.style.pointerEvents).toBe("");
  });

  it("ao parar, solta o mapa e deixa de escutar", () => {
    const { mapa, parar, emitir } = montar();
    const chip = new EventTarget();
    emitir("touchstart", chip, 1);
    parar();
    expect(mapa.style.pointerEvents).toBe("");
    emitir("touchstart", chip, 1);
    expect(mapa.style.pointerEvents).toBe("");
  });
});
