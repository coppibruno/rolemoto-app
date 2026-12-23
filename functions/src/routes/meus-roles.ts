import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {
  idsFeedbackEvento,
  montarItensEventosGaragem,
} from "../lib/meus-eventos-garagem";
import {
  idsFeedbackLocal,
  locaisUnicosDeCheckins,
  montarItensLocaisGaragem,
  montarItensLocaisVisitados,
} from "../lib/meus-locais-garagem";
import {
  classificarMeusRoles,
  contarRolesFeitos,
  destaquesDe,
  filtrarRolesOcultosGaragem,
  montarContagens,
  montarContagensTipo,
  montarPayloadMeusRoles,
  montarTelemetria,
  ordenarPayload,
  paraMeuRoleItem,
  TETO_MEUS_ROLES,
  unirComCriados,
} from "../lib/meus-roles";
import {montarEventosOrganizados} from "../lib/eventos-organizados";
import {
  combinaComBusca,
  desdeDoPeriodo,
  lerPeriodo,
  chaveOfertaDia,
  montarCupomAberto,
  montarCupomUsado,
  montarDisponiveis,
  TAMANHO_PAGINA_CUPONS,
} from "../lib/meus-cupons";
import {ofertaVigente} from "../lib/oferta-local";
import {tipoDoDocumento} from "../lib/tipo-local";
import {clubeLideradoPor} from "../lib/permissao-evento";
import {carregarConfigRoleAoVivo} from "../lib/config-role-ao-vivo";
import {statusRole} from "../lib/status-role";
import {
  eventoRepository,
  historicoOcultoRepository,
  localRepository,
  ofertaLocalRepository,
  presencaComboioRepository,
  sosRepository,
  roleRepository,
  roleTelemetriaRepository,
  serieEventoRepository,
  usuarioEventoFeedbackRepository,
  usuarioEventoRepository,
  usuarioLocalCheckinRepository,
  usuarioLocalFavoritoRepository,
  usuarioLocalFeedbackRepository,
  usuarioOfertaCupomRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import type {Local} from "../types/local";
import type {CupomAbertoItem, OfertaLocal} from "../types/oferta-local";
import type {Role} from "../types/role";
import type {Usuario} from "../types/usuario";
import type {
  UsuarioEventoFeedbackDoc,
  UsuarioLocalFeedbackDoc,
} from "../types/avaliacao-experiencia";

/**
 * Garagem do piloto autenticado.
 *
 * GET /meus-roles
 * GET /meus-roles/eventos
 * GET /meus-roles/eventos-organizados  (SPEC 091 AP12 — o que a pessoa organiza)
 * GET /meus-roles/locais
 * GET /meus-roles/cupons/abertos      (SPEC 091 AP15)
 * GET /meus-roles/cupons/disponiveis  (SPEC 091 AP15)
 */
export const meusRolesRouter = Router();

meusRolesRouter.use(autenticar);
meusRolesRouter.use(rateLimitAutenticado);

const LIMITE_DESTAQUES = 3;

/**
 * SPEC 076 (CR8) — rolê em andamento do usuário, para o banner global.
 * Líder ou aceito de rolê `ao_vivo`; o líder também de 60 min antes da saída
 * até o início. Mais de um: o de saída mais próxima.
 */
meusRolesRouter.get("/em-andamento", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const config = await carregarConfigRoleAoVivo();
    const agora = Date.now();
    const [criados, vinculos] = await Promise.all([
      roleRepository.listarPorCriador(uid),
      usuarioRoleRepository.listarPorUsuario(uid),
    ]);
    const aceitos = vinculos.filter((v) => v.aceito && !v.recusadoEm);
    const idsCriados = new Set(criados.map((r) => r.id));
    const participados = await roleRepository.buscarPorIds(
      aceitos.map((v) => v.roleId).filter((id) => !idsCriados.has(id)),
    );
    const meuConsentimento = new Map(
      aceitos.map((v) => [v.roleId, v.compartilharLocalizacao]),
    );

    const janelaLiderMs = config.inicioAntecipadoMaxMin * 60 * 1000;
    const candidatos = [...criados, ...participados]
      .map((role) => ({
        role,
        status: statusRole(role, agora, config),
        souLider: role.criadorId === uid,
      }))
      .filter(({role, status, souLider}) => {
        if (status === "ao_vivo") return true;
        if (status !== "agendado" || !souLider) return false;
        const falta = Date.parse(role.dataHoraSaida) - agora;
        return falta <= janelaLiderMs;
      })
      .sort((a, b) =>
        Date.parse(a.role.dataHoraSaida) - Date.parse(b.role.dataHoraSaida));

    const escolhido = candidatos[0];
    if (!escolhido) {
      res.json({role: null});
      return;
    }
    const {role, status, souLider} = escolhido;
    let compartilhando = false;
    let nCompartilhando = 0;
    let sosAbertos = 0;
    if (role.localizacaoAoVivo) {
      const [presencas, abertos] = await Promise.all([
        presencaComboioRepository.listarPorRole(role.id),
        sosRepository.listarDoRole(role.id, "aberto", 50),
      ]);
      nCompartilhando = presencas.length;
      compartilhando = presencas.some((p) => p.usuarioId === uid);
      sosAbertos = abertos.length;
    }
    res.json({
      role: {
        id: role.id,
        titulo: role.titulo,
        status,
        saida: role.dataHoraSaida,
        souLider,
        localizacaoAoVivo: role.localizacaoAoVivo,
        compartilhando,
        nCompartilhando,
        sosAbertos,
        /** Consentimento gravado (SPEC 076 CR7); o líder vale como consentido. */
        consentiu: souLider ?
          true :
          meuConsentimento.get(role.id) === true,
        agora: new Date(agora).toISOString(),
      },
    });
  } catch (error) {
    responderErro(res, error);
  }
});

meusRolesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const [
      pedidos,
      criados,
      eventosParticipados,
      locaisFavoritos,
      gravados,
      ocultos,
    ] = await Promise.all([
      usuarioRoleRepository.listarPorUsuario(uid),
      roleRepository.listarPorCriador(uid),
      usuarioEventoRepository.contarPorUsuario(uid),
      usuarioLocalFavoritoRepository.contarPorUsuario(uid),
      roleTelemetriaRepository.contarPorUsuario(uid),
      historicoOcultoRepository.listarPorUsuario(uid),
    ]);

    const rolesOcultos = new Set(
      ocultos.filter((item) => item.tipo === "role").map((item) => item.alvoId),
    );
    const eventosOcultos = ocultos.filter((item) => item.tipo === "evento")
      .length;
    const eventosVisiveis = Math.max(0, eventosParticipados - eventosOcultos);

    const idsPedidos = [...new Set(pedidos.map((pedido) => pedido.roleId))];
    const rolesPedidos = await roleRepository.buscarPorIds(idsPedidos);

    const rolesPorId = new Map<string, Role>();
    for (const role of rolesPedidos) {
      rolesPorId.set(role.id, role);
    }
    for (const criado of criados) {
      rolesPorId.set(criado.id, criado);
    }

    const configAoVivo = await carregarConfigRoleAoVivo();
    const agora = Date.now();
    const classificados = filtrarRolesOcultosGaragem(
      unirComCriados(
        classificarMeusRoles(uid, pedidos, rolesPorId, configAoVivo, agora),
        criados,
        configAoVivo,
        agora,
      ),
      rolesOcultos,
    );
    const contagens = montarContagens(classificados);
    const telemetria = montarTelemetria(
      contarRolesFeitos(classificados),
      eventosVisiveis,
      locaisFavoritos,
      gravados,
    );
    const contagensTipo = montarContagensTipo(
      contagens,
      eventosVisiveis,
      locaisFavoritos,
      gravados,
    );
    const recorte = ordenarPayload(classificados).slice(0, TETO_MEUS_ROLES);

    const extras = await Promise.all(
      recorte.map(async (item) => {
        const [confirmados, vinculos] = await Promise.all([
          usuarioRoleRepository.contarConfirmados(item.role.id),
          usuarioRoleRepository.listarConfirmadosDoRole(
            item.role.id,
            LIMITE_DESTAQUES,
          ),
        ]);
        return {item, confirmados, vinculos};
      }),
    );

    const uids = new Set<string>();
    for (const extra of extras) {
      uids.add(extra.item.role.criadorId);
      for (const vinculo of extra.vinculos) {
        uids.add(vinculo.usuarioId);
      }
    }
    const usuarios = await usuarioRepository.buscarPorIds([...uids]);
    const usuariosPorId = new Map<string, Usuario>(
      usuarios.map((usuario) => [usuario.uid, usuario]),
    );

    const itens = extras.map(({item, confirmados, vinculos}) =>
      paraMeuRoleItem(
        item,
        confirmados,
        destaquesDe(vinculos, usuariosPorId),
        usuariosPorId,
        configAoVivo,
        agora,
      ),
    );

    res.json(
      montarPayloadMeusRoles(itens, telemetria, contagensTipo, contagens),
    );
  } catch (error) {
    responderErro(res, error);
  }
});

