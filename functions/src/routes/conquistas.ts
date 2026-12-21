import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {conquistasPublicas, rankingDaConquista} from "../lib/conquistas";
import {garantirConquistasIniciais} from "../lib/conquistas-iniciais";
import {log} from "../lib/log";
import {param} from "../lib/params";
import {
  ERRO_MUDAR_TIPO,
  ERRO_NOME_REPETIDO,
  erroPatchComAtual,
  nomeEmUso,
  ordenarPorNome,
  paraAdmin,
  paraCatalogo,
  paraCatalogoComTipo,
  tiposDoCatalogo,
  validarConquistaCriacao,
  validarConquistaPatch,
} from "../lib/validar-conquista";
import {conquistaRepository} from "../repositories";

/**
 * Catálogo de conquistas de rota (SPEC 056). Sem DELETE: arquivar é `ativa: false`.
 *
 * GET   /conquistas        — ativas, cache do aparelho; só pinos sem `?tipos=` (SPEC 077)
 * GET   /conquistas/admin  — admin; roda o seed; ativas e arquivadas
 * GET   /conquistas/minhas — os pinos que o token carimbou, arquivados inclusive
 * GET   /conquistas/:id/ranking — o token e quem ele segue (SPEC 058)
 * POST  /conquistas        — admin
 * PATCH /conquistas/:id    — admin
 */
export const conquistasRouter = Router();

conquistasRouter.use(autenticar);
conquistasRouter.use(rateLimitAutenticado);

conquistasRouter.get("/", async (req: Request, res: Response) => {
  try {
    const tipos = tiposDoCatalogo(req.query.tipos);
    const ativas = (await conquistaRepository.listar()).filter((c) => c.ativa);
    if (!tipos) {
      // App anterior à SPEC 077: só pinos, no formato de sempre.
      const pinos = ativas.filter((c) => c.tipo !== "trecho");
      res.json({itens: ordenarPorNome(pinos).map(paraCatalogo)});
      return;
    }
    const escolhidas = ativas.filter((c) => tipos.has(c.tipo ?? "pino"));
    res.json({itens: ordenarPorNome(escolhidas).map(paraCatalogoComTipo)});
  } catch (error) {
    responderErro(res, error);
  }
});

conquistasRouter.get("/admin", exigirAdmin, async (req: Request, res: Response) => {
  try {
    await garantirConquistasIniciais(req.usuario?.uid ?? "");
    const todas = await conquistaRepository.listar();
    res.json({itens: ordenarPorNome(todas).map(paraAdmin)});
  } catch (error) {
    responderErro(res, error);
  }
});

conquistasRouter.get("/minhas", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const minhas = await conquistasPublicas(uid);
    res.json({
      itens: [...minhas].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

conquistasRouter.get("/:id/ranking", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const clube = typeof req.query.clube === "string" ? req.query.clube.trim() : "";
    const resultado = await rankingDaConquista(uid, param(req, "id"), clube || undefined);
    if (!resultado.ok) {
      if (resultado.motivo === "clube") {
        res.status(403).json({erro: "Você não faz parte deste clube ou grupo"});
        return;
      }
      res.status(404).json({erro: "Conquista não encontrada"});
      return;
    }
    res.json(resultado.ranking);
  } catch (error) {
    responderErro(res, error);
  }
});

conquistasRouter.post("/", exigirAdmin, async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const validado = validarConquistaCriacao(req.body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    if (nomeEmUso(await conquistaRepository.listar(), validado.dados.nome)) {
      res.status(409).json({erro: ERRO_NOME_REPETIDO});
      return;
    }
    const criada = await conquistaRepository.criar({...validado.dados, criadorId: uid});
    log.info("Conquista", "Conquista criada", {conquistaId: criada.id, criadorId: uid});
    res.status(201).json(paraAdmin(criada));
  } catch (error) {
    responderErro(res, error);
  }
});

conquistasRouter.patch("/:id", exigirAdmin, async (req: Request, res: Response) => {
  try {
    const id = param(req, "id");
    const validado = validarConquistaPatch(req.body);
    const catalogo = await conquistaRepository.listar();
    const atual = catalogo.find((c) => c.id === id);
    if (!atual) {
      res.status(404).json({erro: "Conquista não encontrada"});
      return;
    }
    const tipoPedido = (req.body ?? {}).tipo;
    if (tipoPedido !== undefined && tipoPedido !== atual.tipo) {
      res.status(400).json({erro: ERRO_MUDAR_TIPO});
      return;
    }
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const erroAtual = erroPatchComAtual(atual, validado.dados, req.body);
    if (erroAtual) {
      res.status(400).json({erro: erroAtual});
      return;
    }
    if (validado.dados.nome && nomeEmUso(catalogo, validado.dados.nome, id)) {
      res.status(409).json({erro: ERRO_NOME_REPETIDO});
      return;
    }
    const atualizada = await conquistaRepository.atualizar(id, validado.dados);
    if (!atualizada) {
      res.status(404).json({erro: "Conquista não encontrada"});
      return;
    }
    log.info("Conquista", "Conquista atualizada", {
      conquistaId: id,
      uid: req.usuario?.uid,
      campos: Object.keys(validado.dados),
    });
    res.json(paraAdmin(atualizada));
  } catch (error) {
    responderErro(res, error);
  }
});
