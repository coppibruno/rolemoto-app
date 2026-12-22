import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {param} from "../lib/params";
import {
  decidirPedidoDono,
  nomeDoItem,
  resumoUsuarioPedido,
} from "../lib/pedido-dono-servico";
import {eventoRepository, pedidoDonoRepository, usuarioRepository} from "../repositories";
import type {PedidoDono, StatusPedidoDono} from "../types/pedido-dono";

/**
 * SPEC 091 AP6 — fila do admin para pedidos de dono. Só admin.
 *
 * GET /admin/pedidos-dono?status=pendente|aprovado|recusado
 * GET /admin/pedidos-dono/contagem      → {pendentes}
 * PUT /admin/pedidos-dono/:id           {aprovar: boolean, motivo?}
 */
export const adminPedidosDonoRouter = Router();

adminPedidosDonoRouter.use(autenticar);
adminPedidosDonoRouter.use(rateLimitAutenticado);
adminPedidosDonoRouter.use(exigirAdmin);

const LIMITE_FILA = 100;
const MAX_MOTIVO = 280;

const statusValido = (v: unknown): v is StatusPedidoDono =>
  v === "pendente" || v === "aprovado" || v === "recusado";

const montarItem = async (pedido: PedidoDono) => {
  const [usuario, itemNome] = await Promise.all([
    usuarioRepository.buscarPorId(pedido.usuarioId),
    nomeDoItem(pedido.tipo, pedido.itemId),
  ]);
  const evento = pedido.tipo === "evento" ?
    await eventoRepository.buscarPorId(pedido.itemId) :
    null;
  return {
    ...pedido,
    itemNome: itemNome ?? "(item removido)",
    usuario: resumoUsuarioPedido(usuario),
    organizador: usuario?.organizador ?
      {empresa: usuario.organizador.empresa, instagram: usuario.organizador.instagram} :
      null,
    // Prova do cartaz: o post do Instagram que anunciou o evento.
    prova: evento?.origemSugestao ?? null,
  };
};

adminPedidosDonoRouter.get("/", async (req: Request, res: Response) => {
  try {
    const status = req.query.status ?? "pendente";
    if (!statusValido(status)) {
      res.status(400).json({erro: "status inválido"});
      return;
    }
    const lista = await pedidoDonoRepository.listarPorStatus(status, LIMITE_FILA);
    res.json({itens: await Promise.all(lista.map(montarItem))});
  } catch (error) {
    responderErro(res, error);
  }
});

adminPedidosDonoRouter.get("/contagem", async (_req: Request, res: Response) => {
  try {
    res.json({pendentes: await pedidoDonoRepository.contarPendentes()});
  } catch (error) {
    responderErro(res, error);
  }
});

adminPedidosDonoRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const adminUid = req.usuario?.uid as string;
    const corpo = (req.body ?? {}) as {aprovar?: unknown; motivo?: unknown};
    if (typeof corpo.aprovar !== "boolean") {
      res.status(400).json({erro: "aprovar é obrigatório"});
      return;
    }
    const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim() : "";
    if (motivo.length > MAX_MOTIVO) {
      res.status(400).json({erro: `motivo até ${MAX_MOTIVO} caracteres`});
      return;
    }
    const resultado = await decidirPedidoDono(
      param(req, "id"),
      corpo.aprovar,
      adminUid,
      corpo.aprovar || !motivo ? null : motivo,
    );
    if (!resultado.ok) {
      res.status(resultado.status).json({erro: resultado.erro});
      return;
    }
    res.json(await montarItem(resultado.pedido));
  } catch (error) {
    responderErro(res, error);
  }
});