meusRolesRouter.get("/eventos", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const inscricoes = await usuarioEventoRepository.listarPorUsuario(uid);
    const eventoIds = [...new Set(inscricoes.map((item) => item.eventoId))];
    if (eventoIds.length === 0) {
      res.json({itens: []});
      return;
    }

    const [eventos, feedbacks, inscritosPorEvento, ocultos] = await Promise.all([
      eventoRepository.buscarPorIds(eventoIds),
      usuarioEventoFeedbackRepository.buscarPorIds(
        idsFeedbackEvento(uid, eventoIds),
      ),
      usuarioEventoRepository.contarPorEventos(eventoIds),
      historicoOcultoRepository.listarPorUsuario(uid),
    ]);

    const eventosOcultos = new Set(
      ocultos
        .filter((item) => item.tipo === "evento")
        .map((item) => item.alvoId),
    );

    const feedbacksPorEventoId = new Map<string, UsuarioEventoFeedbackDoc>();
    for (const feedback of feedbacks) {
      feedbacksPorEventoId.set(feedback.eventoId, feedback);
    }

    const eventosPorId = new Map<string, Evento>(
      eventos.map((evento) => [evento.id, evento]),
    );
    const eventosOrdenados = eventoIds
      .map((id) => eventosPorId.get(id))
      .filter((evento): evento is Evento => Boolean(evento));

    res.json(
      montarItensEventosGaragem(
        eventosOrdenados,
        feedbacksPorEventoId,
        inscritosPorEvento,
        eventosOcultos,
      ),
    );
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 091 AP12 — eventos que a pessoa organiza (criou, é dona ou lidera o clube). */
meusRolesRouter.get("/eventos-organizados", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const clube = await clubeLideradoPor(uid);
    const series = clube ?
      (await serieEventoRepository.listar(500)).filter((serie) => serie.motoclubeId === clube.id) :
      [];
    const [criados, organizados, ocorrencias] = await Promise.all([
      eventoRepository.listarPorCriador(uid),
      eventoRepository.listarPorOrganizador(uid),
      Promise.all(series.map((serie) => eventoRepository.listarPorSerie(serie.id))),
    ]);
    // Série de outro clube criada por esta pessoa também conta como um grupo só.
    const serieIdsCriadas = [...new Set(criados.map((e) => e.serieId).filter(Boolean))] as string[];
    const jaCarregadas = new Set(series.map((serie) => serie.id));
    const ocorrenciasCriadas = await Promise.all(
      serieIdsCriadas
        .filter((id) => !jaCarregadas.has(id))
        .map((id) => eventoRepository.listarPorSerie(id)),
    );
    const todos = [...criados, ...organizados, ...ocorrencias.flat(), ...ocorrenciasCriadas.flat()];
    const inscritos = await usuarioEventoRepository.contarPorEventos(
      [...new Set(todos.map((e) => e.id))],
    );
    res.json(montarEventosOrganizados({
      uid,
      clubeLideradoId: clube?.id ?? null,
      eventos: todos,
      inscritos,
    }));
  } catch (error) {
    responderErro(res, error);
  }
});

const recorteLocais = (req: Request): "favoritos" | "visitados" => {
  const bruto = req.query.recorte;
  return bruto === "visitados" ? "visitados" : "favoritos";
};

meusRolesRouter.get("/locais", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    if (recorteLocais(req) === "visitados") {
      const checkins = await usuarioLocalCheckinRepository.listarPorUsuario(uid);
      const visitas = locaisUnicosDeCheckins(checkins);
      if (visitas.length === 0) {
        res.json({itens: []});
        return;
      }

      const localIds = visitas.map((item) => item.localId);
      const [locais, feedbacks] = await Promise.all([
        localRepository.buscarPorIds(localIds),
        usuarioLocalFeedbackRepository.buscarPorIds(
          idsFeedbackLocal(uid, localIds),
        ),
      ]);
      const locaisPorId = new Map<string, Local>(
        locais.map((local) => [local.id, local]),
      );
      const feedbacksPorLocalId = new Map<string, UsuarioLocalFeedbackDoc>();
      for (const feedback of feedbacks) {
        feedbacksPorLocalId.set(feedback.localId, feedback);
      }
      res.json(
        montarItensLocaisVisitados(visitas, locaisPorId, feedbacksPorLocalId),
      );
      return;
    }

    const favoritos =
      await usuarioLocalFavoritoRepository.listarPorUsuario(uid);
    if (favoritos.length === 0) {
      res.json({itens: []});
      return;
    }

    const localIds = favoritos.map((item) => item.localId);
    const [locais, feedbacks] = await Promise.all([
      localRepository.buscarPorIds(localIds),
      usuarioLocalFeedbackRepository.buscarPorIds(
        idsFeedbackLocal(uid, localIds),
      ),
    ]);

    const locaisPorId = new Map<string, Local>(
      locais.map((local) => [local.id, local]),
    );
    const feedbacksPorLocalId = new Map<string, UsuarioLocalFeedbackDoc>();
    for (const feedback of feedbacks) {
      feedbacksPorLocalId.set(feedback.localId, feedback);
    }

    res.json(
      montarItensLocaisGaragem(favoritos, locaisPorId, feedbacksPorLocalId),
    );
  } catch (error) {
    responderErro(res, error);
  }
});

