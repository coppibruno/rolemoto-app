import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {log} from "../lib/log";
import {param} from "../lib/params";
import {termoBusca} from "../lib/busca-piloto";
import {usuarioRepository} from "../repositories";
import type {Usuario} from "../types/usuario";

/**
 * SPEC 076 (CR6) — verificação para localização ao vivo. Só admin.
 *
 * GET /admin/usuarios/localizacao-ao-vivo         → verificados
 * GET /admin/usuarios/buscar?q=                   → busca por apelido ou nome
 * PUT /admin/usuarios/:uid/localizacao-ao-vivo    → {ativo}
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
  verificado: u.verificadoLocalizacaoAoVivo === true,
  verificadoEm: u.verificadoLocalizacaoAoVivoEm ?? null,
});

adminUsuariosRouter.get(
  "/localizacao-ao-vivo",
  async (req: Request, res: Response) => {
    try {
      if (!(await exigirAdmin(req, res))) return;
      const lista = await usuarioRepository.listarVerificadosLocalizacao();
      res.json({itens: lista.map(resumo)});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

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

adminUsuariosRouter.put(
  "/:uid/localizacao-ao-vivo",
  async (req: Request, res: Response) => {
    try {
      const adminUid = await exigirAdmin(req, res);
      if (!adminUid) return;
      const ativo = (req.body ?? {}).ativo;
      if (typeof ativo !== "boolean") {
        res.status(400).json({erro: "ativo é obrigatório"});
        return;
      }
      const alvo = param(req, "uid");
      const atualizado = await usuarioRepository.definirVerificadoLocalizacao(
        alvo,
        ativo,
        adminUid,
      );
      if (!atualizado) {
        res.status(404).json({erro: "Usuário não encontrado"});
        return;
      }
      log.info("Moderacao", "Verificação de localização ao vivo alterada", {
        adminUid,
        alvo,
        ativo,
      });
      res.json(resumo(atualizado));
    } catch (error) {
      responderErro(res, error);
    }
  },
);
