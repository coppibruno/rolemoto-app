import {Router, Request, Response} from "express";
import {cargaInicialFeed, registrarRolesRealizados} from "../lib/atividade-jobs";
import {cronSecretConfere} from "../lib/cron-secret";
import {enviarResumosSemanais} from "../lib/resumo-semanal-negocio";
import {gerarHorizonteAtivas} from "../lib/serie-evento-operacao";
import {expirarStoriesLote} from "../lib/story-local";
import {responderErro} from "../middleware/errors";
import {solicitacaoClubeRepository} from "../repositories";
import {responderBuscaSugestoes} from "./sugestoes-locais";
import {responderBuscaEventos} from "./sugestoes-eventos";

/**
 * Limpeza diária. Cloud Scheduler 04:00 America/Sao_Paulo:
 * POST {FUNCTIONS_BASE_URL}/interno/stories/expirar
 * Header X-Cron-Secret = STORIES_CRON_SECRET
 *
 * Sem o header certo a rota responde 404. O emulator não dispara o Scheduler;
 * o GET de stories já esconde o que expirou.
 */
export const internoRouter = Router();

internoRouter.post("/stories/expirar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    const apagados = await expirarStoriesLote();
    res.json({apagados});
  } catch (error) {
    responderErro(res, error);
  }
});

internoRouter.post("/sugestoes-locais/buscar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  await responderBuscaSugestoes(res);
});

/**
 * Empurra o horizonte das séries ativas. Cloud Scheduler 06:10 America/Sao_Paulo:
 * POST {FUNCTIONS_BASE_URL}/interno/series-evento/gerar
 * Header X-Cron-Secret = STORIES_CRON_SECRET
 */
internoRouter.post("/series-evento/gerar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    const resultado = await gerarHorizonteAtivas();
    res.json(resultado);
  } catch (error) {
    responderErro(res, error);
  }
});

internoRouter.post("/sugestoes-eventos/buscar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  await responderBuscaEventos(res);
});

/**
 * Rolê realizado no Início. Cloud Scheduler de hora em hora:
 * POST {FUNCTIONS_BASE_URL}/interno/feed/roles-realizados
 */
internoRouter.post("/feed/roles-realizados", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    res.json(await registrarRolesRealizados());
  } catch (error) {
    responderErro(res, error);
  }
});

/** Carga dos últimos 30 dias, uma vez no deploy do Início. Pode repetir. */
internoRouter.post("/feed/carga", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    res.json(await cargaInicialFeed());
  } catch (error) {
    responderErro(res, error);
  }
});

/**
 * SPEC 086 — solicitações de entrada vencidas (30 dias) viram `expirada`.
 * Cloud Scheduler diário: POST {FUNCTIONS_BASE_URL}/interno/clubes/solicitacoes/expirar
 */
internoRouter.post("/clubes/solicitacoes/expirar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    res.json({expiradas: await solicitacaoClubeRepository.expirarVencidas(new Date())});
  } catch (error) {
    responderErro(res, error);
  }
});

/**
 * SPEC 092 AM15 — resumo semanal do painel do negócio (assinantes).
 * Cloud Scheduler, segunda 09:00: POST {FUNCTIONS_BASE_URL}/interno/negocios/resumo-semanal
 */
internoRouter.post("/negocios/resumo-semanal", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    res.json(await enviarResumosSemanais());
  } catch (error) {
    responderErro(res, error);
  }
});
