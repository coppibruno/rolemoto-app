import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {log} from "../lib/log";
import {estaNoParBloqueado, omitirBloqueados} from "../lib/moderacao";
import {
  decidirPedido,
  decidirRelacao,
  encerrarVinculo,
  ERRO_MOCHILINHA_JA_VINCULADA,
  ERRO_PEDIDO_DECIDIDO,
  ERRO_VINCULO_AUSENTE,
  outroLado,
  papelNoVinculo,
  proporRelacao,
  STATUS_VIVOS,
  tipoContaDe,
  validarPedido,
  type Falha,
  type Transicao,
} from "../lib/vinculo-mochilinha";
import {avisarVinculo, parceiroDe} from "../lib/vinculo-mochilinha-publico";
import {
  bloqueioRepository,
  usuarioRepository,
  vinculoMochilinhaRepository,
} from "../repositories";
import type {Usuario} from "../types/usuario";
import type {
  PapelVinculo,
  VinculoMochilinha,
  VinculoMochilinhaItem,
} from "../types/vinculo-mochilinha";

/**
 * Vínculo mochilinha ↔ piloto (SPEC 070). Uid só do token.
 * Quem não é parte do vínculo recebe 404.
 *
 * POST   /mochilinha/vinculos              { pilotoId, relacao }  (mochilinha)
 * GET    /mochilinha/vinculos              meus pendentes e ativos
 * PATCH  /mochilinha/vinculos/:id          { acao: aceitar|recusar }  (piloto)
 * POST   /mochilinha/vinculos/:id/relacao  { relacao }  (qualquer lado)
 * PATCH  /mochilinha/vinculos/:id/relacao  { acao: aceitar|recusar }  (parte oposta)
 * DELETE /mochilinha/vinculos/:id          encerra (qualquer lado)
 */
export const mochilinhaRouter = Router();

mochilinhaRouter.use(autenticar);
mochilinhaRouter.use(rateLimitAutenticado);

const corpo = (req: Request): Record<string, unknown> =>
  req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};

const lerId = (req: Request): string =>
  typeof req.params.id === "string" ? req.params.id.trim() : "";

const paraItem = (
  vinculo: VinculoMochilinha,
  uid: string,
  outro: Usuario | undefined,
): VinculoMochilinhaItem => {
  const outroUid = outroLado(vinculo, uid) as string;
  return {
    id: vinculo.id,
    papel: papelNoVinculo(vinculo, uid) as PapelVinculo,
    status: vinculo.status,
    relacao: vinculo.relacao,
    relacaoPendente: vinculo.relacaoPendente,
    parceiro: parceiroDe(outroUid, outro),
    aceitoEm: vinculo.aceitoEm,
    createdAt: vinculo.createdAt,
    updatedAt: vinculo.updatedAt,
  };
};

const itemCom = async (
  vinculo: VinculoMochilinha,
  uid: string,
): Promise<VinculoMochilinhaItem> => {
  const outroUid = outroLado(vinculo, uid) as string;
  const outro = await usuarioRepository.buscarPorId(outroUid);
  return paraItem(vinculo, uid, outro ?? undefined);
};

const responderFalha = (res: Response, falha: Falha): void => {
  res.status(falha.status).json({erro: falha.erro});
};

/** Carrega o vínculo e garante que o uid é parte dele (senão 404). */
const carregarDoUsuario = async (
  req: Request,
  res: Response,
): Promise<{uid: string; vinculo: VinculoMochilinha} | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const vinculo = await vinculoMochilinhaRepository.buscarPorId(lerId(req));
  if (!vinculo || !papelNoVinculo(vinculo, uid)) {
    res.status(404).json({erro: ERRO_VINCULO_AUSENTE});
    return null;
  }
  return {uid, vinculo};
};

/** Grava a transição, avisa a outra parte e responde o item atualizado. */
const aplicar = async (
  res: Response,
  uid: string,
  vinculo: VinculoMochilinha,
  transicao: Transicao,
): Promise<void> => {
  const atualizado = await vinculoMochilinhaRepository.atualizar(
    vinculo.id,
    transicao.patch,
    transicao.statusEsperado,
  );
  if (!atualizado) {
    res.status(409).json({erro: "o vínculo mudou; atualize a tela"});
    return;
  }
  await avisarVinculo(
    transicao.destinatario,
    transicao.subtipo,
    uid,
    transicao.patch.relacaoPendente?.relacao ?? atualizado.relacao,
  );
  log.info("Mochilinha", "Vínculo atualizado", {
    uid,
    vinculoId: vinculo.id,
    subtipo: transicao.subtipo,
  });
  res.json(await itemCom(atualizado, uid));
};

