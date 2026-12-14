import express, {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {exigirMapaLiberado} from "../middleware/mapa-liberado";
import {gravarFoto} from "../lib/sugestoes-local/salvar-foto-fachada";
import {estaNoParBloqueado} from "../lib/moderacao";
import {param} from "../lib/params";
import {validarQueryMapa} from "../lib/mapa";
import {
  FOTO_MAX_BYTES,
  HORA_MS,
  INTERVALO_POSICAO_MS,
  MAX_RENOVACOES,
  RAIO_CHEGUEI_KM,
  arredondar,
  contaApta,
  distanciaMetros,
  geohash,
  montarRelampago,
  recusaDeCriacao,
  validarBodyCriar,
  validarPosicaoReacao,
} from "../lib/relampago";
import {
  aindaAtivo,
  invalidarCacheRelampagos,
  paraRelampagoMapa,
  relampagosDoMapa,
} from "../lib/relampago-servico";
import {enviarPushProximidade} from "../lib/relampago-push";
import {
  notificarRelampagoCheguei,
  notificarRelampagoMarcado,
} from "../lib/notificacoes";
import {apelidoExibicao} from "../lib/apelido";
import {erroDe, log} from "../lib/log";
import {cronSecretConfere} from "../lib/cron-secret";
import {
  bloqueioRepository,
  relampagoRepository,
  seguirRepository,
  usuarioRepository,
} from "../repositories";
import type {Relampago} from "../types/relampago";

/**
 * SPEC 083 — Rolê relâmpago (pin efêmero no Mapa).
 *
 * GET    /relampagos?lat&lng&raioKm     ativos no raio (polling do Mapa)
 * POST   /relampagos                    cria (GPS ≤ 80 m)
 * POST   /relampagos/posicao            última posição conhecida (E2)
 * GET|PUT /relampagos/aviso             opt-out do push de proximidade (E2)
 * POST   /relampagos/:id/reacao         indo | cheguei
 * DELETE /relampagos/:id/reacao
 * POST   /relampagos/:id/renovar        +1 h (máx. 2)
 * POST   /relampagos/:id/encerrar
 * DELETE /relampagos/:id/marcacao       "não estou aqui"
 * POST   /relampagos/:id/foto           (corpo binário, ver `relampagoFotoRouter`)
 * POST   /interno/relampagos/limpar     (cron, X-Cron-Secret)
 */
export const relampagosRouter = Router();
relampagosRouter.use(autenticar);
relampagosRouter.use(rateLimitAutenticado);
relampagosRouter.use(exigirMapaLiberado);

/** Foto: corpo binário (jpeg/webp), registrada antes do `express.json()` global. */
export const relampagoFotoRouter = Router({mergeParams: true});
relampagoFotoRouter.use(express.raw({type: ["image/jpeg", "image/webp"], limit: "2mb"}));
relampagoFotoRouter.use(autenticar);
relampagoFotoRouter.use(rateLimitAutenticado);
relampagoFotoRouter.use(exigirMapaLiberado);

/** Limpeza horária por cron (mesmo padrão dos stories). */
export const relampagoInternoRouter = Router();

const naoAutenticado = (res: Response): void => {
  res.status(401).json({erro: "Não autenticado"});
};
const naoEncontrado = (res: Response): void => {
  res.status(404).json({erro: "Rolê relâmpago não encontrado"});
};

const doBody = (req: Request): Record<string, unknown> =>
  (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;

/** Só os relâmpagos ativos no raio: é o que o Mapa consulta a cada 30 s. */
relampagosRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const query = validarQueryMapa(req.query);
    if ("erro" in query) {
      res.status(400).json({erro: query.erro});
      return;
    }
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    const relampagos = await relampagosDoMapa(
      uid,
      {lat: query.lat, lng: query.lng, raioKm: query.raioKm},
      bloqueados,
    );
    res.json({relampagos});
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const dados = validarBodyCriar(req.body);
    if ("erro" in dados) {
      res.status(400).json({erro: dados.erro});
      return;
    }
    const agora = Date.now();
    const [perfil, doCriador, bloqueados] = await Promise.all([
      usuarioRepository.buscarPorId(uid),
      relampagoRepository.listarPorCriador(uid),
      bloqueioRepository.setDoPar(uid),
    ]);
    const recusaConta = contaApta(perfil, agora);
    if (recusaConta) {
      res.status(403).json({erro: recusaConta});
      return;
    }
    const recusa = recusaDeCriacao(doCriador, agora);
    if (recusa) {
      res.status(409).json({erro: recusa});
      return;
    }
    const marcados = dados.marcados.filter((m) => m !== uid);
    if (marcados.length > 0) {
      if (marcados.some((m) => estaNoParBloqueado(bloqueados, m))) {
        res.status(400).json({erro: "Não é possível marcar essa pessoa"});
        return;
      }
      const vinculos = await seguirRepository.vinculosCom(uid, marcados);
      const naoAmigo = marcados.some((m) => {
        const v = vinculos.get(m);
        return !v || (!v.seguidoPorMim && !v.segueVoce);
      });
      if (naoAmigo) {
        res.status(400).json({
          erro: "Você só pode marcar amigos (quem você segue ou que te segue)",
        });
        return;
      }
    }
    const criado = await relampagoRepository.criar(
      montarRelampago(uid, {...dados, marcados}, agora),
    );
    invalidarCacheRelampagos();

    const nome = apelidoExibicao(perfil);
    await Promise.allSettled(
      criado.marcados.map((m) => notificarRelampagoMarcado(m, uid, criado.id, nome)),
    );
    // E2: atrás da flag; não atrasa o pin se falhar.
    await enviarPushProximidade(criado, agora);

    const [pin] = await paraRelampagoMapa([criado], uid, agora);
    res.status(201).json({relampago: pin});
  } catch (error) {
    responderErro(res, error);
  }
});

