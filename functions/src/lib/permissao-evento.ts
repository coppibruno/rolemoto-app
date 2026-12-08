import {motoclubeRepository, usuarioRepository} from "../repositories";
import type {Motoclube} from "../types/motoclube";

/**
 * Quem cria e gerencia eventos:
 * - admin: qualquer evento, com ou sem motoclube;
 * - líder de motoclube: só eventos do próprio clube (o clube vem travado).
 * "Gerenciar" (apagar, ajustar a data, cuidar do encontro semanal) segue o
 * líder ATUAL do clube do evento, não quem criou.
 */

export const ERRO_SEM_PERMISSAO_EVENTO =
  "Só administradores e líderes de motoclube criam eventos";
export const ERRO_CLUBE_DE_OUTRO = "Você só cria eventos do seu motoclube";
export const ERRO_GERENCIAR_EVENTO = "Só o líder do clube ou um admin mexe neste evento";
export const ERRO_CLUBE_INVALIDO = "Motoclube não encontrado";

type Falha = {ok: false; status: 403 | 404; erro: string};

const clubeAtivo = async (id: string): Promise<Motoclube | null> => {
  const clube = await motoclubeRepository.buscarPorId(id);
  return clube && clube.status === "ativo" ? clube : null;
};

const ehAdmin = async (uid: string): Promise<boolean> =>
  (await usuarioRepository.buscarPorId(uid))?.admin === true;

/** Clube que o uid lidera hoje (ativo), ou `null`. */
export const clubeLideradoPor = async (uid: string): Promise<Motoclube | null> => {
  const membro = await motoclubeRepository.membroAtivoDoUsuario(uid);
  if (!membro || membro.papel !== "lider") return null;
  const clube = await clubeAtivo(membro.motoclubeId);
  return clube && clube.liderId === uid ? clube : null;
};

/**
 * Decide o `motoclubeId` de um evento/encontro novo (ou editado) pelo uid.
 * `pedido` é o que veio no corpo (`null` = sem clube).
 */
export const resolverClubeDoEvento = async (
  uid: string,
  pedido: string | null,
): Promise<{ok: true; motoclubeId: string | null} | Falha> => {
  if (await ehAdmin(uid)) {
    if (pedido === null) return {ok: true, motoclubeId: null};
    const clube = await clubeAtivo(pedido);
    if (!clube) return {ok: false, status: 404, erro: ERRO_CLUBE_INVALIDO};
    return {ok: true, motoclubeId: clube.id};
  }
  const meuClube = await clubeLideradoPor(uid);
  if (!meuClube) return {ok: false, status: 403, erro: ERRO_SEM_PERMISSAO_EVENTO};
  if (pedido !== null && pedido !== meuClube.id) {
    return {ok: false, status: 403, erro: ERRO_CLUBE_DE_OUTRO};
  }
  return {ok: true, motoclubeId: meuClube.id};
};

/** Admin, ou o líder atual do clube do evento. */
export const podeGerenciarEvento = async (
  uid: string,
  motoclubeId: string | null,
): Promise<boolean> => {
  if (await ehAdmin(uid)) return true;
  if (!motoclubeId) return false;
  const clube = await clubeAtivo(motoclubeId);
  return Boolean(clube && clube.liderId === uid);
};