mochilinhaRouter.post("/vinculos", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const body = corpo(req);
    const pilotoId = typeof body.pilotoId === "string" ? body.pilotoId.trim() : "";

    const [eu, piloto, bloqueados, vinculos] = await Promise.all([
      usuarioRepository.buscarPorId(uid),
      pilotoId && pilotoId !== uid && !pilotoId.includes("/") ?
        usuarioRepository.buscarPorId(pilotoId) :
        Promise.resolve(null),
      bloqueioRepository.setDoPar(uid),
      vinculoMochilinhaRepository.listarPorMochilinha(uid),
    ]);
    if (!eu) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }

    const validacao = validarPedido({
      mochilinhaUid: uid,
      tipoContaMochilinha: tipoContaDe(eu.tipoConta),
      pilotoUid: pilotoId,
      tipoContaPiloto: piloto ? tipoContaDe(piloto.tipoConta) : null,
      bloqueado: estaNoParBloqueado(bloqueados, pilotoId),
      relacao: body.relacao,
      vinculosDaMochilinha: vinculos,
      agora: new Date(),
    });
    if (!validacao.ok) {
      responderFalha(res, validacao);
      return;
    }

    const criado = await vinculoMochilinhaRepository.criar({
      mochilinhaId: uid,
      pilotoId,
      relacao: validacao.relacao,
    });
    await avisarVinculo(pilotoId, "pedido", uid, criado.relacao, apelidoExibicao(eu));
    log.info("Mochilinha", "Pedido de vínculo", {uid, pilotoId, vinculoId: criado.id});
    res.status(201).json(paraItem(criado, uid, piloto ?? undefined));
  } catch (error) {
    responderErro(res, error);
  }
});

mochilinhaRouter.get("/vinculos", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const [vinculos, bloqueados] = await Promise.all([
      vinculoMochilinhaRepository.listarPorUsuario(uid, [...STATUS_VIVOS]),
      bloqueioRepository.setDoPar(uid),
    ]);
    const visiveis = omitirBloqueados(
      vinculos,
      bloqueados,
      (v) => outroLado(v, uid) ?? "",
    );
    const usuarios = await usuarioRepository.buscarPorIds(
      visiveis.map((v) => outroLado(v, uid) as string),
    );
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const itens = visiveis.map((v) =>
      paraItem(v, uid, porUid.get(outroLado(v, uid) as string)),
    );
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

mochilinhaRouter.patch("/vinculos/:id", async (req: Request, res: Response) => {
  try {
    const carregado = await carregarDoUsuario(req, res);
    if (!carregado) {
      return;
    }
    const {uid, vinculo} = carregado;
    const agora = new Date().toISOString();
    const transicao = decidirPedido(vinculo, uid, corpo(req).acao, agora);
    if (!transicao.ok) {
      responderFalha(res, transicao);
      return;
    }

    if (transicao.subtipo !== "aceito") {
      await aplicar(res, uid, vinculo, transicao);
      return;
    }

    const bloqueados = await bloqueioRepository.setDoPar(uid);
    if (estaNoParBloqueado(bloqueados, vinculo.mochilinhaId)) {
      res.status(404).json({erro: ERRO_VINCULO_AUSENTE});
      return;
    }
    const aceite = await vinculoMochilinhaRepository.aceitar(vinculo.id, agora);
    if (!aceite.ok) {
      if (aceite.motivo === "ausente") {
        res.status(404).json({erro: ERRO_VINCULO_AUSENTE});
        return;
      }
      res.status(409).json({
        erro: aceite.motivo === "ja_ativo" ?
          ERRO_MOCHILINHA_JA_VINCULADA :
          ERRO_PEDIDO_DECIDIDO,
      });
      return;
    }
    await avisarVinculo(vinculo.mochilinhaId, "aceito", uid, aceite.vinculo.relacao);
    log.info("Mochilinha", "Vínculo aceito", {
      uid,
      vinculoId: vinculo.id,
      pendentesEncerrados: aceite.encerrados.length,
    });
    res.json(await itemCom(aceite.vinculo, uid));
  } catch (error) {
    responderErro(res, error);
  }
});

mochilinhaRouter.post("/vinculos/:id/relacao", async (req: Request, res: Response) => {
  try {
    const carregado = await carregarDoUsuario(req, res);
    if (!carregado) {
      return;
    }
    const {uid, vinculo} = carregado;
    const transicao = proporRelacao(vinculo, uid, corpo(req).relacao);
    if (!transicao.ok) {
      responderFalha(res, transicao);
      return;
    }
    await aplicar(res, uid, vinculo, transicao);
  } catch (error) {
    responderErro(res, error);
  }
});

mochilinhaRouter.patch("/vinculos/:id/relacao", async (req: Request, res: Response) => {
  try {
    const carregado = await carregarDoUsuario(req, res);
    if (!carregado) {
      return;
    }
    const {uid, vinculo} = carregado;
    const transicao = decidirRelacao(vinculo, uid, corpo(req).acao);
    if (!transicao.ok) {
      responderFalha(res, transicao);
      return;
    }
    await aplicar(res, uid, vinculo, transicao);
  } catch (error) {
    responderErro(res, error);
  }
});

mochilinhaRouter.delete("/vinculos/:id", async (req: Request, res: Response) => {
  try {
    const carregado = await carregarDoUsuario(req, res);
    if (!carregado) {
      return;
    }
    const {uid, vinculo} = carregado;
    const transicao = encerrarVinculo(vinculo, uid, new Date().toISOString());
    if (!transicao.ok) {
      responderFalha(res, transicao);
      return;
    }
    const atualizado = await vinculoMochilinhaRepository.atualizar(
      vinculo.id,
      transicao.patch,
      transicao.statusEsperado,
    );
    if (!atualizado) {
      res.status(409).json({erro: "o vínculo mudou; atualize a tela"});
      return;
    }
    await avisarVinculo(transicao.destinatario, "encerrado", uid, vinculo.relacao);
    log.info("Mochilinha", "Vínculo encerrado", {uid, vinculoId: vinculo.id});
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
