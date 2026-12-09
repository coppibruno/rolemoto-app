import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirPermissao, podeGerenciarProprio} from "../middleware/exigir-permissao";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {log} from "../lib/log";
import {ERRO_SEM_PERMISSAO} from "../lib/organizador";
import {param} from "../lib/params";
import {removerAtividadesDoAlvo} from "../lib/atividade-gancho";
import {apagarLocal} from "../lib/apagar-catalogo";
import {omitirBloqueados} from "../lib/moderacao";
import {validarPublicacaoLocal} from "../lib/validar-local";
import {
  marcarAvaliadosEFavoritos,
  montarDetalheCatalogo,
} from "../lib/catalogo-local";
import {ehServico} from "../lib/tipo-local";
import {
  filtrarServicos,
  lerQueryServicos,
} from "../lib/servicos";
import {
  bloqueioRepository,
  localRepository,
  usuarioRepository,
} from "../repositories";

/**
 * SPEC 075 — Serviços (oficinas, peças, pneus…).
 * Moram em `locais` com `tipo = servico`. Ofertas, cupom, balcão, dono,
 * avaliação, favorito e check-in seguem nas rotas `/locais/:id/...`.
 *
 * GET    /servicos?categoria=&q=&lat=&lng=
 * GET    /servicos/:id
 * POST   /servicos        (admin)
 * PUT    /servicos/:id    (admin)
 * DELETE /servicos/:id    (admin)
 */
export const servicosRouter = Router();

servicosRouter.use(autenticar);
servicosRouter.use(rateLimitAutenticado);

const NAO_ENCONTRADO = "Serviço não encontrado";

servicosRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const lido = lerQueryServicos(req.query as Record<string, unknown>);
    if (!lido.ok) {
      res.status(400).json({erro: lido.erro});
      return;
    }
    const [todos, bloqueados] = await Promise.all([
      localRepository.listar(),
      bloqueioRepository.setDoPar(uid),
    ]);
    const itens = omitirBloqueados(
      filtrarServicos(todos, lido.query),
      bloqueados,
      (item) => item.criadorId,
    );
    res.json(await marcarAvaliadosEFavoritos(itens, uid));
  } catch (error) {
    responderErro(res, error);
  }
});

servicosRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const achado = await localRepository.buscarComDono(param(req, "id"));
    if (!achado || !ehServico(achado.local)) {
      res.status(404).json({erro: NAO_ENCONTRADO});
      return;
    }
    res.json(await montarDetalheCatalogo(uid, achado.local, achado.donoId));
  } catch (error) {
    responderErro(res, error);
  }
});

servicosRouter.post("/", exigirPermissao("criarServico"), async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const validado = validarPublicacaoLocal(req.body, "servico");
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const criado = await localRepository.criar({
      ...validado.dados,
      tipo: "servico",
      criadorId: uid,
    });
    // SPEC 080 Q23 — organizador que cria o serviço já cuida do balcão.
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (perfil?.admin !== true) {
      await localRepository.definirDono(criado.id, uid);
    }
    log.info("Servico", "Serviço criado", {localId: criado.id, criadorId: uid});
    res.status(201).json(criado);
  } catch (error) {
    responderErro(res, error);
  }
});

servicosRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const id = param(req, "id");
    const atual = await localRepository.buscarPorId(id);
    if (!atual || !ehServico(atual)) {
      res.status(404).json({erro: NAO_ENCONTRADO});
      return;
    }
    if (!(await podeGerenciarProprio(req.usuario?.uid ?? "", atual.criadorId, "criarServico"))) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO});
      return;
    }
    const validado = validarPublicacaoLocal(req.body, "servico");
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const salvo = await localRepository.atualizar(id, {...validado.dados, tipo: "servico"});
    if (!salvo) {
      res.status(404).json({erro: NAO_ENCONTRADO});
      return;
    }
    res.json(salvo);
  } catch (error) {
    responderErro(res, error);
  }
});

servicosRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = param(req, "id");
    const atual = await localRepository.buscarPorId(id);
    if (!atual || !ehServico(atual)) {
      res.status(404).json({erro: NAO_ENCONTRADO});
      return;
    }
    if (!(await podeGerenciarProprio(req.usuario?.uid ?? "", atual.criadorId, "criarServico"))) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO});
      return;
    }
    const resultado = await apagarLocal(id);
    if (resultado === "ausente") {
      res.status(404).json({erro: NAO_ENCONTRADO});
      return;
    }
    await removerAtividadesDoAlvo("local", id, ["avaliacao_local", "selo"]);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
