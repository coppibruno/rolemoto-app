import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";
import { storage } from "./firebase";
import { prepararFotoEnvio, prepararFotoPerfil } from "./preparar-foto-perfil";

export {
  ERRO_FOTO_GRANDE,
  MAX_FOTO_BYTES,
  MAX_FOTO_MB,
  TIPOS_FOTO_ACEITOS,
} from "./foto-limites";

/**
 * SPEC 095 PF4: nome que nunca se repete, então o celular guarda por 1 ano.
 * `private`: nenhum cache compartilhado segura a foto depois de excluída.
 */
export const CACHE_FOTO = "private, max-age=31536000, immutable";

const novoArquivo = () => `${crypto.randomUUID()}.jpg`;

const subir = async (caminho: string, arquivo: File, tipoReserva = "image/jpeg"): Promise<string> => {
  const storageRef = ref(storage, caminho);
  await uploadBytes(storageRef, arquivo, {
    contentType: arquivo.type || tipoReserva,
    cacheControl: CACHE_FOTO,
  });
  return getDownloadURL(storageRef);
};

/** Reduz para no máximo 1.600 px e envia. */
const reduzirESubir = async (caminho: string, file: File, tipo?: string): Promise<string> =>
  subir(caminho, await prepararFotoEnvio(file), tipo);

export const uploadFotoPerfil = async (uid: string, file: File): Promise<string> =>
  subir(`avatars/${uid}/${novoArquivo()}`, await prepararFotoPerfil(file));

export const uploadFotoCapaRole = (uid: string, file: File): Promise<string> =>
  reduzirESubir(`roles/capas/${uid}/${novoArquivo()}`, file);

export const uploadFotoFachadaLocal = (uid: string, file: File): Promise<string> =>
  reduzirESubir(`locais/fachadas/${uid}/${novoArquivo()}`, file);

export const uploadFotoCapaEvento = (uid: string, file: File): Promise<string> =>
  reduzirESubir(`eventos/capas/${uid}/${novoArquivo()}`, file);

export const uploadFotoAvaliacao = (
  uid: string,
  alvoTipo: "local" | "evento",
  alvoId: string,
  file: File,
  contentType?: string,
): Promise<string> =>
  reduzirESubir(`avaliacoes/${alvoTipo}/${alvoId}/${uid}/${novoArquivo()}`, file, contentType);

export const uploadFotoTelemetria = (
  uid: string,
  file: File,
  contentType?: string,
): Promise<string> => reduzirESubir(`telemetria/${uid}/${novoArquivo()}`, file, contentType);

export const uploadFotoPost = (uid: string, file: File): Promise<string> =>
  reduzirESubir(`posts/${uid}/${novoArquivo()}`, file);

export const uploadFotoStory = (
  album: "local" | "evento" | "perfil",
  alvoId: string,
  uid: string,
  file: File,
): Promise<string> => {
  const caminho =
    album === "perfil"
      ? `stories/perfil/${uid}`
      : `stories/${album === "local" ? "locais" : "eventos"}/${alvoId}/${uid}`;
  return reduzirESubir(`${caminho}/${novoArquivo()}`, file);
};

/** SPEC 078 — brasão e capa do motoclube (redimensionados como o avatar). */
export const uploadImagemMotoclube = async (uid: string, file: File): Promise<string> =>
  subir(`motoclubes/${uid}/${novoArquivo()}`, await prepararFotoPerfil(file));
