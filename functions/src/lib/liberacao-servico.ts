import {localRepository, usuarioRepository} from "../repositories";
import {erroDe, log} from "./log";
import {notificarOrganizador} from "./notificacoes";
import {montarLiberacao} from "./liberacao";
import type {Liberacao} from "../types/liberacao";

/** SPEC 091 Q27 / SPEC 092 AM15 — liberação manual do painel completo. */

export const URL_ADMIN_LIBERACOES = "/admin/liberacoes";

export type FalhaLiberacao = {ok: false; status: number; erro: string};

export const liberarPessoa = async (
  adminUid: string,
  uid: string,
  ativo: boolean,
  ate: string | null,
): Promise<{ok: true; plano: Liberacao} | FalhaLiberacao> => {
  const usuario = await usuarioRepository.buscarPorId(uid);
  if (!usuario || !usuario.organizador) {
    return {ok: false, status: 404, erro: "Organizador não encontrado"};
  }
  const plano = montarLiberacao(adminUid, ativo, ate);
  await usuarioRepository.definirOrganizador(uid, {...usuario.organizador, plano});
  log.info("Liberacao", "Painel completo da pessoa", {adminUid, uid, ativo, ate});
  return {ok: true, plano};
};

export const liberarNegocio = async (
  adminUid: string,
  localId: string,
  ativo: boolean,
  ate: string | null,
): Promise<{ok: true; plano: Liberacao} | FalhaLiberacao> => {
  if (!(await localRepository.buscarPorId(localId))) {
    return {ok: false, status: 404, erro: "Negócio não encontrado"};
  }
  const plano = montarLiberacao(adminUid, ativo, ate);
  await localRepository.definirPlano(localId, plano);
  log.info("Liberacao", "Painel completo do negócio", {adminUid, localId, ativo, ate});
  return {ok: true, plano};
};

/** "Quero liberar": avisa os admins. Falha no aviso não derruba o pedido. */
export const pedirLiberacao = async (
  uid: string,
  alvo: {tipo: "pessoa"} | {tipo: "negocio"; id: string},
): Promise<{ok: true} | FalhaLiberacao> => {
  const pedinte = await usuarioRepository.buscarPorId(uid);
  if (!pedinte) return {ok: false, status: 404, erro: "Usuário não encontrado"};
  let rotulo = pedinte.organizador?.empresa ?? "";
  if (alvo.tipo === "negocio") {
    const achado = await localRepository.buscarComDono(alvo.id);
    if (!achado || achado.donoId !== uid) {
      return {ok: false, status: 403, erro: "Só o dono do negócio pede o painel completo"};
    }
    rotulo = achado.local.nome;
  } else if (!pedinte.organizador || pedinte.organizador.status !== "aprovado") {
    return {ok: false, status: 403, erro: "Só organizador aprovado pede o painel completo"};
  }
  try {
    const admins = (await usuarioRepository.listarAdmins()).filter((id) => id !== uid);
    await notificarOrganizador(admins, {
      title: "Pedido de painel completo",
      body: `${pedinte.nome?.trim() || "Alguém"} (${rotulo}) quer liberar o painel completo.`,
      url: URL_ADMIN_LIBERACOES,
      atorUid: uid,
    });
  } catch (error) {
    log.warn("Liberacao", "Falha ao avisar admins", {uid, ...erroDe(error)});
  }
  return {ok: true};
};
