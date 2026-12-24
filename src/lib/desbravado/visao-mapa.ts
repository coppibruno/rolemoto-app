/** Janela visível do mapa de áreas (viewBox), sempre na mesma proporção. */
export type Visao = { x: number; y: number; w: number };
export type Caixa = { minX: number; minY: number; maxX: number; maxY: number };

/** Zoom máximo em relação ao enquadramento inicial. */
export const ZOOM_MAXIMO = 10;

/** Menor janela na proporção certa que mostra a caixa inteira, com folga em volta. */
export const visaoDaCaixa = (c: Caixa, proporcao: number, folga = 0): Visao => {
  const w = Math.max(c.maxX - c.minX + 2 * folga, (c.maxY - c.minY + 2 * folga) / proporcao);
  return { x: (c.minX + c.maxX - w) / 2, y: (c.minY + c.maxY - w * proporcao) / 2, w };
};

const prender = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

/** Não deixa afastar além de `total`, aproximar além do limite nem arrastar para o vazio. */
export const limitarVisao = (v: Visao, total: Visao, inicial: Visao, proporcao: number): Visao => {
  const w = prender(v.w, inicial.w / ZOOM_MAXIMO, total.w);
  return {
    w,
    x: prender(v.x, total.x, total.x + total.w - w),
    y: prender(v.y, total.y, total.y + (total.w - w) * proporcao),
  };
};

/** Multiplica o tamanho da janela mantendo parado o ponto (fração 0..1 da largura e da altura). */
export const zoomEm = (v: Visao, fator: number, fx: number, fy: number, proporcao: number): Visao => {
  const w = v.w * fator;
  return { w, x: v.x + (v.w - w) * fx, y: v.y + (v.w - w) * proporcao * fy };
};