// --- E2: posição e aviso -----------------------------------------------------

relampagosRouter.post("/posicao", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const pos = validarPosicaoReacao(req.body);
    if ("erro" in pos) {
      res.status(400).json({erro: pos.erro});
      return;
    }
    const agora = Date.now();
    const atual = await relampagoRepository.buscarPosicao(uid);
    if (atual && agora - Date.parse(atual.atualizadoEm) < INTERVALO_POSICAO_MS) {
      res.status(204).end();
      return;
    }
    const lat = arredondar(pos.lat);
    const lng = arredondar(pos.lng);
    await relampagoRepository.gravarPosicao({
      uid,
      lat,
      lng,
      geohash: geohash(lat, lng, 6),
      atualizadoEm: new Date(agora).toISOString(),
    });
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.get("/aviso", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const pos = await relampagoRepository.buscarPosicao(uid);
    res.json({ativo: pos?.avisar !== false});
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.put("/aviso", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const ativo = doBody(req).ativo;
    if (typeof ativo !== "boolean") {
      res.status(400).json({erro: "ativo deve ser verdadeiro ou falso"});
      return;
    }
    await relampagoRepository.definirAviso(uid, ativo, new Date().toISOString());
    res.json({ativo});
  } catch (error) {
    responderErro(res, error);
  }
});

// --- Por relâmpago -----------------------------------------------------------

type Carregado = {r: Relampago; uid: string};

/** Carrega o relâmpago; responde 404 se sumiu, oculto ou de quem bloqueou/foi bloqueado. */
const carregar = async (req: Request, res: Response): Promise<Carregado | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    naoAutenticado(res);
    return null;
  }
  const r = await relampagoRepository.buscarPorId(param(req, "id"));
  if (!r || r.oculto) {
    naoEncontrado(res);
    return null;
  }
  if (r.criadorId !== uid) {
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    if (estaNoParBloqueado(bloqueados, r.criadorId)) {
      naoEncontrado(res);
      return null;
    }
  }
  return {r, uid};
};

const soCriadorAtivo = (c: Carregado, res: Response): boolean => {
  if (c.r.criadorId !== c.uid) {
    res.status(403).json({erro: "Só quem criou pode fazer isso"});
    return false;
  }
  if (!aindaAtivo(c.r)) {
    res.status(409).json({erro: "Este rolê relâmpago já acabou"});
    return false;
  }
  return true;
};

