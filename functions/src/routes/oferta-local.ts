import {Router, Request, Response} from "express";
import {apelidoExibicao} from "../lib/apelido";
import {papelNoLocal, soltarDono} from "../lib/dono-local";
import {liberacaoVigente} from "../lib/liberacao";
import {chaveControleMetrica} from "../lib/metricas-evento";
import {TIPO_VISITA} from "../lib/painel-negocio";
import {carregarPainelNegocio} from "../lib/painel-negocio-carga";
import {log} from "../lib/log";
import {
  LIMITE_OFERTAS_POR_LOCAL,
  inicioSemanaSaoPaulo,
  ofertaVigente,
  paraOfertaCliente,
  rotuloOferta,
  validarOferta,
} from "../lib/oferta-local";
import {param} from "../lib/params";
import {tipoDoDocumento} from "../lib/tipo-local";
import {situacaoUso} from "../lib/limite-uso-oferta";
import {somarDiasYmd, ymdSaoPaulo} from "../lib/quando";
import {responderErro} from "../middleware/errors";
import {
  contadorDiarioRepository,
  localRepository,
  ofertaLocalRepository,
  usuarioLocalCheckinRepository,
  usuarioOfertaCupomRepository,
  usuarioRepository,
} from "../repositories";
import type {Local} from "../types/local";
import type {BalcaoLocal, CupomOferta, OfertaLocal} from "../types/oferta-local";

/**
 * Vitrine de parceria do local (SPEC 059).
 *
 * PUT    /locais/:id/dono                      (admin)
 * GET    /locais/:id/ofertas
 * POST   /locais/:id/ofertas                   (dono ou admin)
 * PUT|PATCH|DELETE /locais/:id/ofertas/:ofertaId (dono ou admin)
 * POST   /locais/:id/ofertas/:ofertaId/cupom
 * POST   /locais/:id/ofertas/:ofertaId/cupom/uso (confirmado no caixa)
 * GET    /locais/:id/balcao                    (dono ou admin)
 * POST   /locais/:id/visita                    (conta 1 visita por pessoa e dia)
 */
export const ofertaLocalRouter = Router();

type Contexto = {uid: string; local: Local; donoId: string | null};

const ERRO_SEM_PERMISSAO = "Sem permissão";
const ERRO_OFERTA_AUSENTE = "Oferta não encontrada";
const ERRO_CODIGO_EM_USO = "Já existe uma oferta com esse código neste local";

const carregarLocal = async (req: Request, res: Response): Promise<Contexto | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const achado = await localRepository.buscarComDono(param(req, "id"));
  if (!achado) {
    res.status(404).json({erro: "Local não encontrado"});
    return null;
  }
  return {uid, ...achado};
};

/** Contexto só para o dono do local ou admin; responde 403 para os outros. */
const carregarComoGestor = async (req: Request, res: Response): Promise<Contexto | null> => {
  const ctx = await carregarLocal(req, res);
  if (!ctx) {
    return null;
  }
  const papel = await papelNoLocal(ctx.uid, ctx.donoId);
  if (!papel.dono && !papel.admin) {
    res.status(403).json({erro: ERRO_SEM_PERMISSAO});
    return null;
  }
  return ctx;
};

const ofertaDoLocal = async (
  req: Request,
  res: Response,
  localId: string,
): Promise<OfertaLocal | null> => {
  const oferta = await ofertaLocalRepository.buscarPorId(param(req, "ofertaId"));
  if (!oferta || oferta.localId !== localId) {
    res.status(404).json({erro: ERRO_OFERTA_AUSENTE});
    return null;
  }
  return oferta;
};

