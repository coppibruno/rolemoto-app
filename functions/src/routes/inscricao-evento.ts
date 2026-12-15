import {Router, Request, Response} from "express";
import {responderErro} from "../middleware/errors";
import {log} from "../lib/log";
import {registrarAtividade, removerAtividade} from "../lib/atividade-gancho";
import {agendarLembreteEvento, cancelarLembreteEvento} from "../lib/lembretes";
import {param} from "../lib/params";
import {apelidoExibicao} from "../lib/apelido";
import {
  ERRO_CLUBE_SEM_LIDER,
  erroSoMembros,
  acaoDeEntrada,
  aprovadorDoEvento,
} from "../lib/participacao-evento";
import {notificarPedidoEvento, notificarRespostaEvento} from "../lib/notificacoes";
import {
  eventoRepository,
  motoclubeRepository,
  pedidoEventoRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import {clubesDoUsuario} from "../lib/motoclube";

/**
 * REST de inscrição em evento (coleção `usersevento`).
 *
 * GET    /eventos/:id/inscricao
 * POST   /eventos/:id/inscricao
 * DELETE /eventos/:id/inscricao  (também cancela um pedido pendente)
 * GET    /eventos/:id/pedidos     (quem aprova: criador do fechado / líder do clube)
 * PATCH  /eventos/:id/pedidos/:uid {decisao: "aceitar" | "recusar"}
 *
 * POST em evento fechado ou "membros + pedidos" por quem é de fora cria um
 * pedido (202 {pedido}); em "só membros", quem é de fora recebe 403.
 */
export const ERRO_PEDIDO_RECUSADO = "O organizador recusou seu pedido para este evento";
export const inscricaoEventoRouter = Router();

const idInscricao = (usuarioId: string, eventoId: string): string =>
  `${usuarioId}_${eventoId}`;

const uidAutenticado = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

/** Cria a inscrição (lembrete + atividade). Usada na entrada direta e no aceite. */
const inscrever = async (evento: Evento, uid: string) => {
  const criado = await usuarioEventoRepository.criar({
    usuarioId: uid,
    eventoId: evento.id,
    criadorId: evento.criadorId,
  });
  await agendarLembreteEvento(
    {eventoId: evento.id, userId: uid, titulo: evento.titulo},
    evento.dataHoraAbertura,
  );
  await registrarAtividade({
    tipo: "inscricao_evento",
    partes: [uid, evento.id],
    autorId: uid,
    alvoTipo: "evento",
    alvoId: evento.id,
    refId: criado.id,
    createdAt: criado.createdAt,
  });
  return criado;
};

const liderAtualDe = async (evento: Evento): Promise<{lider: string | null; sigla: string}> => {
  if (!evento.motoclubeId) return {lider: null, sigla: ""};
  const clube = await motoclubeRepository.buscarPorId(evento.motoclubeId);
  return {
    lider: clube && clube.status === "ativo" ? clube.liderId : null,
    sigla: clube?.sigla ?? "",
  };
};

/** Evento ainda aceita inscrição se now <= (encerramento ?? abertura). */
export const eventoAindaAberto = (evento: Evento): boolean => {
  const limiteIso = evento.dataHoraEncerramento ?? evento.dataHoraAbertura;
  return Date.parse(limiteIso) >= Date.now();
};

inscricaoEventoRouter.get(
  "/:id/inscricao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const eventoId = param(req, "id");
      const inscricao = await usuarioEventoRepository.buscarPorUsuarioEEvento(
        uid,
        eventoId,
      );
      if (!inscricao) {
        res.status(404).json({erro: "Inscrição não encontrada"});
        return;
      }
      res.json(inscricao);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

inscricaoEventoRouter.post(
  "/:id/inscricao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const eventoId = param(req, "id");
      const evento = await eventoRepository.buscarPorId(eventoId);
      if (!evento) {
        res.status(404).json({erro: "Evento não encontrado"});
        return;
      }
      if (evento.cancelada) {
        res.status(400).json({erro: "esta data foi cancelada"});
        return;
      }
      if (!eventoAindaAberto(evento)) {
        res.status(400).json({erro: "este evento já encerrou"});
        return;
      }

      const existente = await usuarioEventoRepository.buscarPorUsuarioEEvento(
        uid,
        eventoId,
      );
      if (existente) {
        res.json(existente);
        return;
      }

      if (evento.participacao !== "aberto") {
        const perfil = await usuarioRepository.buscarPorId(uid);
        const acao = acaoDeEntrada(evento, uid, clubesDoUsuario(perfil));
        const {lider, sigla} = await liderAtualDe(evento);
        if (acao === "bloqueado") {
          res.status(403).json({erro: erroSoMembros(sigla)});
          return;
        }
        if (acao === "pedir") {
          const pedido = await pedidoEventoRepository.buscar(uid, eventoId);
          if (pedido?.status === "recusado") {
            res.status(409).json({erro: ERRO_PEDIDO_RECUSADO});
            return;
          }
          if (pedido) {
            res.status(202).json({pedido});
            return;
          }
          const aprovador = aprovadorDoEvento(evento, lider);
          if (!aprovador) {
            res.status(409).json({erro: ERRO_CLUBE_SEM_LIDER});
            return;
          }
          const novo = await pedidoEventoRepository.criarPendente(uid, eventoId);
          await notificarPedidoEvento(aprovador, eventoId, evento.titulo, uid);
          log.info("InscricaoEvento", "Pedido de participação", {eventoId, usuarioId: uid});
          res.status(202).json({pedido: novo});
          return;
        }
      }

      const criado = await inscrever(evento, uid);
      log.info("InscricaoEvento", "Inscrição criada", {
        eventoId,
        usuarioId: uid,
        criadorId: evento.criadorId,
      });
      res.status(201).json(criado);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

inscricaoEventoRouter.delete(
  "/:id/inscricao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const eventoId = param(req, "id");
      const evento = await eventoRepository.buscarPorId(eventoId);
      const pedido = await pedidoEventoRepository.buscar(uid, eventoId);
      if (pedido?.status === "pendente") {
        await pedidoEventoRepository.remover(uid, eventoId);
      }
      await usuarioEventoRepository.remover(idInscricao(uid, eventoId));
      await removerAtividade("inscricao_evento", [uid, eventoId]);
      if (evento && evento.criadorId !== uid) {
        await cancelarLembreteEvento(eventoId, uid, evento.dataHoraAbertura);
      }
      log.info("InscricaoEvento", "Inscrição removida", {
        eventoId,
        usuarioId: uid,
      });
      res.status(204).send();
    } catch (error) {
      responderErro(res, error);
    }
  },
);

/** Responde 401/404/403 e devolve `null` quando quem chama não aprova este evento. */
const exigirAprovador = async (req: Request, res: Response): Promise<Evento | null> => {
  const uid = uidAutenticado(req, res);
  if (!uid) return null;
  const evento = await eventoRepository.buscarPorId(param(req, "id"));
  if (!evento) {
    res.status(404).json({erro: "Evento não encontrado"});
    return null;
  }
  const {lider} = await liderAtualDe(evento);
  if (aprovadorDoEvento(evento, lider) !== uid) {
    res.status(403).json({erro: "Só quem organiza aprova os pedidos deste evento"});
    return null;
  }
  return evento;
};

inscricaoEventoRouter.get(
  "/:id/pedidos",
  async (req: Request, res: Response) => {
    try {
      const evento = await exigirAprovador(req, res);
      if (!evento) return;
      const pedidos = await pedidoEventoRepository.listarPendentes(evento.id);
      const usuarios = await usuarioRepository.buscarPorIds(pedidos.map((p) => p.usuarioId));
      const porUid = new Map(usuarios.map((u) => [u.uid, u]));
      res.json({
        itens: pedidos.map((p) => {
          const u = porUid.get(p.usuarioId);
          return {
            uid: p.usuarioId,
            nome: u?.nome ?? "Piloto",
            apelido: u ? apelidoExibicao(u) : "piloto",
            fotoUrl: u?.fotoUrl ?? "",
            moto: u?.moto ?? "",
            motoclube: u?.motoclube ?
              {sigla: u.motoclube.sigla, brasaoUrl: u.motoclube.brasaoUrl} :
              null,
            pedidoEm: p.createdAt,
          };
        }),
      });
    } catch (error) {
      responderErro(res, error);
    }
  },
);

inscricaoEventoRouter.patch(
  "/:id/pedidos/:uid",
  async (req: Request, res: Response) => {
    try {
      const evento = await exigirAprovador(req, res);
      if (!evento) return;
      const alvo = param(req, "uid");
      const decisao = (req.body as {decisao?: unknown} | undefined)?.decisao;
      if (decisao !== "aceitar" && decisao !== "recusar") {
        res.status(400).json({erro: "decisao inválida"});
        return;
      }
      const pedido = await pedidoEventoRepository.buscar(alvo, evento.id);
      if (!pedido || pedido.status !== "pendente") {
        res.status(404).json({erro: "Pedido não encontrado"});
        return;
      }
      if (decisao === "aceitar") {
        const existente = await usuarioEventoRepository.buscarPorUsuarioEEvento(alvo, evento.id);
        if (!existente) await inscrever(evento, alvo);
        await pedidoEventoRepository.remover(alvo, evento.id);
      } else {
        await pedidoEventoRepository.recusar(alvo, evento.id);
      }
      await notificarRespostaEvento(alvo, evento.id, evento.titulo, decisao === "aceitar");
      log.info("InscricaoEvento", "Pedido decidido", {
        eventoId: evento.id,
        usuarioId: alvo,
        decisao,
      });
      res.json({decisao});
    } catch (error) {
      responderErro(res, error);
    }
  },
);
