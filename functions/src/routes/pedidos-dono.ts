import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {criarPedidoDono} from "../lib/pedido-dono-servico";

/**
 * SPEC 091 AP6/AP7 — pedido de dono de negócio ou evento e pedido de endereço.
 *
 * POST /pedidos-dono   {tipo: local|servico|evento|endereco, itemId, dados?}
 */
export const pedidosDonoRouter = Router();

pedidosDonoRouter.use(autenticar);
pedidosDonoRouter.use(rateLimitAutenticado);

pedidosDonoRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const resultado = await criarPedidoDono(uid, req.body);
    if (!resultado.ok) {
      res.status(resultado.status).json({erro: resultado.erro});
      return;
    }
    res.status(201).json({id: resultado.pedido.id, status: resultado.pedido.status});
  } catch (error) {
    responderErro(res, error);
  }
});
