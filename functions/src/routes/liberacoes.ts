import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {pedirLiberacao} from "../lib/liberacao-servico";

/**
 * SPEC 091 Q27 / SPEC 092 AM15 — "Quero liberar": avisa os admins.
 *
 * POST /liberacoes/pedido   {tipo: "pessoa"} | {tipo: "negocio", id}
 */
export const liberacoesRouter = Router();

liberacoesRouter.use(autenticar);
liberacoesRouter.use(rateLimitAutenticado);

liberacoesRouter.post("/pedido", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const corpo = (req.body && typeof req.body === "object" ? req.body : {}) as
      Record<string, unknown>;
    const alvo = corpo.tipo === "negocio" && typeof corpo.id === "string" && corpo.id ?
      {tipo: "negocio" as const, id: corpo.id} :
      corpo.tipo === "pessoa" ? {tipo: "pessoa" as const} : null;
    if (!alvo) {
      res.status(400).json({erro: "tipo inválido"});
      return;
    }
    const r = await pedirLiberacao(uid, alvo);
    if (!r.ok) {
      res.status(r.status).json({erro: r.erro});
      return;
    }
    res.status(202).json({ok: true});
  } catch (error) {
    responderErro(res, error);
  }
});
