import type {NextFunction, Request, Response} from "express";
import {ERRO_SEM_PERMISSAO, temPermissao} from "../lib/organizador";
import {usuarioRepository} from "../repositories";
import type {PermissaoOrganizador} from "../types/organizador";
import {responderErro} from "./errors";

/**
 * SPEC 080 — admin, ou organizador aprovado com a permissão.
 * Lê `users/{uid}` como `exigirAdmin`. Usar depois de `autenticar`.
 */
export const exigirPermissao = (permissao: PermissaoOrganizador) => async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!temPermissao(perfil, permissao)) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO});
      return;
    }
    next();
  } catch (error) {
    responderErro(res, error);
  }
};

/**
 * Editar/apagar: admin, ou quem criou enquanto ainda tem a permissão
 * (SPEC 080 Q5/Q15 — perder a permissão tira a edição, o conteúdo fica).
 */
export const podeGerenciarProprio = async (
  uid: string,
  criadorId: string,
  permissao: PermissaoOrganizador,
): Promise<boolean> => {
  const perfil = await usuarioRepository.buscarPorId(uid);
  if (perfil?.admin === true) return true;
  return criadorId === uid && temPermissao(perfil, permissao);
};
