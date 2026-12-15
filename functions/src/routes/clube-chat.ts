import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {
  avisoDaFaixa,
  corpoPushAviso,
  corpoPushMensagem,
  diaSaoPaulo,
  ERRO_ANEXO_INVALIDO,
  ERRO_LIMITE_AVISOS,
  ERRO_MENSAGEM_AUSENTE,
  ERRO_NAO_MEMBRO_CHAT,
  ERRO_CHAT_ARQUIVADO,
  ERRO_SEM_PERMISSAO_APAGAR,
  LIMITE_AVISOS_DIA,
  lerAnexoPedido,
  PAGINA_CHAT,
  paraAnexo,
  podeApagarMensagem,
  podeEnviarAviso,
  podeEscreverNoChat,
  TETO_NOVAS,
  validarEnvio,
  validarTextoChat,
} from "../lib/clube-chat";
import {
  ERRO_CLUBE_AUSENTE,
  ERRO_SO_DIRETORIA,
  ehFalha,
  podeGerirMembros,
} from "../lib/motoclube";
import {erroDe, log} from "../lib/log";
import {nomeAtor} from "../lib/motoclube-servico";
import {notificarAvisoClube, notificarMensagemClube} from "../lib/notificacoes";
import {
  clubeChatRepository,
  eventoRepository,
  motoclubeRepository,
  roleRepository,
  usuarioRepository,
} from "../repositories";
import type {
  AnexoAviso,
  MembroMotoclube,
  MensagemClube,
  Motoclube,
  PapelMotoclube,
} from "../types/motoclube";
import type {Usuario} from "../types/usuario";

/**
 * SPEC 086 — chat do clube. Montado em `/clubes/:clubeId/chat`. Uid só do
 * token. Só membro ativo acessa; ex-membro de clube arquivado só lê.
 *
 * GET    /                         estado do chat
 * GET    /mensagens?antes=         30 por página, da mais nova para a mais antiga
 * POST   /mensagens                {tipo: normal|aviso, texto, anexo?}
 * DELETE /mensagens/:id
 * POST   /mensagens/:id/ciente
 * GET    /mensagens/:id/cientes    (líder, admin)
 * GET    /anexos                   (líder, admin) rolês e eventos futuros do clube
 * POST   /lido
 * PATCH  /silenciar                {silenciado}
 */
export const clubeChatRouter = Router({mergeParams: true});

clubeChatRouter.use(autenticar);
clubeChatRouter.use(rateLimitAutenticado);

const corpo = (req: Request): Record<string, unknown> =>
  req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};

const lerParam = (req: Request, nome: string): string => {
  const v = req.params[nome];
  return typeof v === "string" ? v.trim() : "";
};

type Ctx = {
  uid: string;
  clube: Motoclube;
  membro: MembroMotoclube;
  papel: PapelMotoclube;
  arquivado: boolean;
};

/** Carrega clube e vínculo. Quem não é membro (ou saiu) recebe 403. */
const carregar = async (req: Request, res: Response): Promise<Ctx | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const clubeId = lerParam(req, "clubeId");
  const [clube, membro] = await Promise.all([
    motoclubeRepository.buscarPorId(clubeId),
    motoclubeRepository.membro(clubeId, uid),
  ]);
  if (!clube) {
    res.status(404).json({erro: ERRO_CLUBE_AUSENTE});
    return null;
  }
  const arquivado = clube.status === "arquivado";
  const vale = membro && (membro.status === "ativo" ||
    (arquivado && membro.motivoEncerramento === "arquivado"));
  if (!membro || !vale) {
    res.status(403).json({erro: ERRO_NAO_MEMBRO_CHAT});
    return null;
  }
  return {uid, clube, membro, papel: membro.papel, arquivado};
};

const contexto = (c: Ctx) => ({
  papel: c.papel,
  chatAberto: c.clube.chatAberto,
  arquivado: c.arquivado,
  semLider: c.clube.semLider || !c.clube.liderId,
});

