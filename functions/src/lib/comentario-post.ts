import {apelidoExibicao} from "./apelido";
import {
  ERRO_RESPOSTA,
  avisarCurtida,
  avisarResposta,
  paraComentariosPublicos,
  resolverResposta,
  respostaBloqueada,
} from "./comentario-interacao";
import {erroDe, log} from "./log";
import {ERRO_COMENTAR_BLOQUEADO, estaNoParBloqueado} from "./moderacao";
import {ERRO_NAO_MEMBRO} from "./motoclube";
import {podeInteragirComPost} from "./motoclube-servico";
import {notificarComentarioFoto} from "./notificacoes";
import {
  bloqueioRepository,
  comentarioCurtidaRepository,
  postFotoRepository,
  usuarioRepository,
} from "../repositories";
import type {ComentarioPublico, PostFoto} from "../types/post-foto";

/**
 * Conversa da foto (`userspostcomentario`). Usada por `/posts/:id/...` e pelo
 * card de foto do Início (`/atividades/foto_{id}/...`), que é a mesma conversa.
 */

export const ERRO_COMENTARIO = "Comentário não encontrado";
const ERRO_POST = "Foto não encontrada";

export type Falha = {ok: false; status: number; erro: string};

export const urlDoPost = (post: PostFoto): string =>
  `/perfil/${post.usuarioId}/fotos/${post.id}`;

export const comentarNoPost = async (
  post: PostFoto,
  uid: string,
  texto: string,
  idResposta: string | null,
): Promise<{ok: true; comentario: ComentarioPublico} | Falha> => {
  if (!(await podeInteragirComPost(post, uid))) {
    return {ok: false, status: 403, erro: ERRO_NAO_MEMBRO};
  }
  if (uid !== post.usuarioId &&
    estaNoParBloqueado(await bloqueioRepository.setDoPar(uid), post.usuarioId)) {
    return {ok: false, status: 403, erro: ERRO_COMENTAR_BLOQUEADO};
  }
  const alvo = idResposta ? await postFotoRepository.buscarComentario(idResposta) : null;
  if (idResposta && (!alvo || alvo.postId !== post.id)) {
    return {ok: false, status: 404, erro: ERRO_RESPOSTA};
  }
  const resposta = resolverResposta(alvo);
  if (resposta?.respostaAUid && await respostaBloqueada(uid, resposta.respostaAUid)) {
    return {ok: false, status: 403, erro: ERRO_COMENTAR_BLOQUEADO};
  }
  const resultado = await postFotoRepository.comentar({
    postId: post.id,
    usuarioId: uid,
    texto,
    respostaA: resposta?.respostaA ?? null,
    respostaAUid: resposta?.respostaAUid ?? null,
  });
  if (resultado.tipo === "post_ausente") {
    return {ok: false, status: 404, erro: ERRO_POST};
  }
  // O dono da foto respondido recebe só o aviso de resposta.
  if (uid !== post.usuarioId && resposta?.respostaAUid !== post.usuarioId) {
    try {
      const eu = await usuarioRepository.buscarPorId(uid);
      await notificarComentarioFoto(post.usuarioId, post.id, apelidoExibicao(eu), uid);
    } catch (error) {
      log.warn("PostFoto", "Falha no push de comentário", {uid, postId: post.id, ...erroDe(error)});
    }
  }
  if (resposta?.respostaAUid) {
    await avisarResposta(resposta.respostaAUid, uid, urlDoPost(post), texto);
  }
  const [publico] = await paraComentariosPublicos(
    [resultado.comentario],
    "post",
    post.usuarioId,
    uid,
  );
  return {ok: true, comentario: publico};
};

export const curtirComentarioDoPost = async (
  post: PostFoto,
  uid: string,
  comentarioId: string,
  curtir: boolean,
): Promise<{ok: true; curtido: boolean; totalCurtidas: number; mudou: boolean} | Falha> => {
  const comentario = await postFotoRepository.buscarComentario(comentarioId);
  if (!comentario || comentario.postId !== post.id) {
    return {ok: false, status: 404, erro: ERRO_COMENTARIO};
  }
  if (curtir) {
    if (!(await podeInteragirComPost(post, uid))) {
      return {ok: false, status: 403, erro: ERRO_NAO_MEMBRO};
    }
    if (await respostaBloqueada(uid, comentario.usuarioId)) {
      return {ok: false, status: 403, erro: ERRO_COMENTAR_BLOQUEADO};
    }
  }
  const resultado = curtir ?
    await comentarioCurtidaRepository.curtir("post", comentario.id, uid) :
    await comentarioCurtidaRepository.descurtir("post", comentario.id, uid);
  if (resultado.tipo === "ausente") {
    return {ok: false, status: 404, erro: ERRO_COMENTARIO};
  }
  if (curtir && resultado.mudou) {
    await avisarCurtida(comentario.usuarioId, uid, urlDoPost(post), comentario.texto);
  }
  return {
    ok: true,
    curtido: curtir,
    totalCurtidas: resultado.totalCurtidas,
    mudou: resultado.mudou,
  };
};

export const apagarComentarioDoPost = async (
  post: PostFoto,
  uid: string,
  comentarioId: string,
): Promise<{ok: true} | Falha> => {
  const comentario = await postFotoRepository.buscarComentario(comentarioId);
  if (!comentario || comentario.postId !== post.id) {
    return {ok: false, status: 404, erro: ERRO_COMENTARIO};
  }
  if (uid !== comentario.usuarioId && uid !== post.usuarioId) {
    return {ok: false, status: 403, erro: "não dá para apagar"};
  }
  await postFotoRepository.apagarComentario(comentario);
  await comentarioCurtidaRepository.apagarDoComentario("post", comentario.id).catch((error) => {
    log.warn("PostFoto", "Falha ao apagar curtidas do comentário", {
      comentarioId: comentario.id,
      ...erroDe(error),
    });
  });
  return {ok: true};
};
