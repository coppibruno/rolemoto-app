import {apelidoExibicao} from "./apelido";
import {erroDe, log} from "./log";
import {estaNoParBloqueado} from "./moderacao";
import {notificarCurtidaComentario, notificarRespostaComentario} from "./notificacoes";
import {
  bloqueioRepository,
  comentarioCurtidaRepository,
  usuarioRepository,
} from "../repositories";
import type {OrigemComentario} from "../repositories/interfaces/comentario-curtida.repository";
import type {AutorPost, ComentarioPublico, RespostaDeComentario} from "../types/post-foto";
import type {Usuario} from "../types/usuario";

export const ERRO_RESPOSTA = "Comentário respondido não encontrado";

type ComentarioBase = RespostaDeComentario & {
  id: string;
  usuarioId: string;
  texto: string;
  totalCurtidas: number;
  createdAt: string;
};

const autorDe = (uid: string, usuario: Usuario | undefined): AutorPost => ({
  uid,
  apelido: apelidoExibicao(usuario),
  fotoUrl: usuario?.fotoUrl ?? "",
});

/**
 * Formato público dos comentários de foto e de item do Início.
 * Apaga quem escreveu ou o dono do item. Falha ao ler curtidas lê como sem curtida.
 */
export const paraComentariosPublicos = async (
  comentarios: ComentarioBase[],
  origem: OrigemComentario,
  donoUid: string,
  tokenUid: string,
): Promise<ComentarioPublico[]> => {
  const uids = [...new Set(comentarios.flatMap((c) =>
    c.respostaAUid ? [c.usuarioId, c.respostaAUid] : [c.usuarioId]))];
  const [usuarios, curtidas] = await Promise.all([
    usuarioRepository.buscarPorIds(uids),
    comentarioCurtidaRepository
      .curtidasDe(origem, tokenUid, comentarios.map((c) => c.id))
      .catch((error) => {
        log.warn("Comentario", "Curtidas de comentário indisponíveis", erroDe(error));
        return new Set<string>();
      }),
  ]);
  const porUid = new Map(usuarios.map((u) => [u.uid, u]));
  return comentarios.map((c) => ({
    id: c.id,
    texto: c.texto,
    createdAt: c.createdAt,
    podeApagar: tokenUid === c.usuarioId || tokenUid === donoUid,
    autor: autorDe(c.usuarioId, porUid.get(c.usuarioId)),
    curtidoPorMim: curtidas.has(c.id),
    totalCurtidas: c.totalCurtidas,
    respostaA: c.respostaA && c.respostaAUid ?
      {
        id: c.respostaA,
        uid: c.respostaAUid,
        apelido: apelidoExibicao(porUid.get(c.respostaAUid)),
      } :
      null,
  }));
};

/** `respostaA` do corpo: ausente/vazio = comentário de primeiro nível. */
export const respostaDoCorpo = (body: unknown): string | null => {
  const valor = body && typeof body === "object" ?
    (body as Record<string, unknown>).respostaA :
    undefined;
  return typeof valor === "string" && valor.trim() && !valor.includes("/") ?
    valor.trim() :
    null;
};

/**
 * Liga a resposta à raiz da conversa. Resposta de resposta sobe para a raiz,
 * mas quem é avisado é o autor do comentário tocado.
 */
export const resolverResposta = (
  alvo: (RespostaDeComentario & {id: string; usuarioId: string}) | null,
): RespostaDeComentario | null =>
  alvo ? {respostaA: alvo.respostaA ?? alvo.id, respostaAUid: alvo.usuarioId} : null;

/** Quem bloqueou (ou foi bloqueado por) o respondido não responde. */
export const respostaBloqueada = async (uid: string, respondidoUid: string): Promise<boolean> => {
  if (uid === respondidoUid) return false;
  return estaNoParBloqueado(await bloqueioRepository.setDoPar(uid), respondidoUid);
};

const semDerrubar = async (
  contexto: Record<string, string>,
  enviar: () => Promise<unknown>,
): Promise<void> => {
  try {
    await enviar();
  } catch (error) {
    log.warn("Comentario", "Falha no push do comentário", {...contexto, ...erroDe(error)});
  }
};

export const avisarResposta = (
  respondidoUid: string,
  atorUid: string,
  url: string,
  texto: string,
): Promise<void> =>
  semDerrubar({atorUid, respondidoUid}, async () => {
    if (respondidoUid === atorUid) return;
    const eu = await usuarioRepository.buscarPorId(atorUid);
    await notificarRespostaComentario(respondidoUid, url, apelidoExibicao(eu), texto, atorUid);
  });

export const avisarCurtida = (
  autorComentarioUid: string,
  atorUid: string,
  url: string,
  texto: string,
): Promise<void> =>
  semDerrubar({atorUid, autorComentarioUid}, async () => {
    if (autorComentarioUid === atorUid) return;
    const eu = await usuarioRepository.buscarPorId(atorUid);
    await notificarCurtidaComentario(
      autorComentarioUid,
      url,
      apelidoExibicao(eu),
      texto,
      atorUid,
    );
  });
