/** Regras puras do álbum do fotógrafo (SPEC 065). Sem Firestore. */

export const TETO_ALBUNS_EVENTO = 10;
export const JANELA_PUBLICACAO_DIAS = 60;
export const MAX_URL_ALBUM = 2048;

export type ResultadoUrlAlbum =
  | {ok: true; url: string}
  | {ok: false; erro: string};

/** Trim; só https absoluto com host; máx. 2048. */
export const validarUrlAlbum = (bruto: unknown): ResultadoUrlAlbum => {
  if (typeof bruto !== "string") {
    return {ok: false, erro: "informe um link https válido"};
  }
  const url = bruto.trim();
  if (!url || url.length > MAX_URL_ALBUM) {
    return {ok: false, erro: "informe um link https válido"};
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {ok: false, erro: "informe um link https válido"};
  }
  if (parsed.protocol !== "https:" || !parsed.hostname) {
    return {ok: false, erro: "informe um link https válido"};
  }
  return {ok: true, url: parsed.href};
};

/** Push só na 1ª publicação (zero álbuns e ainda não notificado). */
export const deveNotificarAlbum = (
  albunsAntes: number,
  albumNotificado: boolean,
): boolean => albunsAntes === 0 && albumNotificado === false;

export const fraseAlbum = (apelido: string, titulo: string): string => {
  const nome = apelido.trim() || "Alguém";
  const evento = titulo.trim() || "o evento";
  return `${nome} adicionou as fotos de ${evento}`;
};

const DIA_MS = 24 * 60 * 60 * 1000;

/** Admin e fotógrafo do evento sem janela; quem tem a permissão, só nos últimos 60 dias. */
export const podePublicarAlbum = (p: {
  uid: string;
  fotografoId: string | null;
  admin: boolean;
  fotografo: boolean;
  dataEvento: string;
  agora: Date;
}): boolean => {
  if (p.admin) return true;
  if (p.fotografoId && p.fotografoId === p.uid) return true;
  if (!p.fotografo) return false;
  const limite = p.agora.getTime() - JANELA_PUBLICACAO_DIAS * DIA_MS;
  return new Date(p.dataEvento).getTime() >= limite;
};

/** A permissão vale p/ publicar; fora da janela é erro próprio (403 com outro texto). */
export const foraDaJanela = (p: {
  uid: string;
  fotografoId: string | null;
  admin: boolean;
  fotografo: boolean;
}): boolean => !p.admin && p.fotografoId !== p.uid && p.fotografo;

export const podeRemoverAlbum = (p: {
  uid: string;
  album: {criadoPor: string};
  admin: boolean;
  fotografoAtivo: boolean;
  fotografoId: string | null;
}): boolean => {
  if (p.admin) return true;
  if (p.album.criadoPor !== p.uid) return false;
  return p.fotografoAtivo || p.fotografoId === p.uid;
};

export const primeiroDoAutor = (albuns: {criadoPor: string}[], uid: string): boolean =>
  !albuns.some((a) => a.criadoPor === uid);

/** `restantes` = álbuns que sobraram depois de remover. */
export const autorFicouSemAlbum = (restantes: {criadoPor: string}[], uid: string): boolean =>
  !restantes.some((a) => a.criadoPor === uid);

export const ultimoAlbumEmDe = (albuns: {createdAt: string}[]): string | null =>
  albuns.reduce<string | null>(
    (maior, a) => (maior === null || a.createdAt > maior ? a.createdAt : maior),
    null,
  );

/** Rolê só recebe álbum se for público: aberto e não restrito a membros. */
export const roleAceitaAlbum = (role: {acesso: string; soMembros?: boolean}): boolean =>
  role.acesso === "aberto" && role.soMembros !== true;

export const dominioAlbum = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
