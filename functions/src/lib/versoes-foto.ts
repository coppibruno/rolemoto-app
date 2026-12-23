/**
 * SPEC 095 PF4 — versões menores das fotos.
 *
 * `roles/capas/u1/x.jpg` ganha `versoes/320/roles/capas/u1/x.jpg` e
 * `versoes/960/...`, com o MESMO token da original: o app troca só o caminho na
 * URL e o acesso é o mesmo da foto original. A original nunca é alterada.
 * O app repete `LARGURAS` e `PASTAS` em `src/lib/versao-foto.ts`.
 */
import decodificarHeic from "heic-decode";
import sharp from "sharp";
import {adminStorage} from "./firebase-admin";
import {erroDe, log} from "./log";
import {
  LARGURAS,
  caminhoVersao,
  temVersoes,
  type LarguraVersao,
} from "./versoes-foto-caminhos";

const TIPOS = /^image\/(jpeg|png|webp|heic|heif)$/;
/** Nome que nunca se repete: 1 ano. `private` evita cópia em cache compartilhado após excluir. */
export const CACHE_UM_ANO = "private, max-age=31536000, immutable";
const QUALIDADE: Record<LarguraVersao, number> = {320: 72, 960: 76};
/** Acima disso a imagem é recusada (memória); o app segue com a original. */
const LIMITE_PIXELS = 60_000_000;

const MARCAS_HEIC = /^(heic|heix|hevc|hevx|mif1|msf1)$/;

/** Foto de iPhone: olha o conteúdo, porque ela chega com nome e tipo de JPEG. */
export const ehHeic = (bytes: Buffer): boolean =>
  bytes.toString("latin1", 4, 8) === "ftyp" && MARCAS_HEIC.test(bytes.toString("latin1", 8, 12));

/** O sharp não abre HEIC. A imagem já sai girada do jeito certo. */
const abrir = async (bytes: Buffer): Promise<sharp.Sharp> => {
  if (!ehHeic(bytes)) return sharp(bytes, {limitInputPixels: LIMITE_PIXELS}).rotate();
  const {width, height, data} = await decodificarHeic({buffer: bytes});
  return sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: {width, height, channels: 4},
    limitInputPixels: LIMITE_PIXELS,
  }).removeAlpha();
};

/** Largura máxima, sem ampliar, com a orientação da câmera aplicada e sem EXIF (nem GPS). */
export const reduzir = async (bytes: Buffer, largura: LarguraVersao): Promise<Buffer> =>
  (await abrir(bytes))
    .resize({width: largura, height: largura * 2, fit: "inside", withoutEnlargement: true})
    .webp({quality: QUALIDADE[largura]})
    .toBuffer();

type Metadados = {contentType?: string; metadata?: Record<string, unknown> | null};

const tokenDe = (meta: Metadados): string => {
  const token = meta.metadata?.firebaseStorageDownloadTokens;
  return typeof token === "string" ? token : "";
};

export type ResultadoVersoes = "criada" | "ja_existe" | "ignorada" | "sem_token" | "sumiu";

/**
 * Cria as versões que faltam. Idempotente: versão com o mesmo token da original
 * já está pronta (avatar antigo trocado ganha token novo e é refeito).
 */
export const criarVersoes = async (
  bucketNome: string,
  caminho: string,
  opcoes: {simular?: boolean} = {},
): Promise<ResultadoVersoes> => {
  if (!temVersoes(caminho)) return "ignorada";
  const bucket = adminStorage.bucket(bucketNome);
  const original = bucket.file(caminho);
  const [existe] = await original.exists();
  if (!existe) return "sumiu";
  const [meta] = await original.getMetadata() as unknown as [Metadados];
  if (!TIPOS.test(meta.contentType ?? "")) return "ignorada";
  const token = tokenDe(meta);
  if (!token) return "sem_token";

  const faltam: LarguraVersao[] = [];
  for (const largura of LARGURAS) {
    const versao = bucket.file(caminhoVersao(caminho, largura));
    const [pronta] = await versao.exists();
    if (pronta) {
      const [metaVersao] = await versao.getMetadata() as unknown as [Metadados];
      if (tokenDe(metaVersao) === token) continue;
    }
    faltam.push(largura);
  }
  if (faltam.length === 0) return "ja_existe";
  if (opcoes.simular) return "criada";

  const [bytes] = await original.download();
  for (const largura of faltam) {
    await bucket.file(caminhoVersao(caminho, largura)).save(await reduzir(bytes, largura), {
      resumable: false,
      metadata: {
        contentType: "image/webp",
        cacheControl: CACHE_UM_ANO,
        metadata: {firebaseStorageDownloadTokens: token},
      },
    });
  }
  // Apagada enquanto as versões eram feitas: o gatilho de exclusão já passou.
  const [continua] = await original.exists();
  if (!continua) {
    await apagarVersoes(bucketNome, caminho);
    return "sumiu";
  }
  return "criada";
};

export const apagarVersoes = async (bucketNome: string, caminho: string): Promise<void> => {
  if (!temVersoes(caminho)) return;
  const bucket = adminStorage.bucket(bucketNome);
  await Promise.all(LARGURAS.map((largura) =>
    bucket.file(caminhoVersao(caminho, largura)).delete({ignoreNotFound: true})));
};

/** Gatilho de exclusão. Sobrescrever também dispara "apagado": confere se saiu mesmo. */
export const aoApagarFoto = async (bucketNome: string, caminho: string): Promise<void> => {
  if (!temVersoes(caminho)) return;
  const [existe] = await adminStorage.bucket(bucketNome).file(caminho).exists();
  if (!existe) await apagarVersoes(bucketNome, caminho);
};

const pastaAvatar = (uid: string): string => `avatars/${uid}/`;

const caminhoDaUrl = (url: string): string | null => {
  const inicio = url.indexOf("/o/");
  if (inicio < 0) return null;
  try {
    return decodeURIComponent(url.slice(inicio + 3).split("?")[0]);
  } catch {
    return null;
  }
};

/**
 * O avatar agora tem nome novo a cada troca. Antes o arquivo era sobrescrito, então
 * a foto trocada continua saindo do ar: apaga a anterior. Nunca lança.
 */
export const apagarAvatarTrocado = async (
  uid: string,
  anterior: string,
  atual: string,
): Promise<void> => {
  if (!anterior || anterior === atual) return;
  const caminho = caminhoDaUrl(anterior);
  if (!caminho?.startsWith(pastaAvatar(uid)) || caminho === caminhoDaUrl(atual)) return;
  try {
    await adminStorage.bucket().file(caminho).delete({ignoreNotFound: true});
  } catch (error) {
    log.warn("Fotos", "Falha ao apagar avatar trocado", {uid, ...erroDe(error)});
  }
};

/** Conta excluída: avatares (nome fixo antigo e pasta nova). As versões saem pelo gatilho. */
export const apagarAvataresDoUsuario = async (uid: string): Promise<void> => {
  const bucket = adminStorage.bucket();
  await Promise.all([
    bucket.file(`avatars/${uid}.jpg`).delete({ignoreNotFound: true}),
    bucket.deleteFiles({prefix: pastaAvatar(uid), force: true}),
  ]);
};