const pessoa = (u: Usuario | undefined, uid: string) => ({
  uid,
  nome: u?.nome ?? "",
  apelido: apelidoExibicao(u),
  fotoUrl: u?.fotoUrl ?? "",
});

const textoDoAviso = (m: MensagemClube): string => m.apagada ? "" : m.texto;

clubeChatRouter.get("/", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    const ctx = contexto(c);
    const estado = await clubeChatRepository.estado(c.clube.id);
    const avisoId = avisoDaFaixa(estado, new Date());
    const aviso = avisoId ? await clubeChatRepository.buscarMensagem(c.clube.id, avisoId) : null;
    res.json({
      clube: {
        id: c.clube.id,
        slug: c.clube.slug,
        nome: c.clube.nome,
        sigla: c.clube.sigla,
        brasaoUrl: c.clube.brasaoUrl,
        tipo: c.clube.tipo,
        totalMembros: c.clube.totalMembros,
      },
      chatAberto: c.clube.chatAberto,
      arquivado: c.arquivado,
      meuPapel: c.papel,
      podeEscrever: podeEscreverNoChat(ctx),
      podeAvisar: podeEnviarAviso(ctx),
      podeGerir: podeGerirMembros(c.papel) && !c.arquivado,
      silenciado: c.membro.chatSilenciado,
      ultimoAviso: aviso && !aviso.apagada ?
        {id: aviso.id, texto: textoDoAviso(aviso), criadaEm: aviso.criadaEm} :
        null,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.get("/mensagens", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    const antesBruto = typeof req.query.antes === "string" ? req.query.antes.trim() : "";
    const antes = antesBruto && Number.isFinite(Date.parse(antesBruto)) ? antesBruto : null;
    const lista = await clubeChatRepository.listarMensagens(c.clube.id, antes, PAGINA_CHAT);
    const autores = [...new Set(lista.flatMap((m) => m.autorId ? [m.autorId] : []))];
    const [usuarios, membros] = await Promise.all([
      usuarioRepository.buscarPorIds(autores),
      motoclubeRepository.listarMembrosAtivos(c.clube.id),
    ]);
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const porMembro = new Map(membros.map((m) => [m.usuarioId, m]));
    const diretoria = podeGerirMembros(c.papel);
    const itens = lista.map((m) => {
      const autor = m.autorId ? {
        ...pessoa(porUid.get(m.autorId), m.autorId),
        papel: porMembro.get(m.autorId)?.papel ?? null,
        cargo: porMembro.get(m.autorId)?.cargo ?? null,
      } : null;
      return {
        id: m.id,
        tipo: m.tipo,
        autor,
        texto: m.texto,
        evento: m.evento,
        anexo: m.anexo,
        apagada: m.apagada,
        criadaEm: m.criadaEm,
        ...(m.tipo === "aviso" ? {
          cienteEu: m.cientes.includes(c.uid),
          totalCientes: diretoria ? m.cientes.length : null,
          totalMembros: diretoria ? c.clube.totalMembros : null,
        } : {}),
      };
    });
    res.json({
      itens,
      proximoCursor: lista.length === PAGINA_CHAT ? lista[lista.length - 1].criadaEm : null,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

/** Rolê ou evento do próprio clube, ainda por acontecer. */
const resolverAnexo = async (
  clubeId: string,
  pedido: {tipo: "role" | "evento"; id: string},
): Promise<AnexoAviso | null> => {
  if (pedido.tipo === "role") {
    const role = await roleRepository.buscarPorId(pedido.id);
    if (!role || role.motoclubeId !== clubeId) return null;
    return paraAnexo("role", {
      id: role.id,
      titulo: role.titulo,
      capaUrl: role.fotoCapaUrl || null,
      data: role.dataHoraSaida,
    });
  }
  const evento = await eventoRepository.buscarPorId(pedido.id);
  if (!evento || evento.motoclubeId !== clubeId) return null;
  return paraAnexo("evento", {
    id: evento.id,
    titulo: evento.titulo,
    capaUrl: evento.fotoCapaUrl || null,
    data: evento.dataHoraAbertura,
  });
};

clubeChatRouter.post("/mensagens", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    const b = corpo(req);
    const envio = validarEnvio(b.tipo, contexto(c));
    if (!envio.ok) {
      res.status(envio.status).json({erro: envio.erro});
      return;
    }
    const texto = validarTextoChat(b.texto);
    if (ehFalha(texto)) {
      res.status(texto.status).json({erro: texto.erro});
      return;
    }
    let anexo: AnexoAviso | null = null;
    if (envio.tipo === "aviso") {
      const pedido = lerAnexoPedido(b.anexo);
      if (ehFalha(pedido)) {
        res.status(pedido.status).json({erro: pedido.erro});
        return;
      }
      if (pedido) {
        anexo = await resolverAnexo(c.clube.id, pedido);
        if (!anexo) {
          res.status(400).json({erro: ERRO_ANEXO_INVALIDO});
          return;
        }
      }
    }
    const agora = new Date();
    const r = await clubeChatRepository.criarMensagem(
      c.clube.id,
      {tipo: envio.tipo, autorId: c.uid, texto, anexo},
      {dia: diaSaoPaulo(agora), limiteAvisos: LIMITE_AVISOS_DIA, agora},
    );
    if (!r.ok) {
      res.status(429).json({erro: ERRO_LIMITE_AVISOS});
      return;
    }
    // Quem escreve já leu até aqui: a própria mensagem não conta como nova.
    await clubeChatRepository.marcarLido(c.clube.id, c.uid, new Date(agora.getTime() + 1))
      .catch((error) => log.warn("ClubeChat", "Falha ao marcar lido", erroDe(error)));
    await dispararPush(c, r.mensagem).catch((error) =>
      log.warn("ClubeChat", "Falha ao enviar push", {clubeId: c.clube.id, ...erroDe(error)}));
    log.info("ClubeChat", "Mensagem enviada", {
      clubeId: c.clube.id,
      tipo: envio.tipo,
      mensagemId: r.mensagem.id,
    });
    res.status(201).json({id: r.mensagem.id, criadaEm: r.mensagem.criadaEm});
  } catch (error) {
    responderErro(res, error);
  }
});

/** Aviso: todos (menos o autor). Normal: menos o autor e quem silenciou. */
const dispararPush = async (c: Ctx, m: MensagemClube): Promise<void> => {
  const membros = (await motoclubeRepository.listarMembrosAtivos(c.clube.id))
    .filter((x) => x.usuarioId !== c.uid);
  if (m.tipo === "aviso") {
    await notificarAvisoClube(membros.map((x) => x.usuarioId), {
      clubeId: c.clube.id,
      mensagemId: m.id,
      nomeClube: c.clube.nome,
      corpo: corpoPushAviso(m.texto, m.anexo),
      atorUid: c.uid,
    });
    return;
  }
  const autor = nomeAtor(await usuarioRepository.buscarPorId(c.uid));
  const porUid = new Map(membros.map((x) => [x.usuarioId, x]));
  await notificarMensagemClube(
    membros.filter((x) => !x.chatSilenciado).map((x) => x.usuarioId),
    {
      clubeId: c.clube.id,
      mensagemId: m.id,
      nomeClube: c.clube.nome,
      atorUid: c.uid,
      corpoDe: async (uid) => {
        const naoLidas = await clubeChatRepository.contarDesde(
          c.clube.id,
          porUid.get(uid)?.ultimaLeituraChatEm ?? null,
          TETO_NOVAS,
        );
        return corpoPushMensagem(autor, m.texto, naoLidas);
      },
    },
  );
};

clubeChatRouter.delete("/mensagens/:id", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    if (c.arquivado) {
      res.status(409).json({erro: ERRO_CHAT_ARQUIVADO});
      return;
    }
    const m = await clubeChatRepository.buscarMensagem(c.clube.id, lerParam(req, "id"));
    if (!m) {
      res.status(404).json({erro: ERRO_MENSAGEM_AUSENTE});
      return;
    }
    if (!podeApagarMensagem(c.uid, c.papel, m.autorId, m.tipo)) {
      res.status(403).json({erro: ERRO_SEM_PERMISSAO_APAGAR});
      return;
    }
    await clubeChatRepository.apagarMensagem(c.clube.id, m.id, c.uid);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.post("/mensagens/:id/ciente", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    if (c.arquivado || c.membro.status !== "ativo") {
      res.status(409).json({erro: ERRO_CHAT_ARQUIVADO});
      return;
    }
    const ok = await clubeChatRepository.marcarCiente(c.clube.id, lerParam(req, "id"), c.uid);
    if (!ok) {
      res.status(404).json({erro: ERRO_MENSAGEM_AUSENTE});
      return;
    }
    res.json({ok: true});
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.get("/mensagens/:id/cientes", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    if (!podeGerirMembros(c.papel)) {
      res.status(403).json({erro: ERRO_SO_DIRETORIA});
      return;
    }
    const m = await clubeChatRepository.buscarMensagem(c.clube.id, lerParam(req, "id"));
    if (!m || m.tipo !== "aviso") {
      res.status(404).json({erro: ERRO_MENSAGEM_AUSENTE});
      return;
    }
    const membros = await motoclubeRepository.listarMembrosAtivos(c.clube.id);
    const uids = membros.map((x) => x.usuarioId).filter((u) => u !== m.autorId);
    const usuarios = await usuarioRepository.buscarPorIds(uids);
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const todos = uids.filter((u) => porUid.has(u)).map((u) => pessoa(porUid.get(u), u));
    const ciente = new Set(m.cientes);
    res.json({
      cientes: todos.filter((p) => ciente.has(p.uid)),
      pendentes: todos.filter((p) => !ciente.has(p.uid)),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.get("/anexos", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    if (!podeGerirMembros(c.papel)) {
      res.status(403).json({erro: ERRO_SO_DIRETORIA});
      return;
    }
    const agora = Date.now();
    const [roles, eventos] = await Promise.all([
      roleRepository.listarPorMotoclube(c.clube.id),
      eventoRepository.listarFuturos(),
    ]);
    const itens = [
      ...roles
        .filter((r) => !r.encerradoEm && Date.parse(r.dataHoraSaida) > agora)
        .map((r) => ({
          tipo: "role" as const,
          id: r.id,
          titulo: r.titulo,
          capaUrl: r.fotoCapaUrl || null,
          data: r.dataHoraSaida,
        })),
      ...eventos
        .filter((e) => e.motoclubeId === c.clube.id && !e.cancelada)
        .map((e) => ({
          tipo: "evento" as const,
          id: e.id,
          titulo: e.titulo,
          capaUrl: e.fotoCapaUrl || null,
          data: e.dataHoraAbertura,
        })),
    ].sort((a, b) => a.data.localeCompare(b.data));
    res.json({itens: itens.slice(0, 30)});
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.post("/lido", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    if (c.membro.status === "ativo") {
      await clubeChatRepository.marcarLido(c.clube.id, c.uid, new Date());
    }
    res.json({ok: true});
  } catch (error) {
    responderErro(res, error);
  }
});

clubeChatRouter.patch("/silenciar", async (req: Request, res: Response) => {
  try {
    const c = await carregar(req, res);
    if (!c) return;
    const silenciado = corpo(req).silenciado;
    if (typeof silenciado !== "boolean") {
      res.status(400).json({erro: "silenciado inválido"});
      return;
    }
    if (c.membro.status !== "ativo") {
      res.status(409).json({erro: ERRO_CHAT_ARQUIVADO});
      return;
    }
    await clubeChatRepository.silenciar(c.clube.id, c.uid, silenciado);
    res.json({silenciado});
  } catch (error) {
    responderErro(res, error);
  }
});