relampagosRouter.post("/:id/reacao", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    const agora = Date.now();
    const tipo = doBody(req).tipo;
    if (tipo !== "indo" && tipo !== "cheguei") {
      res.status(400).json({erro: "tipo deve ser indo ou cheguei"});
      return;
    }
    if (c.r.criadorId === c.uid) {
      res.status(400).json({erro: "Você criou este rolê relâmpago"});
      return;
    }
    if (!aindaAtivo(c.r, agora)) {
      res.status(409).json({erro: "Este rolê relâmpago já acabou"});
      return;
    }
    if (tipo === "cheguei") {
      const pos = validarPosicaoReacao(req.body);
      if ("erro" in pos) {
        res.status(400).json({erro: pos.erro});
        return;
      }
      if (distanciaMetros(pos, c.r) > RAIO_CHEGUEI_KM * 1000) {
        res.status(400).json({erro: "Chegue mais perto para marcar que chegou"});
        return;
      }
    }
    const iso = new Date(agora).toISOString();
    const resultado = await relampagoRepository.reagir(
      c.r.id,
      c.uid,
      tipo,
      iso,
      tipo === "indo" ? new Date(agora + 3 * HORA_MS).toISOString() : undefined,
    );
    if (tipo === "cheguei" && resultado.anterior !== "cheguei" &&
      (resultado.qtdCheguei === 1 || resultado.qtdCheguei === 5)) {
      // Push agrupado: 0 → 1 e ao chegar a 5. Falha de FCM não derruba a reação.
      await notificarRelampagoCheguei(c.r.criadorId, c.r.id, resultado.qtdCheguei)
        .catch((e) => log.warn("Relampago", "Falha no push de chegada", erroDe(e)));
    }
    invalidarCacheRelampagos();
    res.json({tipo, qtdIndo: resultado.qtdIndo, qtdCheguei: resultado.qtdCheguei});
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.delete("/:id/reacao", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    await relampagoRepository.removerReacao(param(req, "id"), uid);
    invalidarCacheRelampagos();
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.post("/:id/renovar", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c || !soCriadorAtivo(c, res)) return;
    if (c.r.renovacoes >= MAX_RENOVACOES) {
      res.status(409).json({erro: `Você já renovou ${MAX_RENOVACOES} vezes`});
      return;
    }
    const expiraEm = new Date(Date.parse(c.r.expiraEm) + HORA_MS).toISOString();
    await relampagoRepository.atualizar(c.r.id, {expiraEm, renovacoes: c.r.renovacoes + 1});
    invalidarCacheRelampagos();
    res.json({expiraEm, renovacoes: c.r.renovacoes + 1});
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.post("/:id/encerrar", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const r = await relampagoRepository.buscarPorId(param(req, "id"));
    if (!r) return naoEncontrado(res);
    if (r.criadorId !== uid) {
      res.status(403).json({erro: "Só quem criou pode fazer isso"});
      return;
    }
    // Idempotente.
    if (!r.encerradoEm) {
      await relampagoRepository.atualizar(r.id, {encerradoEm: new Date().toISOString()});
      invalidarCacheRelampagos();
    }
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

relampagosRouter.delete("/:id/marcacao", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const saiu = await relampagoRepository.sairDaMarcacao(param(req, "id"), uid);
    if (saiu) invalidarCacheRelampagos();
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

// Montado em `/relampagos/:id/foto`: aqui o caminho restante é "/".
relampagoFotoRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) return naoAutenticado(res);
    const r = await relampagoRepository.buscarPorId(param(req, "id"));
    if (!r || r.oculto) return naoEncontrado(res);
    if (r.criadorId !== uid) {
      res.status(403).json({erro: "Só quem criou pode fazer isso"});
      return;
    }
    const bytes = req.body;
    if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
      res.status(400).json({erro: "Envie uma imagem JPEG ou WebP"});
      return;
    }
    if (bytes.length > FOTO_MAX_BYTES) {
      res.status(413).json({erro: "Foto grande demais"});
      return;
    }
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const webp = bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP";
    if (!jpeg && !webp) {
      res.status(400).json({erro: "Envie uma imagem JPEG ou WebP"});
      return;
    }
    const fotoUrl = await gravarFoto(
      `relampagos/${r.id}/foto.jpg`,
      bytes,
      jpeg ? "image/jpeg" : "image/webp",
    );
    await relampagoRepository.atualizar(r.id, {fotoUrl});
    invalidarCacheRelampagos();
    res.json({fotoUrl});
  } catch (error) {
    responderErro(res, error);
  }
});

relampagoInternoRouter.post("/limpar", async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(401).json({erro: "Não autorizado"});
    return;
  }
  try {
    res.json(await relampagoRepository.limpar(Date.now()));
  } catch (error) {
    responderErro(res, error);
  }
});