/**
 * SPEC 091 AP15 — "Meus cupons › Já abri": todos os cupons abertos, do mais novo
 * para o mais antigo, 20 por vez. `q` filtra pelo nome do negócio, `periodo`
 * por 30d, 6m ou tudo (sem limite de data). `cursor` é o `abertoEm` do último item.
 */
meusRolesRouter.get("/cupons/abertos", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const agora = new Date();
    const busca = typeof req.query.q === "string" ? req.query.q : "";
    const cursorBruto = typeof req.query.cursor === "string" ? Date.parse(req.query.cursor) : NaN;
    const desde = desdeDoPeriodo(lerPeriodo(req.query.periodo), agora);
    let antesDe = Number.isNaN(cursorBruto) ? undefined : new Date(cursorBruto);
    const itens: CupomAbertoItem[] = [];
    const usos = await usuarioOfertaCupomRepository.listarUsosPorUsuario(uid);
    const usados = new Set(usos.map(chaveOfertaDia));
    let temMais = true;
    // A busca por nome é feita aqui (o nome mora no negócio): lê em lotes até juntar a página.
    for (let lote = 0; lote < 5 && itens.length < TAMANHO_PAGINA_CUPONS && temMais; lote += 1) {
      const docs = await usuarioOfertaCupomRepository.listarPorUsuario(uid, {
        limite: TAMANHO_PAGINA_CUPONS * 2,
        ...(antesDe ? {antesDe} : {}),
        ...(desde ? {desde} : {}),
      });
      if (docs.length === 0) {
        temMais = false;
        break;
      }
      temMais = docs.length === TAMANHO_PAGINA_CUPONS * 2;
      const ofertaIds = [...new Set(docs.map((d) => d.ofertaId))];
      const localIds = [...new Set(docs.map((d) => d.localId))];
      const [ofertas, locais] = await Promise.all([
        Promise.all(ofertaIds.map((id) => ofertaLocalRepository.buscarPorId(id))),
        localRepository.buscarPorIds(localIds),
      ]);
      const ofertaPorId = new Map(
        ofertas.filter((o): o is OfertaLocal => o !== null).map((o) => [o.id, o]),
      );
      const localPorId = new Map(locais.map((l) => [l.id, l]));
      for (const [i, doc] of docs.entries()) {
        if (itens.length >= TAMANHO_PAGINA_CUPONS) {
          temMais = true; // sobraram docs deste lote
          break;
        }
        const item = montarCupomAberto(
          doc,
          ofertaPorId.get(doc.ofertaId) ?? null,
          localPorId.get(doc.localId) ?? null,
          agora,
          usados.has(chaveOfertaDia(doc)),
        );
        antesDe = new Date(doc.createdAt);
        if (combinaComBusca(item.localNome, busca)) {
          itens.push(item);
        }
        if (
          i === docs.length - 1 &&
          itens.length >= TAMANHO_PAGINA_CUPONS &&
          docs.length < TAMANHO_PAGINA_CUPONS * 2
        ) {
          temMais = false;
        }
      }
    }
    res.json({itens, proximoCursor: temMais && antesDe ? antesDe.toISOString() : null});
  } catch (error) {
    responderErro(res, error);
  }
});

/** "Meus cupons › Usados": usos confirmados no caixa, do mais novo para o mais antigo. */
meusRolesRouter.get("/cupons/usados", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const usos = await usuarioOfertaCupomRepository.listarUsosPorUsuario(uid, 200);
    res.json({itens: usos.map(montarCupomUsado)});
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 091 AP15 — "Meus cupons › Disponíveis": ofertas no ar agora, da mais perto. */
meusRolesRouter.get("/cupons/disponiveis", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const origem = Number.isFinite(lat) && Number.isFinite(lng) &&
      req.query.lat !== undefined && req.query.lng !== undefined ? {lat, lng} : null;
    const agora = new Date();
    const ativas = (await ofertaLocalRepository.listarAtivas())
      .filter((oferta) => ofertaVigente(oferta, agora));
    const locais = await localRepository.buscarPorIds([...new Set(ativas.map((o) => o.localId))]);
    const porId = new Map(
      locais.map((l) => [l.id, {nome: l.nome, lat: l.lat, lng: l.lng, tipo: tipoDoDocumento(l)}]),
    );
    const usos = await usuarioOfertaCupomRepository.listarUsosPorUsuario(uid);
    res.json({itens: montarDisponiveis(ativas, porId, origem, agora, usos)});
  } catch (error) {
    responderErro(res, error);
  }
});
