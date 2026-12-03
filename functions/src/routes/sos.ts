import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {carregarConfigRoleAoVivo} from "../lib/config-role-ao-vivo";
import {firestore} from "../lib/firebase-admin";
import {erroDe, log} from "../lib/log";
import {estaNoParBloqueado} from "../lib/moderacao";
import {notificarSos, notificarSosResposta} from "../lib/notificacoes";
import {param} from "../lib/params";
import {ehParticipanteAceito} from "../lib/participante-role";
import {
  atingiuTetoSos,
  destinatariosSos,
  lerConfigSos,
  podeResolverSos,
  segundosParaProximoSos,
  textoPushSos,
  textoPushSosResposta,
  ultimoEnvioSos,
  urlSos,
  validarDisparoSos,
} from "../lib/sos";
import {statusRole} from "../lib/status-role";
import {
  bloqueioRepository,
  configRepository,
  roleRepository,
  sosRepository,
  sosRespostaRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {Role} from "../types/role";
import type {
  ConfigSos,
  ListaSosRole,
  PessoaSos,
  PosicaoSos,
  Sos,
  SosItem,
} from "../types/sos";

/**
 * SPEC 073 — SOS no rolê. Todas com `autenticar`; uid só do token.
 * Flag `config/sos.ativo` desligada = 404 em todas.
 *
 * POST /roles/:id/sos      { tipo, mensagem?, lat?, lng?, precisaoM? }
 *   201 { sos, reenviado: false, destinatarios }  — criou
 *   200 { sos, reenviado: true, destinatarios }   — já havia um aberto: reenviou o alerta
 *   400 tipo/posição inválidos · 403 não participante · 409 fora do ao vivo
 *   429 { erro, retryEmSeg } intervalo · 429 { erro, retryEmSeg: null } teto do rolê
 * GET  /roles/:id/sos      { abertos, resolvidos (últimos 10), agora }
 * GET  /sos/:id            SosItem
 * POST /sos/:id/indo       { sos, criada }  — idempotente; push `sos_resposta` ao autor
 * POST /sos/:id/resolver   { sos, mudou }   — autor ou líder; idempotente
 */
export const sosRolesRouter = Router();
export const sosRouter = Router();

sosRouter.use(autenticar);
sosRouter.use(rateLimitAutenticado);

/** Montado junto de `/roles`: middleware por rota para não autenticar o resto duas vezes. */
const protegido = [autenticar, rateLimitAutenticado];

const LIMITE_PARTICIPANTES = 500;
const LIMITE_ABERTOS = 50;
const LIMITE_RESOLVIDOS = 10;
const CACHE_CONFIG_MS = 30 * 1000;

let cacheConfig: {valor: ConfigSos; ate: number} | null = null;

const carregarConfigSos = async (): Promise<ConfigSos> => {
  if (cacheConfig && cacheConfig.ate > Date.now()) return cacheConfig.valor;
  try {
    const valor = lerConfigSos(await configRepository.ler("sos"));
    cacheConfig = {valor, ate: Date.now() + CACHE_CONFIG_MS};
    return valor;
  } catch (error) {
    log.warn("Sos", "Falha ao ler config/sos — desligado", erroDe(error));
    return lerConfigSos(null);
  }
};

/** Testes. */
export const limparCacheConfigSos = (): void => {
  cacheConfig = null;
};

const ERRO_DESLIGADO = "Recurso indisponível";
const ERRO_SEM_ACESSO = "Só o líder e os pilotos confirmados usam o SOS do rolê";
const ERRO_SOS_NAO_ENCONTRADO = "SOS não encontrado";

/**
 * Última posição da SPEC 072 (`rolespresenca/{roleId}_{uid}`), lida direto e de forma
 * tolerante: doc ausente, sem coordenadas ou erro = sem posição.
 */
const posicaoDaPresenca = async (roleId: string, uid: string): Promise<PosicaoSos | null> => {
  try {
    const snap = await firestore.collection("rolespresenca").doc(`${roleId}_${uid}`).get();
    if (!snap.exists) return null;
    const d = snap.data() ?? {};
    if (typeof d.lat !== "number" || typeof d.lng !== "number") return null;
    const em = d.atualizadoEm && typeof d.atualizadoEm.toDate === "function" ?
      (d.atualizadoEm.toDate() as Date).toISOString() :
      typeof d.atualizadoEm === "string" ? d.atualizadoEm : undefined;
    return {
      lat: d.lat,
      lng: d.lng,
      precisaoM: typeof d.precisaoM === "number" ? d.precisaoM : null,
      ...(em ? {em} : {}),
    };
  } catch (error) {
    log.warn("Sos", "Falha ao ler presença do comboio", {roleId, uid, ...erroDe(error)});
    return null;
  }
};

const pessoaDe = (
  uid: string,
  usuarios: Map<string, {nome: string; apelido: string; fotoUrl: string}>,
): PessoaSos => {
  const u = usuarios.get(uid);
  return {uid, nome: apelidoExibicao(u), fotoUrl: u?.fotoUrl ?? ""};
};

/** Monta os itens da resposta: autor, quem está indo (sem bloqueados) e permissões. */
const montarItens = async (
  lista: Sos[],
  role: Pick<Role, "criadorId">,
  uid: string,
  bloqueados: ReadonlySet<string>,
): Promise<SosItem[]> => {
  if (lista.length === 0) return [];
  const respostas = await sosRespostaRepository.listarDosSos(lista.map((s) => s.id));
  const uids = new Set<string>();
  for (const sos of lista) {
    uids.add(sos.usuarioId);
    for (const r of respostas.get(sos.id) ?? []) uids.add(r.usuarioId);
  }
  const perfis = await usuarioRepository.buscarPorIds([...uids]);
  const usuarios = new Map(perfis.map((u) => [u.uid, u]));
  return lista.map((sos) => {
    const indo = (respostas.get(sos.id) ?? [])
      .filter((r) => !estaNoParBloqueado(bloqueados, r.usuarioId))
      .map((r) => pessoaDe(r.usuarioId, usuarios));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const {envios, ...resto} = sos;
    return {
      ...resto,
      autor: pessoaDe(sos.usuarioId, usuarios),
      indo,
      euEstouIndo: indo.some((p) => p.uid === uid),
      souAutor: sos.usuarioId === uid,
      possoResolver: podeResolverSos(sos, role, uid),
    };
  });
};

type Contexto = {uid: string; role: Role; config: ConfigSos};

/** Flag (404), rolê (404), participante (403). `null` = já respondeu. */
const carregarContexto = async (
  req: Request,
  res: Response,
  roleId: string,
): Promise<Contexto | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const config = await carregarConfigSos();
  if (!config.ativo) {
    res.status(404).json({erro: ERRO_DESLIGADO});
    return null;
  }
  const role = await roleRepository.buscarPorId(roleId);
  if (!role) {
    res.status(404).json({erro: "Rolê não encontrado"});
    return null;
  }
  if (!role.localizacaoAoVivo) {
    // SPEC 076 — rolê sem localização ao vivo não tem SOS.
    res.status(404).json({erro: ERRO_DESLIGADO});
    return null;
  }
  if (!(await ehParticipanteAceito(role, uid))) {
    res.status(403).json({erro: ERRO_SEM_ACESSO});
    return null;
  }
  return {uid, role, config};
};

