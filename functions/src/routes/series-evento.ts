import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {param} from "../lib/params";
import {validarConteudoEvento} from "../lib/validar-evento";
import {validarRegraSerie} from "../lib/serie-evento";
import {
  atualizarSerie,
  criarSerie,
  encerrarSerie,
  listarResumos,
  obterSerie,
  pausarSerie,
  pularData,
  retomarSerie,
} from "../lib/serie-evento-operacao";
import {
  ERRO_GERENCIAR_EVENTO,
  ERRO_SEM_PERMISSAO_EVENTO,
  clubeLideradoPor,
  podeCriarEventoSemClube,
  podeGerenciarEvento,
  resolverClubeDoEvento,
} from "../lib/permissao-evento";
import {avisarNovoEventoDoClube} from "../lib/motoclube-servico";
import {motoclubeRepository, serieEventoRepository, usuarioRepository} from "../repositories";
import {validarModoComClube} from "../lib/participacao-evento";

/**
 * Encontros semanais. A série é a regra; cada data é um evento.
 *
 * GET    /series-evento
 * POST   /series-evento
 * GET    /series-evento/:id
 * PUT    /series-evento/:id
 * POST   /series-evento/:id/pausar
 * POST   /series-evento/:id/retomar
 * POST   /series-evento/:id/encerrar
 * POST   /series-evento/:id/excecoes
 */
export const seriesEventoRouter = Router();

seriesEventoRouter.use(autenticar);
seriesEventoRouter.use(rateLimitAutenticado);

/**
 * Admin vê e mexe em todos os encontros; o líder de motoclube, só nos do
 * próprio clube (o líder atual, não necessariamente quem criou).
 */
const exigirGerenciarSerie = async (req: Request, res: Response): Promise<boolean> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return false;
  }
  const serie = await serieEventoRepository.buscarPorId(param(req, "id"));
  if (!serie) {
    res.status(404).json({erro: "Encontro não encontrado"});
    return false;
  }
  if (!(await podeGerenciarEvento(uid, serie.motoclubeId, serie.criadorId))) {
    res.status(403).json({erro: ERRO_GERENCIAR_EVENTO});
    return false;
  }
  return true;
};

const uidDe = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

const lerRegra = (body: unknown) => {
  const conteudo = validarConteudoEvento(body);
  if (!conteudo.ok) {
    return conteudo;
  }
  const bruto = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const regra = validarRegraSerie(bruto, new Date());
  if (!regra.ok) {
    return regra;
  }
  return {ok: true as const, conteudo: conteudo.dados, regra: regra.regra};
};

seriesEventoRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) {
      return;
    }
    if ((await usuarioRepository.buscarPorId(uid))?.admin === true) {
      res.json(await listarResumos());
      return;
    }
    const clube = await clubeLideradoPor(uid);
    if (clube) {
      res.json(await listarResumos(clube.id));
      return;
    }
    // SPEC 080 — organizador vê os encontros sem clube que ele criou.
    if (await podeCriarEventoSemClube(uid)) {
      res.json(await listarResumos(null, uid));
      return;
    }
    res.status(403).json({erro: ERRO_SEM_PERMISSAO_EVENTO});
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) {
      return;
    }
    const lido = lerRegra(req.body);
    if (!lido.ok) {
      res.status(400).json({erro: lido.erro});
      return;
    }
    const clube = await resolverClubeDoEvento(uid, lido.conteudo.motoclubeId);
    if (!clube.ok) {
      res.status(clube.status).json({erro: clube.erro});
      return;
    }
    const erroModo = validarModoComClube(
      lido.conteudo.participacao,
      clube.motoclubeId ? await motoclubeRepository.buscarPorId(clube.motoclubeId) : null,
    );
    if (erroModo) {
      res.status(400).json({erro: erroModo});
      return;
    }
    const criado = await criarSerie(
      {...lido.conteudo, motoclubeId: clube.motoclubeId},
      lido.regra,
      req.body,
      uid,
    );
    if (!criado.ok) {
      res.status(criado.status).json({erro: criado.erro});
      return;
    }
    const primeira = criado.dados.ocorrencias[0];
    if (primeira) {
      await avisarNovoEventoDoClube(primeira);
    }
    res.status(201).json(criado.dados);
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    const detalhe = await obterSerie(param(req, "id"));
    if (!detalhe.ok) {
      res.status(detalhe.status).json({erro: detalhe.erro});
      return;
    }
    res.json(detalhe.dados);
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    const lido = lerRegra(req.body);
    if (!lido.ok) {
      res.status(400).json({erro: lido.erro});
      return;
    }
    const clube = await resolverClubeDoEvento(req.usuario?.uid ?? "", lido.conteudo.motoclubeId);
    if (!clube.ok) {
      res.status(clube.status).json({erro: clube.erro});
      return;
    }
    const erroModoPut = validarModoComClube(
      lido.conteudo.participacao,
      clube.motoclubeId ? await motoclubeRepository.buscarPorId(clube.motoclubeId) : null,
    );
    if (erroModoPut) {
      res.status(400).json({erro: erroModoPut});
      return;
    }
    const atualizado = await atualizarSerie(
      param(req, "id"),
      {...lido.conteudo, motoclubeId: clube.motoclubeId},
      lido.regra,
      req.body,
    );
    if (!atualizado.ok) {
      res.status(atualizado.status).json({erro: atualizado.erro});
      return;
    }
    res.json(atualizado.dados);
  } catch (error) {
    responderErro(res, error);
  }
});

const responderAcao = async (
  res: Response,
  acao: () => Promise<
    {ok: true; dados: unknown} | {ok: false; status: number; erro: string}
  >,
) => {
  const resultado = await acao();
  if (!resultado.ok) {
    res.status(resultado.status).json({erro: resultado.erro});
    return;
  }
  res.json(resultado.dados);
};

seriesEventoRouter.post("/:id/pausar", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    await responderAcao(res, () => pausarSerie(param(req, "id")));
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.post("/:id/retomar", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    await responderAcao(res, () => retomarSerie(param(req, "id")));
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.post("/:id/encerrar", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    await responderAcao(res, () => encerrarSerie(param(req, "id")));
  } catch (error) {
    responderErro(res, error);
  }
});

seriesEventoRouter.post("/:id/excecoes", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarSerie(req, res))) {
      return;
    }
    const ymd = req.body && typeof req.body === "object" ?
      (req.body as Record<string, unknown>).ymd :
      undefined;
    await responderAcao(res, () => pularData(param(req, "id"), ymd));
  } catch (error) {
    responderErro(res, error);
  }
});