ofertaLocalRouter.put("/:id/dono", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (perfil?.admin !== true) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO});
      return;
    }
    const novo = (req.body as {uid?: unknown} | undefined)?.uid;
    if (novo !== null && (typeof novo !== "string" || !novo.trim())) {
      res.status(400).json({erro: "uid é obrigatório"});
      return;
    }
    const localId = param(req, "id");
    const achado = await localRepository.buscarComDono(localId);
    if (!achado) {
      res.status(404).json({erro: "Local não encontrado"});
      return;
    }
    if (novo === null) {
      await soltarDono(localId);
      log.info("OfertaLocal", "Dono solto", {localId, adminId: uid});
      res.json({donoId: null});
      return;
    }
    const donoId = novo.trim();
    if (!(await usuarioRepository.buscarPorId(donoId))) {
      res.status(404).json({erro: "Piloto não encontrado"});
      return;
    }
    if (achado.donoId !== donoId) {
      await localRepository.definirDono(localId, donoId);
    }
    log.info("OfertaLocal", "Dono vinculado", {localId, donoId, adminId: uid});
    res.json({donoId});
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.get("/:id/ofertas", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarLocal(req, res);
    if (!ctx) {
      return;
    }
    const papel = await papelNoLocal(ctx.uid, ctx.donoId);
    const gestor = papel.dono || papel.admin;
    const agora = new Date();
    const ofertas = await ofertaLocalRepository.listarPorLocal(ctx.local.id);
    res.json(
      ofertas
        .filter((oferta) => gestor || oferta.ativa)
        .map((oferta) => paraOfertaCliente(oferta, agora, gestor)),
    );
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.post("/:id/ofertas", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarComoGestor(req, res);
    if (!ctx) {
      return;
    }
    const validado = validarOferta(req.body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const resultado = await ofertaLocalRepository.criar(
      ctx.local.id,
      validado.dados,
      LIMITE_OFERTAS_POR_LOCAL,
    );
    if (resultado.tipo === "teto") {
      res.status(409).json({erro: `Este local já tem ${LIMITE_OFERTAS_POR_LOCAL} ofertas`});
      return;
    }
    if (resultado.tipo === "codigo") {
      res.status(409).json({erro: ERRO_CODIGO_EM_USO});
      return;
    }
    log.info("OfertaLocal", "Oferta criada", {
      localId: ctx.local.id,
      ofertaId: resultado.oferta.id,
      uid: ctx.uid,
    });
    res.status(201).json(paraOfertaCliente(resultado.oferta, new Date(), true));
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.put("/:id/ofertas/:ofertaId", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarComoGestor(req, res);
    if (!ctx) {
      return;
    }
    const validado = validarOferta(req.body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const ativa = (req.body as {ativa?: unknown}).ativa;
    if (typeof ativa !== "boolean") {
      res.status(400).json({erro: "ativa é obrigatória"});
      return;
    }
    const resultado = await ofertaLocalRepository.atualizar(
      param(req, "ofertaId"),
      ctx.local.id,
      {...validado.dados, ativa},
    );
    if (resultado.tipo === "ausente") {
      res.status(404).json({erro: ERRO_OFERTA_AUSENTE});
      return;
    }
    if (resultado.tipo === "codigo") {
      res.status(409).json({erro: ERRO_CODIGO_EM_USO});
      return;
    }
    res.json(paraOfertaCliente(resultado.oferta, new Date(), true));
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.patch("/:id/ofertas/:ofertaId", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarComoGestor(req, res);
    if (!ctx) {
      return;
    }
    const ativa = (req.body as {ativa?: unknown} | undefined)?.ativa;
    if (typeof ativa !== "boolean") {
      res.status(400).json({erro: "ativa é obrigatória"});
      return;
    }
    const oferta = await ofertaDoLocal(req, res, ctx.local.id);
    if (!oferta) {
      return;
    }
    const atualizada = await ofertaLocalRepository.definirAtiva(oferta.id, ativa);
    if (!atualizada) {
      res.status(404).json({erro: ERRO_OFERTA_AUSENTE});
      return;
    }
    res.json(paraOfertaCliente(atualizada, new Date(), true));
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.delete("/:id/ofertas/:ofertaId", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarComoGestor(req, res);
    if (!ctx) {
      return;
    }
    const oferta = await ofertaDoLocal(req, res, ctx.local.id);
    if (!oferta) {
      return;
    }
    await ofertaLocalRepository.remover(oferta.id);
    log.info("OfertaLocal", "Oferta apagada", {localId: ctx.local.id, ofertaId: oferta.id});
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.post(
  "/:id/ofertas/:ofertaId/cupom",
  async (req: Request, res: Response) => {
    try {
      const ctx = await carregarLocal(req, res);
      if (!ctx) {
        return;
      }
      const oferta = await ofertaDoLocal(req, res, ctx.local.id);
      if (!oferta) {
        return;
      }
      if (!oferta.ativa) {
        res.status(404).json({erro: ERRO_OFERTA_AUSENTE});
        return;
      }
      const agora = new Date();
      if (!ofertaVigente(oferta, agora)) {
        res.status(409).json({erro: "Essa oferta não está no ar agora"});
        return;
      }
      const limiteUso = oferta.limiteUso ?? null;
      const usos = limiteUso ?
        await usuarioOfertaCupomRepository.listarUsosDaOferta(ctx.uid, oferta.id) :
        [];
      const uso = situacaoUso(limiteUso, usos, agora);
      const [{novo}, perfil] = await Promise.all([
        // Já usou tudo o que podia: não conta como cupom aberto e o código não aparece.
        uso.esgotado ? {novo: false} : usuarioOfertaCupomRepository.abrir({
          usuarioId: ctx.uid,
          ofertaId: oferta.id,
          localId: ctx.local.id,
          ymd: ymdSaoPaulo(agora),
          titulo: oferta.titulo,
          rotulo: rotuloOferta(oferta.tipo, oferta.valor),
          localNome: ctx.local.nome,
          localTipo: tipoDoDocumento(ctx.local),
        }),
        usuarioRepository.buscarPorId(ctx.uid),
      ]);
      const cupom: CupomOferta = {
        ofertaId: oferta.id,
        titulo: oferta.titulo,
        rotulo: rotuloOferta(oferta.tipo, oferta.valor),
        regra: oferta.regra,
        tetoDia: oferta.tetoDia,
        dias: oferta.dias,
        horaInicio: oferta.horaInicio,
        horaFim: oferta.horaFim,
        codigo: uso.esgotado ? null : oferta.codigo,
        limiteUso,
        uso,
        piloto: {nome: apelidoExibicao(perfil), moto: perfil?.moto.trim() ?? ""},
        novo,
      };
      res.json(cupom);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

/**
 * "Já usei": o atendente confirma no celular do piloto, depois de dar o desconto.
 * Vale para cupom aberto hoje ou ontem (a oferta pode ter saído do ar na fila do caixa).
 */
ofertaLocalRouter.post(
  "/:id/ofertas/:ofertaId/cupom/uso",
  async (req: Request, res: Response) => {
    try {
      const ctx = await carregarLocal(req, res);
      if (!ctx) {
        return;
      }
      const chave = (req.body as {chave?: unknown} | undefined)?.chave;
      if (typeof chave !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(chave)) {
        res.status(400).json({erro: "chave inválida"});
        return;
      }
      const oferta = await ofertaDoLocal(req, res, ctx.local.id);
      if (!oferta) {
        return;
      }
      const agora = new Date();
      const hoje = ymdSaoPaulo(agora);
      const aberto = await usuarioOfertaCupomRepository.abertoNosDias(
        ctx.uid,
        oferta.id,
        [hoje, somarDiasYmd(hoje, -1)],
      );
      if (!aberto) {
        res.status(409).json({erro: "Abra o cupom de novo antes de confirmar"});
        return;
      }
      const limite = oferta.limiteUso ?? null;
      const resultado = await usuarioOfertaCupomRepository.registrarUso(
        {
          usuarioId: ctx.uid,
          ofertaId: oferta.id,
          localId: ctx.local.id,
          titulo: oferta.titulo,
          rotulo: rotuloOferta(oferta.tipo, oferta.valor),
          localNome: ctx.local.nome,
          localTipo: tipoDoDocumento(ctx.local),
        },
        {chave, limite, agora},
      );
      if (resultado.tipo === "limite") {
        res.status(409).json({erro: "Este cupom já foi usado o máximo de vezes permitido"});
        return;
      }
      log.info("OfertaLocal", "Cupom usado", {localId: ctx.local.id, ofertaId: oferta.id});
      res.json({usadoEm: resultado.usadoEm, uso: situacaoUso(limite, resultado.usos, agora)});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

/**
 * SPEC 092 AM15 (Q17) — conta 1 visita por pessoa e dia ao detalhe do negócio,
 * para todos os negócios, antes mesmo de o painel completo existir.
 */
ofertaLocalRouter.post("/:id/visita", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarLocal(req, res);
    if (!ctx) {
      return;
    }
    if (ctx.donoId === ctx.uid) {
      res.status(204).send();
      return;
    }
    const ymd = ymdSaoPaulo(new Date());
    await contadorDiarioRepository.registrar(
      {colecao: "locais", id: ctx.local.id},
      TIPO_VISITA,
      ymd,
      chaveControleMetrica(ctx.uid, TIPO_VISITA, ctx.local.id, ymd),
    );
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

ofertaLocalRouter.get("/:id/balcao", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarComoGestor(req, res);
    if (!ctx) {
      return;
    }
    const agora = new Date();
    const desde = inicioSemanaSaoPaulo(agora);
    const [ofertas, cuponsAbertos, cuponsUsados, checkins, plano, perfil] = await Promise.all([
      ofertaLocalRepository.listarPorLocal(ctx.local.id),
      usuarioOfertaCupomRepository.contarPorLocalDesde(ctx.local.id, desde),
      usuarioOfertaCupomRepository.contarUsosPorLocalDesde(ctx.local.id, desde),
      usuarioLocalCheckinRepository.contarPorLocalDesde(ctx.local.id, desde),
      localRepository.buscarPlano(ctx.local.id),
      usuarioRepository.buscarPorId(ctx.uid),
    ]);
    const admin = perfil?.admin === true;
    const liberado = liberacaoVigente(plano, agora);
    const balcao: BalcaoLocal = {
      local: {id: ctx.local.id, nome: ctx.local.nome},
      semana: {cuponsAbertos, cuponsUsados, checkins},
      ofertas: ofertas.map((oferta) => paraOfertaCliente(oferta, agora, true)),
      painel: await carregarPainelNegocio(ctx.local, ofertas, admin || liberado, agora),
      ...(admin ? {visaoAdmin: {liberado}} : {}),
    };
    res.json(balcao);
  } catch (error) {
    responderErro(res, error);
  }
});