const dispararPush = async (sos: Sos, role: Role, autorId: string): Promise<number> => {
  const [aceitos, bloqueados, autor] = await Promise.all([
    usuarioRoleRepository.listarConfirmadosDoRole(role.id, LIMITE_PARTICIPANTES),
    bloqueioRepository.setDoPar(autorId),
    usuarioRepository.buscarPorId(autorId),
  ]);
  const destinatarios = destinatariosSos({
    criadorId: role.criadorId,
    aceitos: aceitos.map((v) => v.usuarioId),
    autorId,
    bloqueados,
  });
  const texto = textoPushSos(apelidoExibicao(autor), sos.tipo, sos.mensagem, sos.lat !== null);
  try {
    await notificarSos(destinatarios, {
      roleId: role.id,
      title: texto.title,
      body: texto.body,
      url: urlSos(role.id, sos.id),
      autorUid: autorId,
    });
  } catch (error) {
    log.error("Sos", "Falha ao disparar push", {sosId: sos.id, ...erroDe(error)});
  }
  return destinatarios.length;
};

sosRolesRouter.post("/:id/sos", ...protegido, async (req: Request, res: Response) => {
  try {
    const ctx = await carregarContexto(req, res, param(req, "id"));
    if (!ctx) return;
    const {uid, role, config} = ctx;

    const configAoVivo = await carregarConfigRoleAoVivo();
    const agora = Date.now();
    if (statusRole(role, agora, configAoVivo) !== "ao_vivo") {
      res.status(409).json({erro: "O SOS só funciona com o rolê ao vivo"});
      return;
    }

    const corpo = validarDisparoSos(req.body, config);
    if (!corpo.ok) {
      res.status(400).json({erro: corpo.erro});
      return;
    }

    const meus = await sosRepository.listarDoUsuarioNoRole(role.id, uid);
    const retryEmSeg = segundosParaProximoSos(ultimoEnvioSos(meus), agora, config.intervaloMinSeg);
    if (retryEmSeg > 0) {
      res.status(429).json({
        erro: `Aguarde ${retryEmSeg} s para enviar outro SOS`,
        retryEmSeg,
      });
      return;
    }
    if (atingiuTetoSos(meus, config.maxPorRoleUsuario)) {
      res.status(429).json({erro: "Limite de SOS neste rolê atingido", retryEmSeg: null});
      return;
    }

    const posicao = corpo.posicao ?? await posicaoDaPresenca(role.id, uid);
    const aberto = meus.find((s) => s.status === "aberto");

    let sos: Sos | null;
    let reenviado = false;
    if (aberto) {
      sos = await sosRepository.registrarReenvio(aberto.id, posicao);
      reenviado = true;
    } else {
      sos = await sosRepository.criar({
        roleId: role.id,
        usuarioId: uid,
        tipo: corpo.tipo,
        mensagem: corpo.mensagem,
        posicao,
      });
    }
    if (!sos) {
      res.status(404).json({erro: ERRO_SOS_NAO_ENCONTRADO});
      return;
    }

    const destinatarios = await dispararPush(sos, role, uid);
    log.info("Sos", reenviado ? "SOS reenviado" : "SOS criado", {
      sosId: sos.id,
      roleId: role.id,
      usuarioId: uid,
      tipo: sos.tipo,
      comPosicao: sos.lat !== null,
      destinatarios,
    });
    const [item] = await montarItens([sos], role, uid, new Set());
    res.status(reenviado ? 200 : 201).json({sos: item, reenviado, destinatarios});
  } catch (error) {
    responderErro(res, error);
  }
});

