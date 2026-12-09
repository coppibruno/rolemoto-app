import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirPermissao, podeGerenciarProprio} from "../middleware/exigir-permissao";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {filtrarLocaisFeed} from "../lib/feed-filtros";
import {validarQueryGeoOpcional} from "../lib/feed-query";
import {log} from "../lib/log";
import {ERRO_SEM_PERMISSAO} from "../lib/organizador";
import {param} from "../lib/params";
import {removerAtividadesDoAlvo} from "../lib/atividade-gancho";
import {buscarPontoProximo} from "../lib/ponto-proximo";
import {validarPublicacaoLocal} from "../lib/validar-local";
import {apagarLocal} from "../lib/apagar-catalogo";
import {omitirBloqueados} from "../lib/moderacao";
import {
  marcarAvaliadosEFavoritos,
  montarDetalheCatalogo,
} from "../lib/catalogo-local";
import {ehLocal, filtrarPorTipo} from "../lib/tipo-local";
import {bloqueioRepository, localRepository} from "../repositories";
import {avaliacaoLocalRouter} from "./avaliacao-local";
import {checkinLocalRouter} from "./checkin-local";
import {favoritoLocalRouter} from "./favorito-local";
import {ofertaLocalRouter} from "./oferta-local";
import {storiesLocalRouter} from "./stories-local";

/**
 * REST de locais oficiais (pontos permanentes).
 * Serviços (SPEC 075) moram na mesma coleção, mas ficam fora daqui:
 * listagens filtram `tipo = local` e o detalhe de serviço dá 404.
 * Ofertas, cupom, balcão, dono, avaliação, favorito e check-in seguem por id
 * e valem para os dois tipos.
 *
 * GET    /locais
 * GET    /locais/proximo
 * GET    /locais/:id
 * POST   /locais   (admin do documento users)
 * DELETE /locais/:id (admin)
 * GET|POST /locais/:id/avaliacoes
 * GET    /locais/:id/avaliacao
 * POST|DELETE /locais/:id/favorito
 * POST   /locais/:id/checkin
 * PUT    /locais/:id/dono, /locais/:id/ofertas…, GET /locais/:id/balcao (oferta-local)
 */
export const locaisRouter = Router();

locaisRouter.use(autenticar);
locaisRouter.use(rateLimitAutenticado);
locaisRouter.use(avaliacaoLocalRouter);
locaisRouter.use(checkinLocalRouter);
locaisRouter.use(favoritoLocalRouter);
locaisRouter.use(ofertaLocalRouter);
locaisRouter.use(storiesLocalRouter);

locaisRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const query = validarQueryGeoOpcional(req);
    if (query && "erro" in query) {
      res.status(query.status).json({erro: query.erro});
      return;
    }

    const [locais, bloqueados] = await Promise.all([
      localRepository.listar().then((todos) => filtrarPorTipo(todos, "local")),
      bloqueioRepository.setDoPar(uid),
    ]);
    if (!query) {
      const filtrados = omitirBloqueados(
        locais,
        bloqueados,
        (local) => local.criadorId,
      );
      const enriquecidos = await marcarAvaliadosEFavoritos(filtrados, uid);
      res.json(enriquecidos);
      return;
    }

    const itens = omitirBloqueados(
      filtrarLocaisFeed(
        locais,
        {lat: query.lat, lng: query.lng, raioKm: query.raioKm},
        query.q,
      ),
      bloqueados,
      (local) => local.criadorId,
    );
    const enriquecidos = await marcarAvaliadosEFavoritos(itens, uid);
    res.json(enriquecidos);
  } catch (error) {
    responderErro(res, error);
  }
});

const numeroQuery = (valor: unknown): number => {
  const bruto = Array.isArray(valor) ? valor[0] : valor;
  return typeof bruto === "string" || typeof bruto === "number" ?
    Number(bruto) :
    Number.NaN;
};

locaisRouter.get("/proximo", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const resultado = await buscarPontoProximo(uid, {
      lat: numeroQuery(req.query.lat),
      lng: numeroQuery(req.query.lng),
      accuracy: numeroQuery(req.query.accuracy),
    });
    if (!resultado.ok) {
      res.status(400).json({erro: resultado.erro});
      return;
    }
    res.json({ponto: resultado.ponto});
  } catch (error) {
    responderErro(res, error);
  }
});

locaisRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const achado = await localRepository.buscarComDono(param(req, "id"));
    if (!achado || !ehLocal(achado.local)) {
      res.status(404).json({erro: "Local não encontrado"});
      return;
    }
    res.json(await montarDetalheCatalogo(uid, achado.local, achado.donoId));
  } catch (error) {
    responderErro(res, error);
  }
});

locaisRouter.post("/", exigirPermissao("criarLocal"), async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const validado = validarPublicacaoLocal(req.body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }

    const criado = await localRepository.criar({
      ...validado.dados,
      tipo: "local",
      criadorId: uid,
    });
    log.info("Local", "Local criado", {localId: criado.id, criadorId: uid});
    res.status(201).json(criado);
  } catch (error) {
    responderErro(res, error);
  }
});

locaisRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = param(req, "id");
    const atual = await localRepository.buscarPorId(id);
    if (!atual || !ehLocal(atual)) {
      res.status(404).json({erro: "Local não encontrado"});
      return;
    }
    if (!(await podeGerenciarProprio(req.usuario?.uid ?? "", atual.criadorId, "criarLocal"))) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO});
      return;
    }
    const resultado = await apagarLocal(id);
    if (resultado === "ausente") {
      res.status(404).json({erro: "Local não encontrado"});
      return;
    }
    await removerAtividadesDoAlvo("local", id, ["avaliacao_local", "selo"]);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
