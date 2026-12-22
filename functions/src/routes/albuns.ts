import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimit, rateLimitAutenticado} from "../middleware/rate-limit";
import {
  DIAS_SEMANA_ABERTURAS,
  ehRoboConhecido,
  somarAberturas,
} from "../lib/album-abertura";
import {roleAceitaAlbum} from "../lib/album-evento";
import {achatarAlbuns, deEvento, deRole} from "../lib/fotos";
import {omitirBloqueados} from "../lib/moderacao";
import {param} from "../lib/params";
import {ymdSaoPaulo} from "../lib/quando";
import {aplicarSigiloEventos, leitorDe} from "../lib/sigilo-evento";
import {
  albumIndiceRepository,
  bloqueioRepository,
  contadorDiarioRepository,
  eventoRepository,
  roleRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import {itemFotoJson} from "./fotos";
import type {Evento} from "../types/evento";

/**
 * SPEC 091 AP14 — álbuns do fotógrafo e contador de aberturas.
 *
 * GET  /albuns/autor/:uid         aba "Álbuns" do perfil do fotógrafo
 * GET  /albuns/minhas-aberturas   aberturas dos meus álbuns na semana (só o autor vê)
 * POST /publico/albuns/:id/abrir  soma 1 (se não for robô) e devolve o link externo
 */
export const albunsRouter = Router();
albunsRouter.use(autenticar);
albunsRouter.use(rateLimitAutenticado);

export const albunsPublicoRouter = Router();
// A página `/a/[id]` chama daqui no servidor do Next: o IP é o dele, então o teto é folgado.
albunsPublicoRouter.use(rateLimit({nome: "publico-albuns", max: 600}));

const LIMITE_ALBUNS_AUTOR = 60;

albunsRouter.get("/autor/:uid", async (req: Request, res: Response) => {
  try {
    const leitor = req.usuario?.uid as string;
    const autorUid = param(req, "uid");
    const [indices, bloqueados, inscricoes, autor, leitorBase] = await Promise.all([
      albumIndiceRepository.listarPorAutor(autorUid, LIMITE_ALBUNS_AUTOR),
      bloqueioRepository.setDoPar(leitor),
      usuarioEventoRepository.listarPorUsuario(leitor),
      usuarioRepository.buscarPorId(autorUid),
      leitorDe(leitor),
    ]);
    if (bloqueados.has(autorUid) || !autor) {
      res.json({itens: []});
      return;
    }
    const idsEvento = [...new Set(indices.filter((i) => i.tipo === "evento").map((i) => i.alvoId))];
    const idsRole = [...new Set(indices.filter((i) => i.tipo === "role").map((i) => i.alvoId))];
    const [eventos, roles] = await Promise.all([
      eventoRepository.buscarPorIds(idsEvento),
      roleRepository.buscarPorIds(idsRole),
    ]);
    const eventosVisiveis = omitirBloqueados(eventos, bloqueados, (e) => e.criadorId);
    const rolesVisiveis = omitirBloqueados(roles, bloqueados, (r) => r.criadorId)
      .filter(roleAceitaAlbum);
    const sigilosos = await aplicarSigiloEventos(
      eventosVisiveis,
      leitorBase,
      new Set(inscricoes.map((i) => i.eventoId)),
    );
    const fontes = [
      ...sigilosos.map((e) => ({
        ...deEvento(eventosVisiveis.find((x) => x.id === e.id) as Evento),
        dataInicio: e.dataHoraAbertura,
        cidade: e.local.nome,
      })),
      ...rolesVisiveis.map(deRole),
    ];
    const itens = achatarAlbuns(fontes, null).filter((i) => i.criadoPor === autorUid);
    res.json({itens: itens.map((i) => itemFotoJson(i, autor))});
  } catch (error) {
    responderErro(res, error);
  }
});

albunsRouter.get("/minhas-aberturas", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const indices = await albumIndiceRepository.listarPorAutor(uid, LIMITE_ALBUNS_AUTOR);
    const desde = ymdSaoPaulo(new Date(Date.now() - (DIAS_SEMANA_ABERTURAS - 1) * 86_400_000));
    const dias = await Promise.all(
      indices.map((a) => contadorDiarioRepository.listar({colecao: "albuns", id: a.id}, desde)),
    );
    res.json({semana: somarAberturas(dias), albuns: indices.length});
  } catch (error) {
    responderErro(res, error);
  }
});

albunsPublicoRouter.post("/:id/abrir", async (req: Request, res: Response) => {
  try {
    const album = await albumIndiceRepository.buscarPorId(param(req, "id"));
    if (!album || !album.url) {
      res.status(404).json({erro: "Álbum não encontrado"});
      return;
    }
    const ua = req.headers["x-ua-original"] ?? req.headers["user-agent"];
    if (!ehRoboConhecido(typeof ua === "string" ? ua : null)) {
      await contadorDiarioRepository
        .registrar({colecao: "albuns", id: album.id}, "abertura", ymdSaoPaulo(new Date()))
        .catch(() => undefined);
    }
    res.json({url: album.url});
  } catch (error) {
    responderErro(res, error);
  }
});
