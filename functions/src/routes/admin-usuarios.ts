import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {termoBusca} from "../lib/busca-piloto";
import {usuarioRepository} from "../repositories";
import type {Usuario} from "../types/usuario";

/**
 * Busca de pessoas para as telas de administração. Só admin.
 *
 * GET /admin/usuarios/buscar?q=   → busca por apelido ou nome
 */
export const adminUsuariosRouter = Router();

adminUsuariosRouter.use(autenticar);
adminUsuariosRouter.use(rateLimitAutenticado);

const ERRO_SEM_PERMISSAO = "Apenas administradores";

const exigirAdmin = async (req: Request, res: Response): Promise<string | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const perfil = await usuarioRepository.buscarPorId(uid);
  if (perfil?.admin !== true) {
    res.status(403).json({erro: ERRO_SEM_PERMISSAO});
    return null;
  }
  return uid;
};

const resumo = (u: Usuario) => ({
  uid: u.uid,
  nome: u.nome,
  apelido: u.apelido,
  fotoUrl: u.fotoUrl,
});

adminUsuariosRouter.get("/buscar", async (req: Request, res: Response) => {
  try {
    if (!(await exigirAdmin(req, res))) return;
    const q = typeof req.query.q === "string" ? req.query.q : "";
    // Mesmo termo normalizado da busca de pilotos (minúsculas, sem acento).
    const termo = termoBusca(q);
    if (!termo) {
      res.json({itens: []});
      return;
    }
    const pessoas = await usuarioRepository.buscarPorPrefixo(termo);
    const completos = await usuarioRepository.buscarPorIds(
      pessoas.map((p) => p.uid),
    );
    res.json({itens: completos.map(resumo)});
  } catch (error) {
    responderErro(res, error);
  }
});
