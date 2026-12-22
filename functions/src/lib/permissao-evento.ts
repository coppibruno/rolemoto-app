import {motoclubeRepository, usuarioRepository} from "../repositories";
import type {Motoclube} from "../types/motoclube";
import {temPermissao} from "./organizador";

/**
 * Quem cria e gerencia eventos:
 * - admin: qualquer evento, com ou sem motoclube;
 * - líder de motoclube: só eventos do próprio clube (o clube vem travado);
 * - organizador com `criarEvento` (SPEC 080): eventos sem motoclube.
 * "Gerenciar" (apagar, ajustar a data, cuidar do encontro semanal) segue o
 * líder ATUAL do clube do evento; evento sem clube, quem criou enquanto
 * ainda tiver `criarEvento`.
 */

export const ERRO_SEM_PERMISSAO_EVENTO =
  "Só administradores, organizadores e líderes de motoclube criam eventos";
export const ERRO_CLUBE_DE_OUTRO = "Você só cria eventos do seu motoclube";
export const ERRO_GERENCIAR_EVENTO = "Só quem organiza ou um admin mexe neste evento";
export const ERRO_CLUBE_INVALIDO = "Motoclube não encontrado";

type Falha = {ok: false; status: 403 | 404; erro: string};

const clubeAtivo = async (id: string): Promise<Motoclube | null> => {
  const clube = await motoclubeRepository.buscarPorId(id);
  return clube && clube.status === "ativo" ? clube : null;
};

const ehAdmin = async (uid: string): Promise<boolean> =>
  (await usuarioRepository.buscarPorId(uid))?.admin === true;

/** Organizador aprovado com `criarEvento` (admin também passa). */
export const podeCriarEventoSemClube = async (uid: string): Promise<boolean> =>
  temPermissao(await usuarioRepository.buscarPorId(uid), "criarEvento");

/** Clube que o uid lidera hoje (ativo), ou `null`. */
export const clubeLideradoPor = async (uid: string): Promise<Motoclube | null> => {
  // Motoclube primeiro; senão o Grupo que a pessoa lidera (SPEC 086).
  const membro = await motoclubeRepository.membroAtivoDoUsuario(uid);
  if (membro && membro.papel === "lider") {
    const clube = await clubeAtivo(membro.motoclubeId);
    if (clube && clube.liderId === uid) return clube;
  }
  const lidera = (await motoclubeRepository.membrosAtivosDoUsuario(uid))
    .find((m) => m.papel === "lider");
  if (!lidera) return null;
  const clube = await clubeAtivo(lidera.motoclubeId);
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
  if (!meuClube) {
    if (!(await podeCriarEventoSemClube(uid))) {
      return {ok: false, status: 403, erro: ERRO_SEM_PERMISSAO_EVENTO};
    }
    if (pedido !== null) return {ok: false, status: 403, erro: ERRO_CLUBE_DE_OUTRO};
    return {ok: true, motoclubeId: null};
  }
  // Grupo não dá permissão de evento: só o líder que também tem `criarEvento` (criar rolê é livre).
  if (meuClube.tipo === "grupo" && !(await podeCriarEventoSemClube(uid))) {
    return {ok: false, status: 403, erro: ERRO_SEM_PERMISSAO_EVENTO};
  }
  if (pedido !== null && pedido !== meuClube.id) {
    return {ok: false, status: 403, erro: ERRO_CLUBE_DE_OUTRO};
  }
  // SPEC 092 AM3 (Q13): o líder que também tem `criarEvento` escolhe "sem clube" (evento aberto).
  if (pedido === null && await podeCriarEventoSemClube(uid)) {
    return {ok: true, motoclubeId: null};
  }
  return {ok: true, motoclubeId: meuClube.id};
};

/**
 * Admin, o líder atual do clube do evento, o organizador que criou (sem clube)
 * ou o dono do evento (`organizadorId`, SPEC 091 AP6): o dono sempre gerencia o que é dele.
 */
export const podeGerenciarEvento = async (
  uid: string,
  motoclubeId: string | null,
  criadorId?: string,
  organizadorId?: string | null,
): Promise<boolean> => {
  if (organizadorId && organizadorId === uid) return true;
  if (await ehAdmin(uid)) return true;
  if (!motoclubeId) {
    // SPEC 093 AB4: o criador sempre gerencia o evento que criou, mesmo sem a permissão hoje.
    return Boolean(criadorId) && criadorId === uid;
  }
  const clube = await clubeAtivo(motoclubeId);
  return Boolean(clube && clube.liderId === uid);
};
