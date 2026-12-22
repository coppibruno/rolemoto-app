import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {lerCorpoLiberacao, liberacaoVigente} from "../lib/liberacao";
import {liberarNegocio, liberarPessoa} from "../lib/liberacao-servico";
import {param} from "../lib/params";
import {localRepository, usuarioRepository} from "../repositories";

/**
 * SPEC 091 Q27 / SPEC 092 AM15 — liberação manual do painel completo. Só admin.
 *
 * GET /admin/liberacoes                    → {pessoas, negocios} com painel liberado
 * PUT /admin/liberacoes/pessoa/:uid        {ativo, ate?}
 * PUT /admin/liberacoes/negocio/:id        {ativo, ate?}
 */
export const adminLiberacoesRouter = Router();

adminLiberacoesRouter.use(autenticar);
adminLiberacoesRouter.use(rateLimitAutenticado);
adminLiberacoesRouter.use(exigirAdmin);

adminLiberacoesRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const [aprovados, negocios] = await Promise.all([
      usuarioRepository.listarOrganizadores("aprovado"),
      localRepository.listarComPlano(),
    ]);
    const agora = new Date();
    res.json({
      pessoas: aprovados
        .filter((u) => u.organizador?.plano?.ativo === true)
        .map((u) => ({
          uid: u.uid,
          nome: u.nome,
          apelido: apelidoExibicao(u),
          empresa: u.organizador?.empresa ?? "",
          plano: u.organizador?.plano ?? null,
          vigente: liberacaoVigente(u.organizador?.plano, agora),
        })),
      negocios: negocios.map((n) => ({
        id: n.id,
        nome: n.nome,
        tipo: n.tipo,
        plano: n.plano,
        vigente: liberacaoVigente(n.plano, agora),
      })),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

adminLiberacoesRouter.put("/pessoa/:uid", async (req: Request, res: Response) => {
  try {
    const corpo = lerCorpoLiberacao(req.body);
    if (!corpo.ok) {
      res.status(400).json({erro: corpo.erro});
      return;
    }
    const r = await liberarPessoa(
      req.usuario?.uid as string,
      param(req, "uid"),
      corpo.ativo,
      corpo.ate,
    );
    if (!r.ok) {
      res.status(r.status).json({erro: r.erro});
      return;
    }
    res.json({plano: r.plano});
  } catch (error) {
    responderErro(res, error);
  }
});

adminLiberacoesRouter.put("/negocio/:id", async (req: Request, res: Response) => {
  try {
    const corpo = lerCorpoLiberacao(req.body);
    if (!corpo.ok) {
      res.status(400).json({erro: corpo.erro});
      return;
    }
    const r = await liberarNegocio(
      req.usuario?.uid as string,
      param(req, "id"),
      corpo.ativo,
      corpo.ate,
    );
    if (!r.ok) {
      res.status(r.status).json({erro: r.erro});
      return;
    }
    res.json({plano: r.plano});
  } catch (error) {
    responderErro(res, error);
  }
});
