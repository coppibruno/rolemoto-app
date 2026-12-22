import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {ehFotografo} from "../lib/organizador";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apagarEvento} from "../lib/apagar-catalogo";
import {filtrarEventosFeed} from "../lib/feed-filtros";
import {escolherUmaPorSerie} from "../lib/serie-evento";
import {
  agendarTodas,
  ajustarOcorrencia,
  anexarRecorrencia,
  bodyTemAjuste,
  cancelarTodas,
  buscarEventoPorIdOuSerie,
} from "../lib/serie-evento-operacao";
import {validarEdicaoEvento, validarPublicacaoEvento} from "../lib/validar-evento";
import {validarQueryGeoOpcional} from "../lib/feed-query";
import {erroDe, log} from "../lib/log";
import {param} from "../lib/params";
import {removerAtividadesDoAlvo} from "../lib/atividade-gancho";
import {
  blocoParticipantesEvento,
  blocoVazio,
  enriquecerParticipantesEventos,
  listarParticipantesEvento,
} from "../lib/participantes";
import {avisarEventoRemarcado, cancelarEventoComAviso} from "../lib/cancelar-evento";
import {lerFlyerDoUsuario, registrarCorrecoesFlyer} from "../lib/ler-flyer-servico";
import {eventoAceitaPedidoDono} from "../lib/pedido-dono";
import {resolverIntervaloQuando} from "../lib/quando";
import {omitirBloqueados} from "../lib/moderacao";
import {
  bloqueioRepository,
  eventoRepository,
  localRepository,
  motoclubeRepository,
  ofertaLocalRepository,
  pedidoDonoRepository,
  pedidoEventoRepository,
  usuarioEventoFeedbackRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import {agendarAvisoEvento, agendarLembreteEvento} from "../lib/lembretes";
import {aoVivoPorEvento, detalheStoriesEvento, eventoEstaAoVivo} from "../lib/story-local";
import {inscricaoEventoRouter} from "./inscricao-evento";
import {conviteEventoRouter} from "./convite-evento";
import {albumEventoRouter} from "./album-evento";
import {avaliacaoEventoRouter} from "./avaliacao-evento";
import {eventosPainelRouter} from "./eventos-painel";
import {storiesEventoRouter} from "./stories-evento";
import {apelidoExibicao} from "../lib/apelido";
import {podePublicarAlbum, podeRemoverAlbum} from "../lib/album-evento";
import {
  ERRO_GERENCIAR_EVENTO,
  podeGerenciarEvento,
  resolverClubeDoEvento,
} from "../lib/permissao-evento";
import {avisarNovoEventoDoClube} from "../lib/motoclube-servico";
import {aplicarSigiloEventos, leitorDe} from "../lib/sigilo-evento";
import {aprovadorDoEvento, validarModoComClube} from "../lib/participacao-evento";
import type {Evento} from "../types/evento";
import {clubesDoUsuario} from "../lib/motoclube";
import {papelNoLocal} from "../lib/dono-local";
import {
  conflitoRegiao,
  escolherDestaque,
  impulsionamentoAtivo,
  terminoDoEvento,
  validarImpulsionamento,
} from "../lib/evento-impulsionado";
import {validarCupomEvento} from "../lib/cupom-evento";
import {
  anexarCuponsFeed,
  cupomDoDetalhe,
  semCamposInternos,
} from "../lib/cupom-evento-servico";

/**
 * REST de eventos (destino fixo).
 *
 * GET    /eventos
 * GET    /eventos/:id
 * GET    /eventos/:id/participantes
 * POST   /eventos   (admin; líder de motoclube, só do próprio clube; organizador, sem clube)
 * PATCH  /eventos/:id (admin, líder atual do clube ou o organizador que criou)
 * DELETE /eventos/:id (admin, líder atual do clube ou o organizador que criou)
 * GET|POST|DELETE /eventos/:id/inscricao
 * POST   /eventos/:id/convites/situacao
 * POST   /eventos/:id/convites
 * GET|POST /eventos/:id/avaliacoes
 * GET    /eventos/:id/avaliacao
 */
export const eventosRouter = Router();

const ERRO_APAGAR_COM_INSCRITOS =
  "Este evento tem inscritos. Cancele o evento para avisar todo mundo.";

eventosRouter.use(autenticar);
eventosRouter.use(rateLimitAutenticado);
eventosRouter.use(inscricaoEventoRouter);
eventosRouter.use(conviteEventoRouter);
eventosRouter.use(albumEventoRouter);
eventosRouter.use(eventosPainelRouter);
eventosRouter.use(avaliacaoEventoRouter);
eventosRouter.use(storiesEventoRouter);

const idFeedbackEvento = (usuarioId: string, eventoId: string): string =>
  `${usuarioId}_${eventoId}`;

const marcarInscritos = async <T extends {id: string}>(
  itens: T[],
  uid: string,
): Promise<(T & {inscrito: boolean})[]> => {
  if (itens.length === 0) {
    return [];
  }
  const inscricoes = await usuarioEventoRepository.listarPorUsuario(uid);
  const idsFeed = new Set(itens.map((item) => item.id));
  const inscritos = new Set(
    inscricoes
      .filter((inscricao) => idsFeed.has(inscricao.eventoId))
      .map((inscricao) => inscricao.eventoId),
  );
  return itens.map((item) => ({
    ...item,
    inscrito: inscritos.has(item.id),
  }));
};

/** Horário e local escondidos de quem ainda não entrou + a situação do botão. */
const comSigilo = async <T extends Evento & {inscrito: boolean}>(itens: T[], uid: string) =>
  aplicarSigiloEventos(
    itens,
    await leitorDe(uid),
    new Set(itens.filter((item) => item.inscrito).map((item) => item.id)),
  );

const marcarAvaliados = async <T extends {id: string}>(
  itens: T[],
  uid: string,
): Promise<(T & {avaliado: boolean})[]> => {
  if (itens.length === 0) {
    return [];
  }
  const ids = itens.map((item) => idFeedbackEvento(uid, item.id));
  const docs = await usuarioEventoFeedbackRepository.buscarPorIds(ids);
  const avaliados = new Set(docs.map((doc) => doc.eventoId));
  return itens.map((item) => ({
    ...item,
    avaliado: avaliados.has(item.id),
  }));
};

/** Papel de quem edita o cupom: admin ou dono do local do evento (SPEC 089 Q17). */
const editorDoCupom = async (
  uid: string,
  localId: string | null,
): Promise<{admin: boolean; donoDoLocal: boolean}> => {
  const achado = localId ? await localRepository.buscarComDono(localId) : null;
  const papel = await papelNoLocal(uid, achado?.donoId ?? null);
  return {admin: papel.admin, donoDoLocal: papel.dono};
};

/** 400/403/409 quando o corpo traz `cupomEvento` inválido; `null` quando ok. */
const erroCupomDoBody = async (
  uid: string,
  cupom: unknown,
  evento: Pick<Evento, "serieId" | "localId">,
) => {
  if (!cupom || typeof cupom !== "object") {
    return {status: 400 as const, erro: "cupomEvento inválido"};
  }
  const {ofertaId} = cupom as Record<string, unknown>;
  const oferta = typeof ofertaId === "string" ?
    await ofertaLocalRepository.buscarPorId(ofertaId) :
    null;
  return validarCupomEvento(
    {ofertaId},
    evento,
    oferta,
    await editorDoCupom(uid, evento.localId),
  );
};

const resolverLocalIdPost = async (
  body: unknown,
): Promise<{ok: true; localId: string | null} | {ok: false; erro: string}> => {
  if (!body || typeof body !== "object") {
    return {ok: true, localId: null};
  }
  const valor = (body as Record<string, unknown>).localId;
  if (valor === undefined || valor === null || valor === "") {
    return {ok: true, localId: null};
  }
  if (typeof valor !== "string") {
    return {ok: false, erro: "local não encontrado"};
  }
  const local = await localRepository.buscarPorId(valor.trim());
  if (!local) {
    return {ok: false, erro: "local não encontrado"};
  }
  return {ok: true, localId: local.id};
};

const resolverLocalIdPatch = async (
  body: unknown,
): Promise<{ok: true; localId: string | null} | {ok: false; erro: string}> => {
  if (!body || typeof body !== "object" || !("localId" in body)) {
    return {ok: false, erro: "localId é obrigatório"};
  }
  const valor = (body as Record<string, unknown>).localId;
  if (valor === null) {
    return {ok: true, localId: null};
  }
  if (typeof valor !== "string") {
    return {ok: false, erro: "localId é obrigatório"};
  }
  const id = valor.trim();
  if (!id) {
    return {ok: false, erro: "local não encontrado"};
  }
  const local = await localRepository.buscarPorId(id);
  if (!local) {
    return {ok: false, erro: "local não encontrado"};
  }
  return {ok: true, localId: local.id};
};

const comAoVivo = async <T extends {id: string; localId: string | null}>(
  itens: T[],
): Promise<Array<T & {aoVivo: boolean}>> => {
  if (itens.length === 0) {
    return [];
  }
  const mapa = await aoVivoPorEvento(itens);
  return itens.map((item) => ({
    ...item,
    aoVivo: mapa.get(item.id) ?? false,
  }));
};

/**
 * Enriquece a lista e põe o destaque (SPEC 089) no topo. O destaque só vale se
 * já passou pelos filtros da listagem (`eventos` é a lista filtrada).
 */
const responderFeed = async (
  eventos: Evento[],
  uid: string,
  ponto: {lat: number; lng: number} | null,
) => {
  const agora = new Date();
  const ativos = (await eventoRepository.listarImpulsionadosAtivos(agora))
    .filter((e) => impulsionamentoAtivo(e, agora));
  const ids = new Set(eventos.map((e) => e.id));
  const destaque = escolherDestaque(ativos.filter((e) => ids.has(e.id)), ponto);
  const ordenados = destaque ?
    [
      ...eventos.filter((e) => e.id === destaque.id),
      ...eventos.filter((e) => e.id !== destaque.id),
    ] :
    eventos;
  const [comInscrito, participantesPorEvento] = await Promise.all([
    marcarInscritos(ordenados, uid),
    enriquecerParticipantesEventos(ordenados.map((e) => e.id)),
  ]);
  const comAvaliado = await marcarAvaliados(comInscrito, uid);
  const comStory = await comAoVivo(comAvaliado);
  const comRecorrencia = await anexarRecorrencia(
    comStory.map((item) => ({
      ...item,
      participantes: participantesPorEvento.get(item.id) ?? blocoVazio(),
    })),
  );
  const comCupom = await anexarCuponsFeed(await comSigilo(comRecorrencia, uid), agora);
  return comCupom.map((item) => ({
    ...item,
    destaque: destaque !== null && item.id === destaque.id,
  }));
};

eventosRouter.get("/", async (req: Request, res: Response) => {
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

    if (!query) {
      const bloqueados = await bloqueioRepository.setDoPar(uid);
      const eventos = omitirBloqueados(
        escolherUmaPorSerie(
          await eventoRepository.listarFuturos(),
          new Date(),
        ),
        bloqueados,
        (evento) => evento.criadorId,
      ).sort((a, b) => a.dataHoraAbertura.localeCompare(b.dataHoraAbertura));
      res.json(await responderFeed(eventos, uid, null));
      return;
    }

    const intervalo = resolverIntervaloQuando(query.quando, query.data);
    const [listados, bloqueados] = await Promise.all([
      eventoRepository.listarFuturos({
        dataInicioIso: intervalo.dataInicioIso,
        dataFimIso: intervalo.dataFimIso,
      }),
      bloqueioRepository.setDoPar(uid),
    ]);
    const itens = omitirBloqueados(
      escolherUmaPorSerie(
        filtrarEventosFeed(
          listados,
          {lat: query.lat, lng: query.lng, raioKm: query.raioKm},
          query.q,
        ),
        new Date(),
      ),
      bloqueados,
      (evento) => evento.criadorId,
    ).sort((a, b) => a.dataHoraAbertura.localeCompare(b.dataHoraAbertura));
    res.json(await responderFeed(itens, uid, {lat: query.lat, lng: query.lng}));
  } catch (error) {
    responderErro(res, error);
  }
});