sosRolesRouter.get("/:id/sos", ...protegido, async (req: Request, res: Response) => {
  try {
    const ctx = await carregarContexto(req, res, param(req, "id"));
    if (!ctx) return;
    const {uid, role} = ctx;
    const [abertos, resolvidos, bloqueados] = await Promise.all([
      sosRepository.listarDoRole(role.id, "aberto", LIMITE_ABERTOS),
      sosRepository.listarDoRole(role.id, "resolvido", LIMITE_RESOLVIDOS),
      bloqueioRepository.setDoPar(uid),
    ]);
    const visivel = (s: Sos) => !estaNoParBloqueado(bloqueados, s.usuarioId);
    const dto: ListaSosRole = {
      abertos: await montarItens(abertos.filter(visivel), role, uid, bloqueados),
      resolvidos: await montarItens(resolvidos.filter(visivel), role, uid, bloqueados),
      agora: new Date().toISOString(),
    };
    res.json(dto);
  } catch (error) {
    responderErro(res, error);
  }
});

/** Carrega SOS + contexto do rolê; bloqueado com o autor = 404. */
const carregarSos = async (
  req: Request,
  res: Response,
): Promise<(Contexto & {sos: Sos; bloqueados: Set<string>}) | null> => {
  const sos = await sosRepository.buscarPorId(param(req, "id"));
  if (!sos) {
    // Flag desligada também responde 404; não vaza existência.
    res.status(404).json({erro: ERRO_SOS_NAO_ENCONTRADO});
    return null;
  }
  const ctx = await carregarContexto(req, res, sos.roleId);
  if (!ctx) return null;
  const bloqueados = await bloqueioRepository.setDoPar(ctx.uid);
  if (estaNoParBloqueado(bloqueados, sos.usuarioId)) {
    res.status(404).json({erro: ERRO_SOS_NAO_ENCONTRADO});
    return null;
  }
  return {...ctx, sos, bloqueados};
};

sosRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarSos(req, res);
    if (!ctx) return;
    const [item] = await montarItens([ctx.sos], ctx.role, ctx.uid, ctx.bloqueados);
    res.json(item);
  } catch (error) {
    responderErro(res, error);
  }
});

sosRouter.post("/:id/indo", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarSos(req, res);
    if (!ctx) return;
    const {uid, role, sos, bloqueados} = ctx;
    if (sos.usuarioId === uid) {
      res.status(400).json({erro: "Você é quem pediu ajuda"});
      return;
    }
    if (sos.status !== "aberto") {
      res.status(409).json({erro: "Este SOS já foi resolvido"});
      return;
    }

    const {criada} = await sosRespostaRepository.registrarIndo(sos, uid);
    if (criada) {
      try {
        // `sos_resposta` respeita o silenciamento do autor no rolê (`usersrole.notificar`).
        const vinculo = sos.usuarioId === role.criadorId ?
          null :
          await usuarioRoleRepository.buscarPorUsuarioERole(sos.usuarioId, role.id);
        if (vinculo?.notificar !== false) {
          const quem = await usuarioRepository.buscarPorId(uid);
          const texto = textoPushSosResposta(apelidoExibicao(quem));
          await notificarSosResposta(sos.usuarioId, {
            roleId: role.id,
            title: texto.title,
            body: texto.body,
            url: urlSos(role.id, sos.id),
            atorUid: uid,
          });
        }
      } catch (error) {
        log.warn("Sos", "Falha no push sos_resposta", {sosId: sos.id, ...erroDe(error)});
      }
    }
    const [item] = await montarItens([sos], role, uid, bloqueados);
    res.json({sos: item, criada});
  } catch (error) {
    responderErro(res, error);
  }
});

sosRouter.post("/:id/resolver", async (req: Request, res: Response) => {
  try {
    const ctx = await carregarSos(req, res);
    if (!ctx) return;
    const {uid, role, sos, bloqueados} = ctx;
    if (!podeResolverSos(sos, role, uid)) {
      res.status(403).json({erro: "Só quem pediu ajuda ou o líder marca como resolvido"});
      return;
    }
    const resultado = await sosRepository.resolver(sos.id, uid);
    if (!resultado) {
      res.status(404).json({erro: ERRO_SOS_NAO_ENCONTRADO});
      return;
    }
    if (resultado.mudou) {
      log.info("Sos", "SOS resolvido", {sosId: sos.id, roleId: role.id, por: uid});
    }
    const [item] = await montarItens([resultado.sos], role, uid, bloqueados);
    res.json({sos: item, mudou: resultado.mudou});
  } catch (error) {
    responderErro(res, error);
  }
});
