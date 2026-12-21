import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {param} from "../lib/params";
import {
  TIPOS_RANKING_PUBLICO,
  desbravadoDaPessoa,
  montarRankingPublico,
  type TipoRankingPublico,
} from "../lib/ranking-publico";

/**
 * GET /ranking-publico?tipo=km|paises|cidades — top 50 de todos os usuários.
 * GET /ranking-publico/pessoa/:uid — onde a pessoa já rodou (áreas, sem traçado).
 */
export const rankingPublicoRouter = Router();

rankingPublicoRouter.use(autenticar);
rankingPublicoRouter.use(rateLimitAutenticado);

rankingPublicoRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const tipo = String(req.query.tipo ?? "km") as TipoRankingPublico;
    if (!TIPOS_RANKING_PUBLICO.includes(tipo)) {
      res.status(400).json({erro: "tipo deve ser km, paises ou cidades"});
      return;
    }
    res.json(await montarRankingPublico(uid, tipo));
  } catch (error) {
    responderErro(res, error);
  }
});

rankingPublicoRouter.get("/pessoa/:uid", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const pessoa = await desbravadoDaPessoa(uid, param(req, "uid"));
    if (!pessoa) {
      res.status(404).json({erro: "Pessoa não encontrada"});
      return;
    }
    res.json(pessoa);
  } catch (error) {
    responderErro(res, error);
  }
});
