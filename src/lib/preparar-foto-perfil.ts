import { canvasParaBlob } from "@/lib/canvas-para-blob";

const LADO_PERFIL = 1024;
const QUALIDADE_PERFIL = 0.88;
/** SPEC 095 PF4: maior lado de qualquer foto enviada. */
const LADO_ENVIO = 1600;
const QUALIDADE_ENVIO = 0.84;
/** Já preparada (câmera do story, post): não comprime de novo. */
const BYTES_JA_LEVE = 700 * 1024;

export const ERRO_FOTO_ILEGIVEL =
  "Não foi possível ler essa foto. Tente outra imagem em JPG ou PNG.";

type Decodificada = {
  fonte: CanvasImageSource;
  width: number;
  height: number;
  liberar: () => void;
};

/** Último recurso: o `<img>` decodifica o que o preview já exibe (WebView sem createImageBitmap). */
const decodificarViaImg = (arquivo: File): Promise<Decodificada> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () =>
      resolve({
        fonte: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        liberar: () => URL.revokeObjectURL(url),
      });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(ERRO_FOTO_ILEGIVEL));
    };
    img.src = url;
  });

const deBitmap = (bitmap: ImageBitmap): Decodificada => ({
  fonte: bitmap,
  width: bitmap.width,
  height: bitmap.height,
  liberar: () => bitmap.close(),
});

const decodificar = async (arquivo: File): Promise<Decodificada> => {
  if (typeof createImageBitmap === "function") {
    try {
      return deBitmap(
        await createImageBitmap(arquivo, {
          imageOrientation: "from-image",
        } as ImageBitmapOptions),
      );
    } catch {
      try {
        return deBitmap(await createImageBitmap(arquivo));
      } catch {
        // segue para o <img>
      }
    }
  }
  return decodificarViaImg(arquivo);
};

const reencodar = async (
  imagem: Decodificada,
  ladoMax: number,
  qualidade: number,
  nome: string,
): Promise<File> => {
  if (!imagem.width || !imagem.height) throw new Error(ERRO_FOTO_ILEGIVEL);
  const escala = Math.min(1, ladoMax / Math.max(imagem.width, imagem.height));
  const w = Math.max(1, Math.round(imagem.width * escala));
  const h = Math.max(1, Math.round(imagem.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(ERRO_FOTO_ILEGIVEL);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(imagem.fonte, 0, 0, w, h);
  const blob = await canvasParaBlob(canvas, "image/jpeg", qualidade);
  if (!blob) throw new Error(ERRO_FOTO_ILEGIVEL);
  return new File([blob], `${nome}-${Date.now()}.jpg`, { type: "image/jpeg" });
};

/**
 * Reencoda a foto de perfil como JPEG de verdade, com a orientação aplicada.
 * O `file.type` não garante o conteúdo (HEIC chega como image/jpeg em alguns
 * aparelhos) e o navegador não exibe HEIC. Se não decodifica, falha em vez de
 * subir um arquivo que ninguém consegue ver.
 */
export const prepararFotoPerfil = async (arquivo: File): Promise<File> => {
  const imagem = await decodificar(arquivo);
  try {
    return await reencodar(imagem, LADO_PERFIL, QUALIDADE_PERFIL, "avatar");
  } finally {
    imagem.liberar();
  }
};

/**
 * SPEC 095 PF4: capas, fachadas, avaliações, telemetria e posts sobem com no
 * máximo 1.600 px. Se este aparelho não consegue reduzir, sobe como veio
 * (comportamento anterior) em vez de impedir a publicação.
 */
export const prepararFotoEnvio = async (arquivo: File): Promise<File> => {
  let imagem: Decodificada;
  try {
    imagem = await decodificar(arquivo);
  } catch {
    return arquivo;
  }
  try {
    const leve =
      arquivo.type === "image/jpeg" &&
      arquivo.size <= BYTES_JA_LEVE &&
      Math.max(imagem.width, imagem.height) <= LADO_ENVIO;
    return leve ? arquivo : await reencodar(imagem, LADO_ENVIO, QUALIDADE_ENVIO, "foto");
  } catch {
    return arquivo;
  } finally {
    imagem.liberar();
  }
};
