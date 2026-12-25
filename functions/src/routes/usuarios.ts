import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {organizadorPublico} from "../lib/organizador";
import {ordenarBuscaComSeguidos, termoBusca} from "../lib/busca-piloto";
import {carregarSugestoes} from "../lib/carregar-sugestoes";
import {carregarHistoricoPublico} from "../lib/carregar-historico";
import {erroDe, log} from "../lib/log";
import {notificarNovoSeguidor} from "../lib/notificacoes";
import {paraItemGrade} from "../lib/post-foto-publico";
import {paraItemHistoricoTelemetria} from "../lib/role-telemetria";
import {rolesFixadosDe} from "../lib/roles-fixados";
import {hidratarSelosSeVazio} from "../lib/checkin-local";
import {conquistasPublicas, semFalhar} from "../lib/conquistas";
import {bandeirasPublicas} from "../lib/desbravado-servico";
import {
  apagarStoryPerfil,
  contarStoriesUsuario,
  listarStoriesUsuario,
  marcarVistoPerfil,
} from "../lib/story-local";
import {
  ERRO_PERFIL_INDISPONIVEL,
  ERRO_SEGUE_BLOQUEADO,
  estaNoParBloqueado,
  omitirBloqueados,
} from "../lib/moderacao";
import {
  bloqueioRepository,
  postFotoRepository,
  roleTelemetriaRepository,
  seguirRepository,
  sugestaoRepository,
  usuarioRepository,
} from "../repositories";
import type {LinhaPiloto, VinculoEntre} from "../types/seguir";
import {LIMITE_BUSCA_PILOTOS} from "../types/seguir";
import type {PerfilPublico, Usuario} from "../types/usuario";
import type {VinculoPublico} from "../types/vinculo-mochilinha";
import {tipoContaDe} from "../lib/vinculo-mochilinha";
import {vinculosPublicosDe} from "../lib/vinculo-mochilinha-publico";
import {bloquearUsuario, desbloquearUsuario} from "./moderacao";

/**
 * Perfil público de qualquer piloto autenticado.
 *
 * GET /usuarios/busca
 * GET /usuarios/sugestoes
 * POST /usuarios/sugestoes/:uid/dispensa
 * GET /usuarios/:uid
 * GET /usuarios/:uid/stories
 * GET /usuarios/:uid/posts
 * GET /usuarios/:uid/historico
 * GET /usuarios/:uid/telemetria
 * GET /usuarios/:uid/seguindo
 * GET /usuarios/:uid/seguidores
 * POST|DELETE /usuarios/:uid/seguir
 * POST|DELETE /usuarios/:uid/bloqueio
 */
export const usuariosRouter = Router();

usuariosRouter.use(autenticar);
usuariosRouter.use(rateLimitAutenticado);

type IdentidadeLinha = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  cidade: string;
  motoclube?: {slug: string; sigla: string; brasaoUrl: string} | null;
};

const paraLinha = (
  pessoa: IdentidadeLinha,
  flags: VinculoEntre,
): LinhaPiloto => ({
  uid: pessoa.uid,
  nome: pessoa.nome,
  apelido: apelidoExibicao(pessoa),
  fotoUrl: pessoa.fotoUrl,
  cidade: pessoa.cidade,
  seguidoPorMim: flags.seguidoPorMim,
  segueVoce: flags.segueVoce,
  motoclube: pessoa.motoclube ?
    {
      slug: pessoa.motoclube.slug,
      sigla: pessoa.motoclube.sigla,
      brasaoUrl: pessoa.motoclube.brasaoUrl,
    } :
    null,
});

const flagsDe = (
  mapa: Map<string, VinculoEntre>,
  uid: string,
  forcarSeguido: boolean,
): VinculoEntre => {
  const base = mapa.get(uid) ?? {seguidoPorMim: false, segueVoce: false};
  if (!forcarSeguido) {
    return base;
  }
  return {...base, seguidoPorMim: true};
};

const cursorDaQuery = (req: Request): string | null => {
  const valor = req.query.cursor;
  if (typeof valor !== "string") {
    return null;
  }
  const limpo = valor.trim();
  return limpo || null;
};

const qDaQuery = (req: Request): string => {
  const valor = req.query.q;
  return typeof valor === "string" ? valor : "";
};

