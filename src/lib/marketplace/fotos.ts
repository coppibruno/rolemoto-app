/** SPEC 084 Q13 — fotos do anúncio e do chat: comprimidas no aparelho (~1600 px) e enviadas ao Storage. */
import { canvasParaBlob } from "@/lib/canvas-para-blob";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/lib/firebase";
import { CACHE_FOTO } from "@/lib/storage";
import type { FotoAnuncio } from "@/types/marketplace";

const LADO_MAX = 1600;
const QUALIDADE = 0.82;

export const ERRO_FOTO_ILEGIVEL =
  "Não foi possível ler essa foto. Tente outra imagem em JPG ou PNG.";

const decodificar = async (arquivo: Blob): Promise<ImageBitmap> => {
  try {
    return await createImageBitmap(arquivo, { imageOrientation: "from-image" } as ImageBitmapOptions);
  } catch {
    try {
      return await createImageBitmap(arquivo);
    } catch {
      throw new Error(ERRO_FOTO_ILEGIVEL);
    }
  }
};

export type FotoComprimida = { blob: Blob; largura: number; altura: number; previa: string };

/** Reencoda em JPEG com a orientação aplicada, no máximo 1600 px no maior lado. */
export const comprimirFoto = async (arquivo: Blob): Promise<FotoComprimida> => {
  const bitmap = await decodificar(arquivo);
  try {
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
    const largura = Math.max(1, Math.round(bitmap.width * escala));
    const altura = Math.max(1, Math.round(bitmap.height * escala));
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(ERRO_FOTO_ILEGIVEL);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, largura, altura);
    ctx.drawImage(bitmap, 0, 0, largura, altura);
    const blob = await canvasParaBlob(canvas, "image/jpeg", QUALIDADE);
    if (!blob) throw new Error(ERRO_FOTO_ILEGIVEL);
    return { blob, largura, altura, previa: URL.createObjectURL(blob) };
  } finally {
    bitmap.close();
  }
};

const subir = async (caminho: string, blob: Blob): Promise<string> => {
  const storageRef = ref(storage, caminho);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg", cacheControl: CACHE_FOTO });
  return getDownloadURL(storageRef);
};

export const uploadFotoAnuncio = async (uid: string, foto: FotoComprimida): Promise<FotoAnuncio> => {
  const path = `marketplace/anuncios/${uid}/${crypto.randomUUID()}.jpg`;
  const url = await subir(path, foto.blob);
  return { url, path, largura: foto.largura, altura: foto.altura };
};

export const uploadFotoConversa = async (
  conversaId: string,
  uid: string,
  foto: FotoComprimida,
): Promise<{ url: string; path: string }> => {
  const path = `marketplace/conversas/${conversaId}/${uid}/${crypto.randomUUID()}.jpg`;
  return { url: await subir(path, foto.blob), path };
};
