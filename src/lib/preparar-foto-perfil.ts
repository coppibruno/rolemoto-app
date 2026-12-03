const LADO_MAX = 1024;
const QUALIDADE = 0.88;

export const ERRO_FOTO_ILEGIVEL =
  "Não foi possível ler essa foto. Tente outra imagem em JPG ou PNG.";

const decodificar = async (arquivo: File): Promise<ImageBitmap> => {
  try {
    return await createImageBitmap(arquivo, {
      imageOrientation: "from-image",
    } as ImageBitmapOptions);
  } catch {
    try {
      return await createImageBitmap(arquivo);
    } catch {
      throw new Error(ERRO_FOTO_ILEGIVEL);
    }
  }
};

/**
 * Reencoda a foto de perfil como JPEG de verdade, com a orientação aplicada.
 * O `file.type` não garante o conteúdo (HEIC chega como image/jpeg em alguns
 * aparelhos) e o navegador não exibe HEIC. Se não decodifica, falha em vez de
 * subir um arquivo que ninguém consegue ver.
 */
export const prepararFotoPerfil = async (arquivo: File): Promise<File> => {
  const bitmap = await decodificar(arquivo);
  try {
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * escala));
    const h = Math.max(1, Math.round(bitmap.height * escala));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(ERRO_FOTO_ILEGIVEL);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALIDADE),
    );
    if (!blob) throw new Error(ERRO_FOTO_ILEGIVEL);
    return new File([blob], `avatar-${Date.now()}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
};