/** SPEC 070 — só `ativo`; parceiro bloqueado com o leitor some do selo. */
const vinculosVisiveis = async (
  uid: string,
  tokenUid: string,
): Promise<VinculoPublico[]> => {
  try {
    const bloqueados = await bloqueioRepository.setDoPar(tokenUid);
    const mapa = await vinculosPublicosDe([uid], bloqueados);
    return mapa.get(uid) ?? [];
  } catch (error) {
    log.warn("Usuarios", "Vínculos de mochilinha indisponíveis", {uid, ...erroDe(error)});
    return [];
  }
};

const paraPerfilPublico = async (
  usuario: Usuario,
  tokenUid: string,
): Promise<PerfilPublico> => {
  const mapa = await seguirRepository.vinculosCom(tokenUid, [usuario.uid]);
  const vinculo = mapa.get(usuario.uid) ?? {
    seguidoPorMim: false,
    segueVoce: false,
  };
  let totalFotos = 0;
  try {
    totalFotos = await postFotoRepository.contarPorUsuario(usuario.uid);
  } catch (error) {
    log.warn("Usuarios", "Contagem de fotos indisponível", {
      uid: usuario.uid,
      ...erroDe(error),
    });
  }
  return {
    uid: usuario.uid,
    nome: usuario.nome,
    apelido: apelidoExibicao(usuario),
    fotoUrl: usuario.fotoUrl,
    moto: usuario.moto,
    tipoMoto: usuario.tipoMoto,
    pilotagem: usuario.pilotagem,
    cidade: usuario.cidade,
    garupaFrequente: usuario.garupaFrequente,
    selos: await hidratarSelosSeVazio(usuario.uid, usuario.selos),
    conquistas: await semFalhar("Usuarios", usuario.uid, () =>
      conquistasPublicas(usuario.uid),
    ),
    seguindo: usuario.seguindo,
    seguidores: usuario.seguidores,
    seguidoPorMim: vinculo.seguidoPorMim,
    segueVoce: vinculo.segueVoce,
    rolesFixados: await rolesFixadosDe(usuario.uid),
    totalFotos,
    tipoConta: tipoContaDe(usuario.tipoConta),
    vinculos: await vinculosVisiveis(usuario.uid, tokenUid),
    motoclube: usuario.motoclube ?? null,
    grupos: usuario.grupos ?? [],
    organizador: organizadorPublico(usuario.organizador),
    emMemoria: usuario.emMemoria === true,
    bandeiras: await bandeirasPublicas(usuario.uid),
  };
};

const lerUid = (req: Request): string =>
  typeof req.params.uid === "string" ? req.params.uid.trim() : "";

