/**
 * Grava o canvas como arquivo de imagem.
 *
 * Não usa `canvas.toBlob`: no WebView do Android ele espera um tempo ocioso que pode nunca
 * chegar. No S23, a imagem de compartilhar levou de 4 s a mais de 9 s; com `toDataURL`,
 * menos de 0,2 s (SPEC 095 PF8).
 */
export const canvasParaBlob = async (
  canvas: HTMLCanvasElement,
  tipo: "image/png" | "image/jpeg",
  qualidade?: number,
): Promise<Blob | null> => {
  const [cabecalho, base64] = canvas.toDataURL(tipo, qualidade).split(",");
  // Canvas vazio ou grande demais devolve só "data:,".
  if (!base64) return null;
  const texto = atob(base64);
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i += 1) bytes[i] = texto.charCodeAt(i);
  return new Blob([bytes], { type: cabecalho.slice(5).split(";")[0] });
};