const DIAS_PASSADOS_ADMIN = 60;
const LIMITE_PASSADOS_ADMIN = 50;

/** Admin: ocorrências encerradas nos últimos 60 dias (fotógrafo / álbum). */
eventosRouter.get("/admin/passados", exigirAdmin, async (req: Request, res: Response) => {
  try {
    if (!req.usuario?.uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const agora = new Date();
    const desde = new Date(agora.getTime() - DIAS_PASSADOS_ADMIN * 24 * 60 * 60 * 1000);
    const eventos = await eventoRepository.listarEncerradosRecentes(
      desde.toISOString(),
      agora.toISOString(),
      LIMITE_PASSADOS_ADMIN,
    );

    res.json(
      eventos.map((evento) => ({
        id: evento.id,
        titulo: evento.titulo,
        dataHoraAbertura: evento.dataHoraAbertura,
        dataHoraEncerramento: evento.dataHoraEncerramento,
        localNome: evento.local.nome,
        fotoCapaUrl: evento.fotoCapaUrl,
        cancelada: evento.cancelada,
        totalAlbuns: evento.albuns.length,
      })),
    );
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.get("/:id/participantes", async (req: Request, res: Response) => {
  try {
    if (!req.usuario?.uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const evento = await buscarEventoPorIdOuSerie(param(req, "id"));
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }

    const lista = await listarParticipantesEvento(evento.id);
    res.json(lista);
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const evento = await buscarEventoPorIdOuSerie(param(req, "id"));
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }

    const [inscricao, total, feedback, participantes, stories, perfil] =
      await Promise.all([
        usuarioEventoRepository.buscarPorUsuarioEEvento(uid, evento.id),
        usuarioEventoRepository.contarPorEvento(evento.id),
        usuarioEventoFeedbackRepository.buscarPorUsuarioEEvento(uid, evento.id),
        blocoParticipantesEvento(evento.id),
        detalheStoriesEvento(evento).catch((error) => {
          log.warn("Evento", "Stories do detalhe indisponíveis", erroDe(error));
          return {storiesAtivas: 0, podePostarStory: eventoEstaAoVivo(evento)};
        }),
        usuarioRepository.buscarPorId(uid),
      ]);

    const admin = perfil?.admin === true;
    const clube = evento.motoclubeId ?
      await motoclubeRepository.buscarPorId(evento.motoclubeId) :
      null;
    // SPEC 091 AP12: quem organiza de verdade (não só admin) não se inscreve no próprio evento.
    // SPEC 093 AB4: o criador sempre gerencia o que criou, mesmo sem a permissão hoje.
    const souOrganizador =
      Boolean(clube && clube.status === "ativo" && clube.liderId === uid) ||
      evento.organizadorId === uid ||
      (!evento.motoclubeId && evento.criadorId === uid);
    const possoGerenciar = admin || souOrganizador;
    const autoresAlbum = new Map(
      (await usuarioRepository.buscarPorIds(
        [...new Set(evento.albuns.map((a) => a.criadoPor).filter(Boolean))],
      )).map((u) => [u.uid, u]),
    );

    const [resposta] = await anexarRecorrencia([{
      ...evento,
      inscrito: inscricao !== null,
      inscritos: {total},
      avaliado: feedback !== null,
      participantes,
      storiesAtivas: stories.storiesAtivas,
      podePostarStory: stories.podePostarStory,
      albuns: evento.albuns.map((a) => {
        const autor = autoresAlbum.get(a.criadoPor);
        return {
          id: a.id,
          url: a.url,
          createdAt: a.createdAt,
          autor: autor ?
            {uid: autor.uid, apelido: apelidoExibicao(autor), fotoUrl: autor.fotoUrl} :
            null,
          possoRemover: podeRemoverAlbum({
            uid,
            album: a,
            admin,
          }),
        };
      }),
      possoPublicarAlbum: podePublicarAlbum({
        uid,
        admin,
        fotografo: ehFotografo(perfil),
        dataEvento: evento.dataHoraAbertura,
        agora: new Date(),
      }),
      possoGerenciar,
      souOrganizador,
      motoclube: clube ?
        {
          id: clube.id,
          slug: clube.slug,
          nome: clube.nome,
          sigla: clube.sigla,
          brasaoUrl: clube.brasaoUrl,
        } :
        null,
    }]);
    const liderAtual = clube && clube.status === "ativo" ? clube.liderId : null;
    const possoAprovar = aprovadorDoEvento(evento, liderAtual) === uid;
    const agora = new Date();
    const [{cupom, ofertaLocal}, editorCupom] = await Promise.all([
      cupomDoDetalhe(evento, inscricao !== null, agora),
      editorDoCupom(uid, evento.localId),
    ]);
    const possoConfigurarCupom = editorCupom.admin || editorCupom.donoDoLocal;
    const [comSigiloDetalhe] = await aplicarSigiloEventos(
      [resposta],
      {uid, clubeDoLeitor: clubesDoUsuario(perfil), admin},
      new Set(inscricao ? [evento.id] : []),
    );
    res.json({
      ...semCamposInternos(comSigiloDetalhe),
      // SPEC 089: o período do destaque é só do admin.
      ...(admin ? {impulsionamento: evento.impulsionamento ?? null} : {}),
      destaqueAtivo: impulsionamentoAtivo(evento, agora),
      cupom,
      ofertaLocal: cupom ? null : ofertaLocal,
      possoConfigurarCupom,
      cupomConfig: possoConfigurarCupom || possoGerenciar ?
        evento.cupomEvento ?? null :
        null,
      // SPEC 091 AP6 (Q19): "Este evento é seu?" só em evento da fila de sugestões, sem dono.
      semDono: eventoAceitaPedidoDono(evento),
      pedidoDonoPendente: eventoAceitaPedidoDono(evento) ?
        (await pedidoDonoRepository.buscarPendente(uid, "evento", evento.id)) !== null :
        false,
      possoAprovar,
      pedidosPendentes: possoAprovar ?
        (await pedidoEventoRepository.listarPendentes(evento.id)).length :
        0,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 091 AP10 — lê o flyer e devolve um rascunho (limite de 10 por dia). */
eventosRouter.post("/ler-flyer", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const r = await lerFlyerDoUsuario(uid, req.body);
    res.status(r.status).json(r.corpo);
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.post("/ler-flyer/medicao", (req: Request, res: Response) => {
  if (req.usuario?.uid) registrarCorrecoesFlyer(req.usuario.uid, req.body);
  res.status(204).send();
});

eventosRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const validado = validarPublicacaoEvento(req.body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }

    const clube = await resolverClubeDoEvento(uid, validado.dados.motoclubeId);
    if (!clube.ok) {
      res.status(clube.status).json({erro: clube.erro});
      return;
    }
    const erroModo = validarModoComClube(
      validado.dados.participacao,
      clube.motoclubeId ? await motoclubeRepository.buscarPorId(clube.motoclubeId) : null,
    );
    if (erroModo) {
      res.status(400).json({erro: erroModo});
      return;
    }

    const localId = await resolverLocalIdPost(req.body);
    if (!localId.ok) {
      res.status(400).json({erro: localId.erro});
      return;
    }

    const cupomBruto = (req.body as {cupomEvento?: unknown}).cupomEvento;
    const querCupom = cupomBruto !== undefined && cupomBruto !== null;
    if (querCupom) {
      const erro = await erroCupomDoBody(uid, cupomBruto, {
        serieId: null,
        localId: localId.localId,
      });
      if (erro) {
        res.status(erro.status).json({erro: erro.erro});
        return;
      }
    }

    const criado = await eventoRepository.criar({
      ...validado.dados,
      motoclubeId: clube.motoclubeId,
      localId: localId.localId,
      criadorId: uid,
      cupomEvento: querCupom ? {ofertaId: (cupomBruto as {ofertaId: string}).ofertaId} : null,
    });
    await avisarNovoEventoDoClube(criado);
    await agendarAvisoEvento(
      {eventoId: criado.id, titulo: criado.titulo},
      criado.dataHoraAbertura,
    );
    await agendarLembreteEvento(
      {eventoId: criado.id, userId: uid, titulo: criado.titulo},
      criado.dataHoraAbertura,
    );
    log.info("Evento", "Evento criado", {eventoId: criado.id, criadorId: uid});
    res.status(201).json(semCamposInternos(criado));
  } catch (error) {
    responderErro(res, error);
  }
});

/** Admin, ou o líder atual do clube do evento. Responde 404/403 e devolve `null`. */
const exigirGerenciarEvento = async (
  req: Request,
  res: Response,
): Promise<Evento | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const evento = await eventoRepository.buscarPorId(param(req, "id"));
  if (!evento) {
    res.status(404).json({erro: "Evento não encontrado"});
    return null;
  }
  if (!(await podeGerenciarEvento(
    uid, evento.motoclubeId, evento.criadorId, evento.organizadorId,
  ))) {
    res.status(403).json({erro: ERRO_GERENCIAR_EVENTO});
    return null;
  }
  return evento;
};

const idDoBody = (req: Request): string => param(req, "id");

/** Admin: destaque manual com período (SPEC 089 §5.2). */
eventosRouter.put("/:id/impulsionamento", exigirAdmin, async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const evento = await buscarEventoPorIdOuSerie(idDoBody(req));
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    const {inicio, fim} = (req.body ?? {}) as {inicio?: unknown; fim?: unknown};
    const agora = new Date();
    const erro = validarImpulsionamento({inicio, fim}, evento, agora);
    if (erro) {
      res.status(400).json({erro});
      return;
    }
    const vivos = (await eventoRepository.listarImpulsionadosAtivos(agora)).filter(
      (outro) => !outro.cancelada && outro.participacao === "aberto" &&
        terminoDoEvento(outro) >= agora.getTime(),
    );
    const conflito = conflitoRegiao(
      {
        id: evento.id,
        local: evento.local,
        inicio: new Date(inicio as string).toISOString(),
        fim: new Date(fim as string).toISOString(),
      },
      vivos,
    );
    if (conflito) {
      res.status(409).json({
        erro: `Já existe um destaque nesta região no mesmo período: ${conflito.titulo}`,
      });
      return;
    }
    const atualizado = await eventoRepository.definirImpulsionamento(evento.id, {
      inicio: new Date(inicio as string).toISOString(),
      fim: new Date(fim as string).toISOString(),
      porUid: uid,
    });
    log.info("Evento", "Evento impulsionado", {eventoId: evento.id, adminId: uid});
    res.json({impulsionamento: atualizado?.impulsionamento ?? null});
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.delete("/:id/impulsionamento", exigirAdmin, async (req: Request, res: Response) => {
  try {
    const evento = await buscarEventoPorIdOuSerie(idDoBody(req));
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    await eventoRepository.definirImpulsionamento(evento.id, null);
    log.info("Evento", "Destaque encerrado", {eventoId: evento.id, adminId: req.usuario?.uid});
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.patch("/:id", async (req: Request, res: Response) => {
  try {
    if (!(await exigirGerenciarEvento(req, res))) {
      return;
    }

    if (bodyTemAjuste(req.body)) {
      if (req.body && typeof req.body === "object" && "localId" in req.body) {
        res.status(400).json({erro: "envie o ajuste da data separado do ponto"});
        return;
      }
      const ajustado = await ajustarOcorrencia(param(req, "id"), req.body);
      if (!ajustado.ok) {
        res.status(ajustado.status).json({erro: ajustado.erro});
        return;
      }
      res.json(ajustado.dados);
      return;
    }

    const atual = await eventoRepository.buscarPorId(param(req, "id"));
    if (!atual) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    const corpo = (req.body && typeof req.body === "object" ? req.body : {}) as
      Record<string, unknown>;
    const temCupom = "cupomEvento" in corpo;

    let novoLocalId = atual.localId;
    if (!temCupom || "localId" in corpo) {
      const localId = await resolverLocalIdPatch(req.body);
      if (!localId.ok) {
        res.status(400).json({erro: localId.erro});
        return;
      }
      novoLocalId = localId.localId;
    }
    const trocouLocal = novoLocalId !== atual.localId;

    let cupomNovo: {ofertaId: string} | null | undefined;
    if (temCupom && corpo.cupomEvento === null) {
      cupomNovo = null;
    } else if (temCupom) {
      const erro = await erroCupomDoBody(
        req.usuario?.uid ?? "",
        corpo.cupomEvento,
        {serieId: atual.serieId, localId: novoLocalId},
      );
      if (erro) {
        res.status(erro.status).json({erro: erro.erro});
        return;
      }
      cupomNovo = {ofertaId: (corpo.cupomEvento as {ofertaId: string}).ofertaId};
    } else if (trocouLocal && atual.cupomEvento) {
      cupomNovo = null; // a oferta era do local antigo
    }

    let atualizado: Evento | null = atual;
    if (trocouLocal || !temCupom) {
      atualizado = await eventoRepository.atualizarLocalId(atual.id, novoLocalId);
    }
    if (atualizado && cupomNovo !== undefined) {
      atualizado = await eventoRepository.definirCupomEvento(atual.id, cupomNovo);
    }
    if (!atualizado) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    res.json(semCamposInternos(atualizado));
  } catch (error) {
    responderErro(res, error);
  }
});

/** Edição completa de um evento avulso (admin, líder do clube ou criador). */
eventosRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const atual = await exigirGerenciarEvento(req, res);
    if (!atual) {
      return;
    }
    if (atual.serieId) {
      res.status(400).json({erro: "edite o encontro semanal pela série"});
      return;
    }
    const validado = validarEdicaoEvento(req.body, atual);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const erroModo = validarModoComClube(
      validado.dados.participacao,
      atual.motoclubeId ? await motoclubeRepository.buscarPorId(atual.motoclubeId) : null,
    );
    if (erroModo) {
      res.status(400).json({erro: erroModo});
      return;
    }
    const localId = await resolverLocalIdPost(req.body);
    if (!localId.ok) {
      res.status(400).json({erro: localId.erro});
      return;
    }

    const corpo = req.body as Record<string, unknown>;
    const temCupom = "cupomEvento" in corpo;
    let cupomNovo: {ofertaId: string} | null | undefined;
    if (temCupom && corpo.cupomEvento !== null && corpo.cupomEvento !== undefined) {
      const erro = await erroCupomDoBody(req.usuario?.uid ?? "", corpo.cupomEvento, {
        serieId: null,
        localId: localId.localId,
      });
      if (erro) {
        res.status(erro.status).json({erro: erro.erro});
        return;
      }
      cupomNovo = {ofertaId: (corpo.cupomEvento as {ofertaId: string}).ofertaId};
    } else if (temCupom || localId.localId !== atual.localId) {
      cupomNovo = null; // removido, ou a oferta era do ponto antigo
    }

    const aberturaMudou =
      Date.parse(validado.dados.dataHoraAbertura) !== Date.parse(atual.dataHoraAbertura);
    if (aberturaMudou) {
      await cancelarTodas(atual);
    }
    let atualizado = await eventoRepository.atualizarOcorrencia(atual.id, {
      ...validado.dados,
      localId: localId.localId,
    });
    if (atualizado && cupomNovo !== undefined && (cupomNovo !== null || atual.cupomEvento)) {
      atualizado = await eventoRepository.definirCupomEvento(atual.id, cupomNovo);
    }
    if (!atualizado) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    if (aberturaMudou) {
      await agendarTodas(atualizado);
      await avisarEventoRemarcado(atualizado, req.usuario?.uid);
    }
    log.info("Evento", "Evento editado", {eventoId: atual.id, uid: req.usuario?.uid});
    res.json(semCamposInternos(atualizado));
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 092 AM7 — cancela o evento e avisa os inscritos (o doc fica, com `cancelada`). */
eventosRouter.post("/:id/cancelar", async (req: Request, res: Response) => {
  try {
    const atual = await exigirGerenciarEvento(req, res);
    if (!atual) {
      return;
    }
    if (atual.serieId) {
      res.status(400).json({erro: "cancele a data pelo encontro semanal"});
      return;
    }
    const cancelado = await cancelarEventoComAviso(atual, req.usuario?.uid);
    if (!cancelado) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    res.json(semCamposInternos(cancelado));
  } catch (error) {
    responderErro(res, error);
  }
});

eventosRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const atual = await exigirGerenciarEvento(req, res);
    if (!atual) {
      return;
    }
    const id = param(req, "id");
    // SPEC 092 AM7: apagar fica para evento sem inscrito; com inscrito, cancela-se.
    const leitor = await usuarioRepository.buscarPorId(req.usuario?.uid ?? "");
    const ehAdminReq = leitor?.admin === true;
    if (!ehAdminReq && !atual.serieId &&
      (await usuarioEventoRepository.contarPorEvento(id)) > 0) {
      res.status(409).json({erro: ERRO_APAGAR_COM_INSCRITOS});
      return;
    }
    const resultado = await apagarEvento(id);
    if (resultado === "ausente") {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }
    await removerAtividadesDoAlvo("evento", id, [
      "inscricao_evento",
      "avaliacao_evento",
      "album_evento",
    ]);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
