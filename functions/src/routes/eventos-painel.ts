import {Router, Request, Response} from "express";
import {responderErro} from "../middleware/errors";
import {liberacaoVigente} from "../lib/liberacao";
import {
  METRICAS_EVENTO_DESDE_YMD,
  chaveControleMetrica,
  convitesAceitos,
  ehTipoMetricaEvento,
  inscritosPorDia,
  montarPainelEvento,
} from "../lib/metricas-evento";
import {ERRO_GERENCIAR_EVENTO, podeGerenciarEvento} from "../lib/permissao-evento";
import {param} from "../lib/params";
import {ymdSaoPaulo} from "../lib/quando";
import {
  conviteEventoRepository,
  contadorDiarioRepository,
  eventoRepository,
  pedidoEventoRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";

/**
 * SPEC 091 AP13 — métricas e painel do organizador.
 *
 * POST /eventos/:id/metrica   {tipo}   (logado: 1 por pessoa, tipo e dia)
 * GET  /eventos/:id/painel             (quem gerencia o evento)
 */
export const eventosPainelRouter = Router();

eventosPainelRouter.post("/:id/metrica", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const tipo = (req.body as {tipo?: unknown} | undefined)?.tipo;
    if (!ehTipoMetricaEvento(tipo)) {
      res.status(400).json({erro: "tipo inválido"});
      return;
    }
    const id = param(req, "id");
    const evento = await eventoRepository.buscarPorId(id);
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    // Quem gerencia o evento não conta (o painel é do público).
    if (await podeGerenciarEvento(
      uid, evento.motoclubeId, evento.criadorId, evento.organizadorId,
    )) {
      res.status(204).send();
      return;
    }
    const ymd = ymdSaoPaulo(new Date());
    await contadorDiarioRepository.registrar(
      {colecao: "eventos", id},
      tipo,
      ymd,
      chaveControleMetrica(uid, tipo, id, ymd),
    );
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

eventosPainelRouter.get("/:id/painel", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const id = param(req, "id");
    const evento = await eventoRepository.buscarPorId(id);
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    if (!(await podeGerenciarEvento(
      uid, evento.motoclubeId, evento.criadorId, evento.organizadorId,
    ))) {
      res.status(403).json({erro: ERRO_GERENCIAR_EVENTO});
      return;
    }
    const [perfil, vinculos, convites, pendentes, dias] = await Promise.all([
      usuarioRepository.buscarPorId(uid),
      usuarioEventoRepository.listarPorEvento(id),
      conviteEventoRepository.resumoDoEvento(id),
      pedidoEventoRepository.listarPendentes(id),
      contadorDiarioRepository.listar({colecao: "eventos", id}, METRICAS_EVENTO_DESDE_YMD),
    ]);
    const admin = perfil?.admin === true;
    const organizadorId = evento.organizadorId ?? evento.criadorId;
    const organizador = admin && organizadorId && organizadorId !== uid ?
      await usuarioRepository.buscarPorId(organizadorId) :
      perfil;
    const liberado = liberacaoVigente(organizador?.organizador?.plano);
    const painel = montarPainelEvento({
      evento: {id: evento.id, titulo: evento.titulo, dataHoraAbertura: evento.dataHoraAbertura},
      inscritosPorDia: inscritosPorDia(vinculos.map((v) => v.createdAt)),
      totalInscritos: vinculos.length,
      pendentes: pendentes.length,
      convites: {
        enviados: convites.enviados,
        aceitos: convitesAceitos(convites.convidadoIds, vinculos.map((v) => v.usuarioId)),
      },
      avaliacoes: {nota: evento.notaMedia, total: evento.totalAvaliacoes},
      albuns: evento.albuns.length,
      dias,
      completo: admin || liberado,
    });
    res.json({...painel, ...(admin ? {visaoAdmin: {liberado}} : {})});
  } catch (error) {
    responderErro(res, error);
  }
});
