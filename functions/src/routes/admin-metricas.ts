import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {carregarMetricasApp, periodoMetricasDe} from "../lib/metricas-app";

/**
 * Painel de métricas do app. Só admin.
 *
 * GET /admin/metricas?dias=7|30|90 → resumo + série diária
 */
export const adminMetricasRouter = Router();

adminMetricasRouter.use(autenticar);
adminMetricasRouter.use(rateLimitAutenticado);
adminMetricasRouter.use(exigirAdmin);

adminMetricasRouter.get("/", async (req: Request, res: Response) => {
  try {
    const dias = periodoMetricasDe(req.query.dias);
    res.json(await carregarMetricasApp(dias));
  } catch (error) {
    responderErro(res, error);
  }
});
