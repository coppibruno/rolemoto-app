import { Router, Request, Response } from "express";
import { autenticar } from "../middleware/auth";
import { responderErro } from "../middleware/errors";
import { rateLimitAutenticado } from "../middleware/rate-limit";
import {
  contarRolesFeed,
  filtrarEventosFeed,
  filtrarLocaisFeed,
  roleIdsRecusadosUsuario,
} from "../lib/feed-filtros";
import {escolherUmaPorSerie} from "../lib/serie-evento";
import {albunsVisiveis} from "./fotos";
import { validarQueryRoles } from "../lib/roles-query";
import { resolverIntervaloQuando } from "../lib/quando";
import {
  atividadeRepository,
  bloqueioRepository,
  eventoRepository,
  localRepository,
  roleRepository,
  seguirRepository,
  usuarioRoleRepository,
} from "../repositories";
import {lotesDeAutores, mesclarPaginas} from "../lib/atividade";
import {feedPublicoAtivo} from "../lib/feed-publico";
import {montarItens, removerSumidas} from "../lib/atividade-publica";
import {
  LIMITE_NOVIDADES,
  LIMITE_PAGINA_FEED_AMIGOS,
  MAX_AUTORES_FEED,
} from "../types/atividade";
import {filtrarPorTipo} from "../lib/tipo-local";
import type {Atividade, PaginaFeedAmigos} from "../types/atividade";
import type { ContagensFeed } from "../types/feed";

/**
 * Contagens leves do feed (sem payloads de card) e o Início.
 *
 * GET /feed/contagens
 * GET /feed/amigos?cursor=
 * GET /feed/amigos/novidades?desde=
 *
 * Com `config/feedPublico` ligado (padrão no começo do app), `/amigos` traz as
 * atividades de todos, menos de quem está bloqueado no par.
 */
export const feedRouter = Router();

feedRouter.use(autenticar);
feedRouter.use(rateLimitAutenticado);

feedRouter.get("/contagens", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({ erro: "Não autenticado" });
      return;
    }

    const query = validarQueryRoles(req);
    if ("erro" in query) {
      res.status(query.status).json({ erro: query.erro });
      return;
    }

    const intervalo = resolverIntervaloQuando(query.quando, query.data);
    const origem = {
      lat: query.lat,
      lng: query.lng,
      raioKm: query.raioKm,
    };

    const [roles, eventos, locais, pedidosUsuario, albuns] = await Promise.all([
      roleRepository.listar({
        dataInicioIso: intervalo.dataInicioIso,
        dataFimIso: intervalo.dataFimIso,
        ritmo: query.ritmo,
      }),
      eventoRepository.listarFuturos({
        dataInicioIso: intervalo.dataInicioIso,
        dataFimIso: intervalo.dataFimIso,
      }),
      localRepository.listar(),
      usuarioRoleRepository.listarPorUsuario(uid),
      albunsVisiveis(uid, origem, query.q),
    ]);

    const vinculos = roleIdsRecusadosUsuario(pedidosUsuario);
    const contagens: ContagensFeed = {
      roles: contarRolesFeed(roles, origem, uid, vinculos, query.q),
      eventos: escolherUmaPorSerie(
        filtrarEventosFeed(eventos, origem, query.q),
        new Date(),
      ).length,
      locais: filtrarLocaisFeed(filtrarPorTipo(locais, "local"), origem, query.q).length,
      servicos: filtrarLocaisFeed(filtrarPorTipo(locais, "servico"), origem, query.q).length,
      fotos: albuns.length,
    };

    res.json(contagens);
  } catch (error) {
    responderErro(res, error);
  }
});

const lotesDoToken = async (uid: string): Promise<string[][]> => {
  const [seguidos, bloqueados] = await Promise.all([
    seguirRepository.listarSeguidosRecentes(uid, MAX_AUTORES_FEED - 1),
    bloqueioRepository.setDoPar(uid),
  ]);
  const filtrados = seguidos.filter((seguido) => !bloqueados.has(seguido));
  return lotesDeAutores(uid, filtrados);
};

const textoDaQuery = (valor: unknown): string | null =>
  typeof valor === "string" && valor.trim() ? valor.trim() : null;

/**
 * Feed público: lê mais que a página para sobrar depois de tirar os bloqueados.
 * O cursor é o último item entregue; se todos os lidos couberam na página,
 * é o último lido, para não reler os bloqueados que ficaram para trás.
 */
const paginaPublica = async (
  uid: string,
  cursor: string | null,
): Promise<{ok: false} | {ok: true; brutos: Atividade[]; proximoCursor: string | null}> => {
  const leitura = LIMITE_PAGINA_FEED_AMIGOS * 2 + 1;
  const [pagina, bloqueados] = await Promise.all([
    atividadeRepository.paginaGlobal(cursor, leitura),
    bloqueioRepository.setDoPar(uid),
  ]);
  if (!pagina.ok) return {ok: false};
  const visiveis = pagina.itens.filter((a) => !bloqueados.has(a.autorId));
  const brutos = visiveis.slice(0, LIMITE_PAGINA_FEED_AMIGOS);
  if (visiveis.length > LIMITE_PAGINA_FEED_AMIGOS) {
    return {ok: true, brutos, proximoCursor: brutos[brutos.length - 1]?.id ?? null};
  }
  const leuTudo = pagina.itens.length < leitura;
  return {
    ok: true,
    brutos,
    proximoCursor: leuTudo ? null : pagina.itens[pagina.itens.length - 1]?.id ?? null,
  };
};

const paginaDosSeguidos = async (
  uid: string,
  cursor: string | null,
): Promise<{ok: false} | {ok: true; brutos: Atividade[]; proximoCursor: string | null}> => {
  const pagina = await atividadeRepository.paginaPorAutores(
    await lotesDoToken(uid),
    cursor,
    LIMITE_PAGINA_FEED_AMIGOS + 1,
  );
  if (!pagina.ok) return {ok: false};
  const {itens: brutos, temMais} = mesclarPaginas(pagina.listas, LIMITE_PAGINA_FEED_AMIGOS);
  const ultimo = brutos[brutos.length - 1];
  return {ok: true, brutos, proximoCursor: temMais && ultimo ? ultimo.id : null};
};

feedRouter.get("/amigos", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const cursor = textoDaQuery(req.query.cursor);
    const pagina = await feedPublicoAtivo() ?
      await paginaPublica(uid, cursor) :
      await paginaDosSeguidos(uid, cursor);
    if (!pagina.ok) {
      res.status(400).json({ erro: "cursor inválido" });
      return;
    }
    const {brutos, proximoCursor} = pagina;
    const { itens, sumidas } = await montarItens(brutos, uid, true);
    removerSumidas(sumidas.filter((id) => id !== proximoCursor));
    const resposta: PaginaFeedAmigos = { itens, proximoCursor };
    res.json(resposta);
  } catch (error) {
    responderErro(res, error);
  }
});

feedRouter.get("/amigos/novidades", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const desde = textoDaQuery(req.query.desde);
    if (!desde) {
      res.json({ total: 0 });
      return;
    }
    const total = await feedPublicoAtivo() ?
      await atividadeRepository.contarNovidadesGlobal(desde, LIMITE_NOVIDADES) :
      await atividadeRepository.contarNovidades(
        await lotesDoToken(uid),
        desde,
        LIMITE_NOVIDADES,
      );
    res.json({ total });
  } catch (error) {
    responderErro(res, error);
  }
});