usuariosRouter.get("/busca", async (req: Request, res: Response) => {
  try {
    const token = req.usuario?.uid;
    if (!token) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const termo = termoBusca(qDaQuery(req));
    if (!termo) {
      res.status(400).json({erro: "digite pelo menos 2 letras"});
      return;
    }

    const bloqueados = await bloqueioRepository.setDoPar(token);
    // SPEC 070: `?tipo=piloto` serve a mochilinha escolhendo o piloto.
    const soPilotos = req.query.tipo === "piloto";
    const pessoas = omitirBloqueados(
      (await usuarioRepository.buscarPorPrefixo(termo))
        .filter((pessoa) => pessoa.uid !== token)
        .filter((pessoa) => !soPilotos || tipoContaDe(pessoa.tipoConta) === "piloto"),
      bloqueados,
      (pessoa) => pessoa.uid,
    );
    const mapa = await seguirRepository.vinculosCom(
      token,
      pessoas.map((pessoa) => pessoa.uid),
    );
    const seguidos = new Set(
      [...mapa.entries()]
        .filter(([, vinculo]) => vinculo.seguidoPorMim)
        .map(([uid]) => uid),
    );
    const ordenadas = ordenarBuscaComSeguidos(termo, pessoas, seguidos)
      .slice(0, LIMITE_BUSCA_PILOTOS);
    const itens = ordenadas.map((pessoa) =>
      paraLinha(pessoa, flagsDe(mapa, pessoa.uid, false)),
    );
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

const numeroQuery = (valor: unknown): number | null => {
  if (Array.isArray(valor)) {
    return numeroQuery(valor[0]);
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  if (typeof valor !== "string" || valor.trim() === "") {
    return null;
  }
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
};

const coordenadasSugestao = (
  query: Request["query"],
): {ok: true; ponto: {lat: number; lng: number} | null} | {ok: false} => {
  const temLat = query.lat !== undefined;
  const temLng = query.lng !== undefined;
  if (!temLat && !temLng) {
    return {ok: true, ponto: null};
  }
  if (!temLat || !temLng) {
    return {ok: false};
  }
  const lat = numeroQuery(query.lat);
  const lng = numeroQuery(query.lng);
  if (lat === null || lng === null) {
    return {ok: false};
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {ok: false};
  }
  return {ok: true, ponto: {lat, lng}};
};

usuariosRouter.get("/sugestoes", async (req: Request, res: Response) => {
  try {
    const token = req.usuario?.uid;
    if (!token) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const coords = coordenadasSugestao(req.query);
    if (!coords.ok) {
      res.status(400).json({erro: "coordenadas inválidas"});
      return;
    }
    const itens = await carregarSugestoes(token, coords.ponto);
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.post(
  "/sugestoes/:uid/dispensa",
  async (req: Request, res: Response) => {
    try {
      const token = req.usuario?.uid;
      if (!token) {
        res.status(401).json({erro: "Não autenticado"});
        return;
      }
      const alvo = lerUid(req);
      if (!alvo) {
        res.status(400).json({erro: "uid inválido"});
        return;
      }
      if (alvo === token) {
        res.status(400).json({erro: "não dá para dispensar a si mesmo"});
        return;
      }
      const perfil = await usuarioRepository.buscarPorId(alvo);
      if (!perfil) {
        res.status(404).json({erro: "Perfil não encontrado"});
        return;
      }
      await sugestaoRepository.dispensar(token, alvo);
      res.status(204).send();
    } catch (error) {
      responderErro(res, error);
    }
  },
);

usuariosRouter.get("/:uid/telemetria", async (req: Request, res: Response) => {
  try {
    const uid = lerUid(req);
    if (!uid) {
      res.status(400).json({erro: "uid inválido"});
      return;
    }

    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }

    const lista = await roleTelemetriaRepository.listarPorUsuario(uid);
    const visiveis =
      req.usuario?.uid === uid ? lista : lista.filter((item) => item.publica);
    res.json(visiveis.map(paraItemHistoricoTelemetria));
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.get("/:uid/historico", async (req: Request, res: Response) => {
  try {
    const uid = lerUid(req);
    if (!uid) {
      res.status(400).json({erro: "uid inválido"});
      return;
    }

    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }

    res.json(await carregarHistoricoPublico(uid));
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.get("/:uid/posts", async (req: Request, res: Response) => {
  try {
    const uid = lerUid(req);
    const perfil = uid ? await usuarioRepository.buscarPorId(uid) : null;
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    const pagina = await postFotoRepository.listarPorUsuario(uid, cursorDaQuery(req));
    if (!pagina.ok) {
      res.status(400).json({erro: "cursor inválido"});
      return;
    }
    res.json({
      itens: pagina.itens.map(paraItemGrade),
      proximoCursor: pagina.proximoCursor,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

const storyIdDoBody = (body: unknown): string => {
  if (!body || typeof body !== "object") {
    return "";
  }
  const valor = (body as Record<string, unknown>).storyId;
  return typeof valor === "string" ? valor.trim() : "";
};

usuariosRouter.get("/:uid/stories", async (req: Request, res: Response) => {
  try {
    if (!req.usuario?.uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const uid = lerUid(req);
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    const leitor = req.usuario?.uid ?? null;
    if (req.query.resumo === "1") {
      res.json({storiesAtivas: await contarStoriesUsuario(uid, leitor)});
      return;
    }
    res.json(await listarStoriesUsuario(uid, leitor));
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.post("/:uid/stories/visto", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const storyId = storyIdDoBody(req.body);
    if (!storyId) {
      res.status(404).json({erro: "Story não encontrada"});
      return;
    }
    const resultado = await marcarVistoPerfil(uid, lerUid(req), storyId);
    if (!resultado.ok) {
      res.status(resultado.status).json({erro: resultado.erro});
      return;
    }
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.delete("/:uid/stories/:storyId", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid || uid !== lerUid(req)) {
      res.status(403).json({erro: "só o autor apaga"});
      return;
    }
    const storyId = typeof req.params.storyId === "string" ? req.params.storyId : "";
    const resultado = await apagarStoryPerfil(uid, storyId);
    if (!resultado.ok) {
      res.status(resultado.status).json({erro: resultado.erro});
      return;
    }
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

const listarVinculos = async (
  req: Request,
  res: Response,
  lado: "seguindo" | "seguidores",
): Promise<void> => {
  const token = req.usuario?.uid;
  if (!token) {
    res.status(401).json({erro: "Não autenticado"});
    return;
  }
  const uid = lerUid(req);
  const perfil = await usuarioRepository.buscarPorId(uid);
  if (!perfil) {
    res.status(404).json({erro: "Perfil não encontrado"});
    return;
  }

  const pagina = lado === "seguindo" ?
    await seguirRepository.listarSeguindo(uid, cursorDaQuery(req)) :
    await seguirRepository.listarSeguidores(uid, cursorDaQuery(req));
  if (!pagina.ok) {
    res.status(400).json({erro: "cursor inválido"});
    return;
  }

  const ids = pagina.vinculos.map((item) =>
    lado === "seguindo" ? item.seguidoId : item.seguidorId,
  );
  const [usuarios, mapa] = await Promise.all([
    usuarioRepository.buscarPorIds(ids),
    seguirRepository.vinculosCom(token, ids),
  ]);
  const porUid = new Map(usuarios.map((item) => [item.uid, item]));
  const forcarSeguido = lado === "seguindo" && uid === token;
  const itens: LinhaPiloto[] = [];
  for (const id of ids) {
    const usuario = porUid.get(id);
    if (!usuario) {
      continue;
    }
    itens.push(paraLinha(usuario, flagsDe(mapa, id, forcarSeguido)));
  }
  res.json({itens, proximoCursor: pagina.proximoCursor});
};

usuariosRouter.get("/:uid/seguindo", async (req: Request, res: Response) => {
  try {
    await listarVinculos(req, res, "seguindo");
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.get("/:uid/seguidores", async (req: Request, res: Response) => {
  try {
    await listarVinculos(req, res, "seguidores");
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.post("/:uid/bloqueio", bloquearUsuario);
usuariosRouter.delete("/:uid/bloqueio", desbloquearUsuario);

usuariosRouter.post("/:uid/seguir", async (req: Request, res: Response) => {
  try {
    const token = req.usuario?.uid;
    if (!token) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const uid = lerUid(req);
    if (!uid || uid === token) {
      res.status(400).json({erro: "não dá para seguir a si mesmo"});
      return;
    }

    const bloqueados = await bloqueioRepository.setDoPar(token);
    if (estaNoParBloqueado(bloqueados, uid)) {
      res.status(403).json({erro: ERRO_SEGUE_BLOQUEADO});
      return;
    }

    const resultado = await seguirRepository.seguir(token, uid);
    if (resultado === "alvo_ausente" || resultado === "seguidor_ausente") {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    if (resultado === "criado") {
      try {
        const eu = await usuarioRepository.buscarPorId(token);
        await notificarNovoSeguidor(uid, token, apelidoExibicao(eu));
      } catch (error) {
        log.warn("Seguir", "Falha no push de novo seguidor", {
          uid: token,
          seguidoId: uid,
          ...erroDe(error),
        });
      }
      res.status(201).json({seguido: true});
      return;
    }
    res.status(200).json({seguido: true});
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.delete("/:uid/seguir", async (req: Request, res: Response) => {
  try {
    const token = req.usuario?.uid;
    if (!token) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const uid = lerUid(req);
    if (!uid || uid === token) {
      res.status(400).json({erro: "não dá para seguir a si mesmo"});
      return;
    }

    await seguirRepository.deixarDeSeguir(token, uid);
    res.status(200).json({seguido: false});
  } catch (error) {
    responderErro(res, error);
  }
});

usuariosRouter.get("/:uid", async (req: Request, res: Response) => {
  try {
    const token = req.usuario?.uid;
    if (!token) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const uid = lerUid(req);
    if (!uid) {
      res.status(400).json({erro: "uid inválido"});
      return;
    }

    if (uid !== token) {
      const bloqueados = await bloqueioRepository.setDoPar(token);
      if (estaNoParBloqueado(bloqueados, uid)) {
        res.status(404).json({erro: ERRO_PERFIL_INDISPONIVEL});
        return;
      }
    }

    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }

    res.json(await paraPerfilPublico(perfil, token));
  } catch (error) {
    responderErro(res, error);
  }
});
