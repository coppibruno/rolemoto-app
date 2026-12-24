import { describe, expect, it } from "vitest";
import { ZOOM_MAXIMO, limitarVisao, visaoDaCaixa, zoomEm } from "./visao-mapa";

const P = 0.75;
const inicial = { x: 0, y: 0, w: 320 };
const total = { x: -200, y: -150, w: 800 };

describe("visão do mapa de áreas", () => {
  it("a janela da caixa mostra tudo e respeita a proporção", () => {
    expect(visaoDaCaixa({ minX: 0, minY: 0, maxX: 100, maxY: 300 }, P)).toEqual({ x: -150, y: 0, w: 400 });
  });

  it("zoom mantém parado o ponto entre os dedos", () => {
    const v = zoomEm(inicial, 0.5, 0.25, 1, P);
    expect(v.x + v.w * 0.25).toBe(80);
    expect(v.y + v.w * P).toBe(240);
  });

  it("não passa dos limites de zoom nem sai do mapa", () => {
    expect(limitarVisao({ x: 0, y: 0, w: 9999 }, total, inicial, P)).toEqual(total);
    expect(limitarVisao({ x: 0, y: 0, w: 1 }, total, inicial, P).w).toBe(320 / ZOOM_MAXIMO);
    expect(limitarVisao({ x: 5000, y: -5000, w: 320 }, total, inicial, P)).toEqual({ x: 280, y: -150, w: 320 });
  });
});
