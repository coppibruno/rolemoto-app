import {albumRoleRouter} from "./album-role";
import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {isDonoOuAdmin} from "../middleware/authorize";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {podePublicarAlbum, podeRemoverAlbum, roleAceitaAlbum} from "../lib/album-evento";
import {ehFotografo} from "../lib/organizador";
import {param} from "../lib/params";
import {haversineKm} from "../lib/geo";
import {parseLocalizacao} from "../lib/localizacao-role";
import {
  ERRO_ACESSO,
  ERRO_TETO_FIXADOS,
  parseAcesso,
  podeUsarModelo,
} from "../lib/acesso-role";
import {distanciaViagemKm, parseParadas} from "../lib/mapa-viagem";
import {
  diaDaSaida,
  ocultarSaida,
  primeiroPontoVisivel,
  saidaReservada,
} from "../lib/sigilo-saida";
import {
  ERRO_LOCALIZACAO_FORA_DO_SUL,
  pontoEstaNoSul,
} from "../lib/regiao-sul";
import {
  agendarLembrete,
  cancelarLembretesDoRole,
  reagendarLembretesDoRole,
} from "../lib/lembretes";
import {log} from "../lib/log";
import {
  carregarConfigRoleAoVivo,
  carregarFlagsAoVivo,
} from "../lib/config-role-ao-vivo";
import {aoEncerrarRole} from "../lib/encerrar-role";
import {dispararInicioRoleAoVivo} from "../lib/envio-role-ao-vivo";
import {ehLiderDoRole, ehParticipanteAceito} from "../lib/participante-role";
import {
  agendarTarefasAoVivo,
  cancelarTarefasAoVivo,
  remarcarTarefasAoVivo,
} from "../lib/role-ao-vivo";
import {
  janelaAoVivo,
  statusRole,
  type ConfigRoleAoVivo,
} from "../lib/status-role";
import {registrarAtividade, removerAtividadesDoAlvo} from "../lib/atividade-gancho";
import {notificarCancelamentoRole} from "../lib/notificacoes";
import {
  filtrarRolesFeedDescoberta,
  roleIdsComVinculoUsuario,
  roleIdsRecusadosUsuario,
  participacaoNoRole,
} from "../lib/feed-filtros";
import {horaSaoPaulo, resolverIntervaloQuando} from "../lib/quando";
import {validarQueryRoles} from "../lib/roles-query";
import {
  blocoVazio,
  enriquecerParticipantesRoles,
  listarParticipantesRole,
} from "../lib/participantes";
import {omitirBloqueados} from "../lib/moderacao";
import {filtrarAoVivoPerto, janelaBuscaAoVivo} from "../lib/ao-vivo-perto";
import {clubesDoUsuario, roleVisivelPara, validarCamposRoleClube} from "../lib/motoclube";
import {avisarNovoRoleDoClube, recalcularEstatisticas} from "../lib/motoclube-servico";
import {
  bloqueioRepository,
  presencaComboioRepository,
  roleRepository,
  seguirRepository,
  roleTelemetriaRepository,
  usuarioRepository,
  usuarioRoleFeedbackRepository,
  usuarioRoleRepository,
  motoclubeRepository,
} from "../repositories";
import {participacaoRouter} from "./participacao";
import {feedbackRoleRouter} from "./feedback-role";
import type {
  Role,
  RoleAoVivo,
  RoleAoVivoPerto,
  RoleCriadorResumo,
  RoleDetalhe,
  RoleFeedItem,
  RoleModelo,
  RolePublicacao,
  RitmoRole,
} from "../types/role";
import {TETO_ROLES_FIXADOS} from "../types/role";
import type {ParticipantesBloco} from "../types/participante";

/**
 * REST de rolês.
 *
 * GET    /roles
 * GET    /roles/ao-vivo-perto?lat&lng  (abertos ao vivo a até 100 km)
 * GET    /roles/:id/modelo
 * GET    /roles/:id/participantes
 * GET    /roles/:id/ao-vivo   (criador ou aceito; 403 para os outros)
 * GET    /roles/:id
 * POST   /roles
 * PUT    /roles/:id
 * PATCH  /roles/:id/fixado
 * POST   /roles/:id/encerrar  (só o líder; 409 fora do ao vivo)
 * DELETE /roles/:id
 */
export const rolesRouter = Router();

rolesRouter.use(autenticar);
rolesRouter.use(rateLimitAutenticado);
rolesRouter.use(participacaoRouter);
rolesRouter.use(feedbackRoleRouter);
rolesRouter.use(albumRoleRouter);

const RITMOS: RitmoRole[] = ["tranquila", "moderada", "agressiva"];

const isRitmo = (valor: unknown): valor is RitmoRole =>
  typeof valor === "string" && (RITMOS as string[]).includes(valor);

type BrasaoClube = {slug: string; sigla: string; brasaoUrl: string};

/** SPEC 078 — brasão dos clubes ativos citados pelos rolês. */
const brasoesDosClubes = async (roles: Role[]): Promise<Map<string, BrasaoClube>> => {
  const ids = [...new Set(roles.map((r) => r.motoclubeId ?? "").filter(Boolean))];
  const clubes = await motoclubeRepository.buscarPorIds(ids);
  return new Map(clubes
    .filter((c) => c.status === "ativo")
    .map((c) => [c.id, {slug: c.slug, sigla: c.sigla, brasaoUrl: c.brasaoUrl}]));
};

/** Clube ativo do uid (id), para rolê `soMembros`. */
const clubeDoUsuario = async (uid: string): Promise<string[]> =>
  clubesDoUsuario(await usuarioRepository.buscarPorId(uid));

/**
 * SPEC 078 (MC18) — `motoclubeId`/`soMembros` no criar e editar.
 * Só o líder ativo marca o próprio clube.
 */
const camposClubeDoBody = async (
  body: Record<string, unknown>,
  uid: string,
  atual: Role | null,
): Promise<
  {ok: true; campos: {motoclubeId: string | null; soMembros: boolean} | null} |
  {ok: false; status: number; erro: string}
> => {
  const eu = await usuarioRepository.buscarPorId(uid);
  // SPEC 086 — o líder de um Grupo também marca o rolê com o clube dele.
  const pedido = typeof body.motoclubeId === "string" ? body.motoclubeId.trim() : "";
  const resumo = (pedido ? (eu?.grupos ?? []).find((g) => g.id === pedido) : null) ??
    eu?.motoclube ?? null;
  return validarCamposRoleClube(
    body,
    resumo ? {id: resumo.id, papel: resumo.papel} : null,
    atual ? {motoclubeId: atual.motoclubeId ?? null, soMembros: atual.soMembros === true} : null,
  );
};

const enriquecerCriadores = async (
  roles: Role[],
  uid: string,
): Promise<Map<string, RoleCriadorResumo>> => {
  const cache = new Map<string, RoleCriadorResumo>();
  const uids = [...new Set(roles.map((r) => r.criadorId).filter(Boolean))];
  const vinculos = await seguirRepository.vinculosCom(uid, uids);
  await Promise.all(
    uids.map(async (criadorId) => {
      const usuario = await usuarioRepository.buscarPorId(criadorId);
      cache.set(criadorId, {
        uid: criadorId,
        apelido: apelidoExibicao(usuario),
        fotoUrl: usuario?.fotoUrl || "",
        seguidoPorMim: criadorId !== uid &&
          (vinculos.get(criadorId)?.seguidoPorMim ?? false),
      });
    }),
  );
  return cache;
};

const paraFeedItem = (
  role: Role,
  criadores: Map<string, RoleCriadorResumo>,
  origem: {lat: number; lng: number},
  participantes: ParticipantesBloco,
  agora: number,
  config: ConfigRoleAoVivo,
  participacao: "confirmado" | "pendente" | null = null,
): RoleFeedItem => {
  // Piloto confirmado vê a saída; os demais, em rolê fechado, seguem em sigilo.
  const reservada = saidaReservada(role, null, participacao === "confirmado");
  const partida = reservada ? primeiroPontoVisivel(role) : role.localSaida;
  const distanciaPartidaKm = Math.round(
    haversineKm(origem.lat, origem.lng, partida.lat, partida.lng),
  );
  const rotaKm = distanciaViagemKm(role);
  const criador = criadores.get(role.criadorId) ?? {
    uid: role.criadorId,
    apelido: "piloto",
    fotoUrl: "",
    seguidoPorMim: false,
  };
  const {paradas, ...semParadas} = reservada ? ocultarSaida(role) : role;
  return {
    ...semParadas,
    totalParadas: paradas.length,
    distanciaPartidaKm,
    distanciaRotaKm: rotaKm,
    criador,
    participantes,
    status: statusRole(role, agora, config),
  };
};

const resumoCriador = async (
  criadorId: string,
  uid: string,
): Promise<RoleCriadorResumo> => {
  const [usuario, vinculos] = await Promise.all([
    usuarioRepository.buscarPorId(criadorId),
    seguirRepository.vinculosCom(uid, [criadorId]),
  ]);
  return {
    uid: criadorId,
    apelido: apelidoExibicao(usuario),
    fotoUrl: usuario?.fotoUrl || "",
    seguidoPorMim: criadorId !== uid &&
      (vinculos.get(criadorId)?.seguidoPorMim ?? false),
  };
};

const paraDetalhe = async (
  role: Role,
  uid: string,
  admin = false,
): Promise<RoleDetalhe> => {
  const [criador, confirmados, minhaParticipacao, config] = await Promise.all([
    resumoCriador(role.criadorId, uid),
    usuarioRoleRepository.contarConfirmados(role.id),
    usuarioRoleRepository.buscarPorUsuarioERole(uid, role.id),
    carregarConfigRoleAoVivo(),
  ]);
  const distanciaKm = distanciaViagemKm(role);
  const reservada = !admin &&
    saidaReservada(role, uid, minhaParticipacao?.aceito === true);
  return {
    ...(reservada ? ocultarSaida(role) : role),
    criador,
    distanciaKm,
    participantes: {confirmados},
    minhaParticipacao,
    status: statusRole(role, Date.now(), config),
  };
};

const isUrlHttp = (valor: string): boolean => {
  if (valor.length > 500) {
    return false;
  }
  try {
    const url = new URL(valor);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const parseFotoCapaUrl = (
  bruto: unknown,
): {ok: true; valor: string} | {ok: false; erro: string} => {
  if (bruto === undefined || bruto === null) {
    return {ok: true, valor: ""};
  }
  if (typeof bruto !== "string") {
    return {ok: false, erro: "fotoCapaUrl inválida"};
  }
  const limpa = bruto.trim();
  if (!limpa) {
    return {ok: true, valor: ""};
  }
  if (!isUrlHttp(limpa)) {
    return {ok: false, erro: "fotoCapaUrl inválida"};
  }
  return {ok: true, valor: limpa};
};

const validarBodyCriacao = (
  body: Record<string, unknown>,
): {ok: true; dados: RolePublicacao} | {ok: false; erro: string} => {
  const titulo = body.titulo;
  const descricaoBruta = body.descricao;
  const ritmo = body.ritmo;
  const dataHoraSaida = body.dataHoraSaida;
  const localSaida = body.localSaida;
  const destinoFinal = body.destinoFinal;

  if (
    typeof titulo !== "string" ||
    titulo.trim().length < 3 ||
    titulo.trim().length > 80
  ) {
    return {ok: false, erro: "titulo é obrigatório"};
  }

  if (
    descricaoBruta !== undefined &&
    descricaoBruta !== null &&
    (typeof descricaoBruta !== "string" || descricaoBruta.trim().length > 2000)
  ) {
    return {ok: false, erro: "descricao inválida"};
  }

  const fotoCapa = parseFotoCapaUrl(body.fotoCapaUrl);
  if (!fotoCapa.ok) {
    return fotoCapa;
  }

  if (!isRitmo(ritmo)) {
    return {ok: false, erro: "ritmo inválido"};
  }

  if (typeof dataHoraSaida !== "string" || !dataHoraSaida.trim()) {
    return {ok: false, erro: "dataHoraSaida inválida"};
  }
  const instante = Date.parse(dataHoraSaida);
  if (Number.isNaN(instante)) {
    return {ok: false, erro: "dataHoraSaida inválida"};
  }
  if (instante <= Date.now()) {
    return {ok: false, erro: "a partida precisa ser no futuro"};
  }

  const localSaidaOk = parseLocalizacao(localSaida);
  if (!localSaidaOk) {
    return {ok: false, erro: "localSaida inválida"};
  }
  if (!pontoEstaNoSul(localSaidaOk.lat, localSaidaOk.lng)) {
    return {ok: false, erro: ERRO_LOCALIZACAO_FORA_DO_SUL};
  }
  const destinoFinalOk = parseLocalizacao(destinoFinal);
  if (!destinoFinalOk) {
    return {ok: false, erro: "destinoFinal inválida"};
  }
  if (!pontoEstaNoSul(destinoFinalOk.lat, destinoFinalOk.lng)) {
    return {ok: false, erro: ERRO_LOCALIZACAO_FORA_DO_SUL};
  }
  const paradas = parseParadas(body.paradas);
  if (!paradas.ok) {
    return paradas;
  }
  const descricao =
    typeof descricaoBruta === "string" ? descricaoBruta.trim() : "";

  return {
    ok: true,
    dados: {
      titulo: titulo.trim(),
      descricao,
      fotoCapaUrl: fotoCapa.valor,
      ritmo,
      dataHoraSaida,
      localSaida: localSaidaOk,
      paradas: paradas.paradas,
      destinoFinal: destinoFinalOk,
      dataHoraFimPrevisto: null,
      localizacaoAoVivo: body.localizacaoAoVivo === true,
    },
  };
};

/** Quem criou o rolê conta como confirmado (vê a saída, mesmo em rolê fechado). */
const minhaParticipacaoNoRole = (
  role: Role,
  uid: string,
  participacoes: Map<string, "confirmado" | "pendente">,
): "confirmado" | "pendente" | null =>
  role.criadorId === uid ? "confirmado" : participacoes.get(role.id) ?? null;

rolesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const query = validarQueryRoles(req);
    if ("erro" in query) {
      res.status(query.status).json({erro: query.erro});
      return;
    }

    const intervalo = resolverIntervaloQuando(query.quando, query.data);
    const [listados, pedidosUsuario] = await Promise.all([
      roleRepository.listar({
        dataInicioIso: intervalo.dataInicioIso,
        dataFimIso: intervalo.dataFimIso,
        ritmo: query.ritmo,
      }),
      usuarioRoleRepository.listarPorUsuario(uid),
    ]);

    const origem = {lat: query.lat, lng: query.lng, raioKm: query.raioKm};
    const vinculos = roleIdsRecusadosUsuario(pedidosUsuario);
    const participacoes = participacaoNoRole(pedidosUsuario);
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    const filtrados = omitirBloqueados(
      filtrarRolesFeedDescoberta(
        listados,
        origem,
        uid,
        vinculos,
        query.q,
      ),
      bloqueados,
      (role) => role.criadorId,
    );

    // SPEC 078: rolê `soMembros` some do feed e da busca para quem é de fora.
    const meuClube = await clubeDoUsuario(uid);
    const visiveis = filtrados.filter((r) => roleVisivelPara(r, meuClube));
    filtrados.length = 0;
    filtrados.push(...visiveis);
    filtrados.sort((a, b) => a.dataHoraSaida.localeCompare(b.dataHoraSaida));

    const [criadores, participantesPorRole, config, brasoes] = await Promise.all([
      enriquecerCriadores(filtrados, uid),
      enriquecerParticipantesRoles(filtrados.map((r) => r.id)),
      carregarConfigRoleAoVivo(),
      brasoesDosClubes(filtrados),
    ]);
    const agora = Date.now();
    const itens = filtrados.map((role) => ({
      ...paraFeedItem(
        role,
        criadores,
        query,
        participantesPorRole.get(role.id) ?? blocoVazio(),
        agora,
        config,
        minhaParticipacaoNoRole(role, uid, participacoes),
      ),
      minhaParticipacao: minhaParticipacaoNoRole(role, uid, participacoes),
      motoclube: role.motoclubeId ? brasoes.get(role.motoclubeId) ?? null : null,
    }));
    res.json(itens);
  } catch (error) {
    responderErro(res, error);
  }
});

/**
 * Banner global: rolês abertos acontecendo agora a até 100 km do piloto,
 * para quem acorda e quer alcançar o comboio. Fechado não entra (sigilo do
 * ponto de encontro); quem já tem pedido no rolê também não.
 */
rolesRouter.get("/ao-vivo-perto", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      req.query.lat === undefined || req.query.lng === undefined ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180
    ) {
      res.status(400).json({erro: "lat e lng são obrigatórios"});
      return;
    }

    const config = await carregarConfigRoleAoVivo();
    const agora = Date.now();
    const [candidatos, pedidos, bloqueados, meuClube] = await Promise.all([
      roleRepository.listar(janelaBuscaAoVivo(agora, config)),
      usuarioRoleRepository.listarPorUsuario(uid),
      bloqueioRepository.setDoPar(uid),
      clubeDoUsuario(uid),
    ]);
    const perto = filtrarAoVivoPerto(candidatos, {
      uid,
      origem: {lat, lng},
      vinculos: roleIdsComVinculoUsuario(pedidos),
      bloqueados,
      visivel: (role) => roleVisivelPara(role, meuClube),
      agora,
      config,
    });
    if (perto.length === 0) {
      res.json({roles: []});
      return;
    }

    const lista = perto.map((p) => p.role);
    const [criadores, participantes] = await Promise.all([
      enriquecerCriadores(lista, uid),
      enriquecerParticipantesRoles(lista.map((r) => r.id)),
    ]);
    const roles: RoleAoVivoPerto[] = perto.map(({role, distanciaKm}) => {
      const criador = criadores.get(role.criadorId);
      return {
        id: role.id,
        titulo: role.titulo,
        fotoCapaUrl: role.fotoCapaUrl,
        distanciaKm: Math.round(distanciaKm),
        localizacaoAoVivo: role.localizacaoAoVivo,
        confirmados: participantes.get(role.id)?.total ?? 0,
        criador: {
          apelido: criador?.apelido ?? "piloto",
          fotoUrl: criador?.fotoUrl ?? "",
        },
      };
    });
    res.json({roles});
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.get("/:id/modelo", async (req: Request, res: Response) => {
  try {
    const usuario = req.usuario;
    if (!usuario) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!podeUsarModelo(role, isDonoOuAdmin(usuario, role.criadorId))) {
      res.status(403).json({
        erro: "Apenas o criador pode clonar ou editar este rolê",
      });
      return;
    }

    const modelo: RoleModelo = {
      roleIdOrigem: role.id,
      titulo: role.titulo,
      descricao: role.descricao,
      fotoCapaUrl: role.fotoCapaUrl,
      ritmo: role.ritmo,
      localSaida: role.localSaida,
      paradas: role.paradas,
      destinoFinal: role.destinoFinal,
      acesso: role.acesso,
      horaSaida: horaSaoPaulo(role.dataHoraSaida),
      dataHoraSaida: role.dataHoraSaida,
      localizacaoAoVivo: role.localizacaoAoVivo,
      motoclubeId: role.motoclubeId ?? null,
      soMembros: role.soMembros === true,
    };
    res.json(modelo);
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.get("/:id/participantes", async (req: Request, res: Response) => {
  try {
    if (!req.usuario?.uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }

    const lista = await listarParticipantesRole(role.id, role.criadorId);
    res.json(lista);
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 071 — central do rolê. Criador ou piloto aceito; os outros levam 403. */
rolesRouter.get("/:id/ao-vivo", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!(await ehParticipanteAceito(role, uid))) {
      res.status(403).json({
        erro: "Só o líder e os pilotos confirmados acessam a central do rolê",
      });
      return;
    }

    const [config, flags] = await Promise.all([
      carregarConfigRoleAoVivo(),
      carregarFlagsAoVivo(),
    ]);
    const agora = Date.now();
    const janela = janelaAoVivo(role, config);
    const dto: RoleAoVivo = {
      status: statusRole(role, agora, config),
      agora: new Date(agora).toISOString(),
      role: {
        id: role.id,
        titulo: role.titulo,
        fotoCapaUrl: role.fotoCapaUrl,
        dataHoraSaida: role.dataHoraSaida,
        iniciadoEm: role.iniciadoEm,
        encerradoEm: role.encerradoEm,
        localizacaoAoVivo: role.localizacaoAoVivo,
        inicioAoVivo: new Date(janela?.inicio ?? agora).toISOString(),
        fimAoVivo: new Date(janela?.fim ?? agora).toISOString(),
        localSaida: role.localSaida,
        destinoFinal: role.destinoFinal,
        criadorId: role.criadorId,
      },
      souLider: ehLiderDoRole(role, uid),
      flags: {
        comboio: flags.comboio && role.localizacaoAoVivo,
        sos: flags.sos && role.localizacaoAoVivo,
      },
    };
    res.json(dto);
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    const brasoes = await brasoesDosClubes([role]);
    const brasao = role.motoclubeId ? brasoes.get(role.motoclubeId) ?? null : null;
    // SPEC 078 (MC18): quem é de fora vê só "Rolê exclusivo do {sigla}".
    if (!roleVisivelPara(role, await clubeDoUsuario(uid)) && role.criadorId !== uid) {
      res.json({
        id: role.id,
        titulo: role.titulo,
        fotoCapaUrl: role.fotoCapaUrl,
        dataHoraSaida: role.acesso === "fechado" ?
          diaDaSaida(role.dataHoraSaida) :
          role.dataHoraSaida,
        saidaOculta: role.acesso === "fechado",
        exclusivoMotoclube: brasao ?? {slug: "", sigla: "clube", brasaoUrl: ""},
      });
      return;
    }
    const detalhe = await paraDetalhe(
      role,
      uid,
      req.usuario ? isDonoOuAdmin(req.usuario, role.criadorId) : false,
    );
    const perfilLeitor = await usuarioRepository.buscarPorId(uid);
    const admin = perfilLeitor?.admin === true;
    const autores = new Map(
      (await usuarioRepository.buscarPorIds(
        [...new Set((role.albuns ?? []).map((a) => a.criadoPor).filter(Boolean))],
      )).map((u) => [u.uid, u]),
    );
    const albuns = roleAceitaAlbum(role) ? (role.albuns ?? []).map((a) => {
      const autor = autores.get(a.criadoPor);
      return {
        id: a.id,
        url: a.url,
        createdAt: a.createdAt,
        autor: autor ?
          {uid: autor.uid, apelido: apelidoExibicao(autor), fotoUrl: autor.fotoUrl} :
          null,
        possoRemover: podeRemoverAlbum({
          uid, album: a, admin, fotografoAtivo: ehFotografo(perfilLeitor), fotografoId: null,
        }),
      };
    }) : [];
    res.json({
      ...detalhe,
      motoclube: brasao,
      albuns,
      possoPublicarAlbum: roleAceitaAlbum(role) && podePublicarAlbum({
        uid,
        fotografoId: null,
        admin,
        fotografo: ehFotografo(perfilLeitor),
        dataEvento: role.dataHoraSaida,
        agora: new Date(),
      }),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const config = await carregarConfigRoleAoVivo();
    const validado = validarBodyCriacao(body);
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }
    const acesso = parseAcesso(body.acesso);
    if (!acesso) {
      res.status(400).json({erro: ERRO_ACESSO});
      return;
    }

    const clube = await camposClubeDoBody(body, uid, null);
    if (!clube.ok) {
      res.status(clube.status).json({erro: clube.erro});
      return;
    }

    const criado = await roleRepository.criar({
      ...validado.dados,
      ...(clube.campos ?? {}),
      acesso,
      criadorId: uid,
    });
    if (criado.motoclubeId) {
      await avisarNovoRoleDoClube(criado);
    }
    await agendarLembrete(
      {roleId: criado.id, userId: uid, titulo: criado.titulo},
      criado.dataHoraSaida,
    );
    await agendarTarefasAoVivo(criado.id, criado, config);
    log.info("Role", "Rolê criado", {roleId: criado.id, criadorId: uid});
    await registrarAtividade({
      tipo: "role_criado",
      partes: [criado.id],
      autorId: uid,
      alvoTipo: "role",
      alvoId: criado.id,
      refId: criado.id,
      createdAt: criado.createdAt,
    });
    res.status(201).json(criado);
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.put("/:id", async (req: Request, res: Response) => {
  try {
    const usuario = req.usuario;
    if (!usuario) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const id = param(req, "id");
    const existente = await roleRepository.buscarPorId(id);
    if (!existente) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!isDonoOuAdmin(usuario, existente.criadorId)) {
      res.status(403).json({
        erro: "Apenas o criador pode alterar este rolê",
      });
      return;
    }

    if (Date.parse(existente.dataHoraSaida) <= Date.now()) {
      res.status(409).json({erro: "Não dá para editar um rolê que já saiu"});
      return;
    }

    const config = await carregarConfigRoleAoVivo();
    const validado = validarBodyCriacao(
      (req.body ?? {}) as Record<string, unknown>,
    );
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }

    if (validado.dados.localizacaoAoVivo !== existente.localizacaoAoVivo) {
      if (statusRole(existente, Date.now(), config) !== "agendado") {
        res.status(409).json({
          erro: "Só dá para mudar a localização ao vivo antes do rolê começar",
        });
        return;
      }
    }

    const clube = await camposClubeDoBody(
      (req.body ?? {}) as Record<string, unknown>,
      usuario.uid,
      existente,
    );
    if (!clube.ok) {
      res.status(clube.status).json({erro: clube.erro});
      return;
    }
    const dadosComClube = {...validado.dados, ...(clube.campos ?? {})};

    const saidaMudou =
      validado.dados.dataHoraSaida !== existente.dataHoraSaida;
    // Remarcar a saída reabre um rolê encerrado antes da hora (SPEC 071).
    const atualizado = await roleRepository.atualizar(
      id,
      saidaMudou && existente.encerradoEm ?
        {...dadosComClube, encerradoEm: null} :
        dadosComClube,
    );
    if (!atualizado) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }

    await remarcarTarefasAoVivo(id, existente, atualizado, config);

    if (saidaMudou) {
      const aceitos = await usuarioRoleRepository.listarConfirmadosDoRole(
        id,
        100,
      );
      const userIds = aceitos.map((p) => p.usuarioId);
      await cancelarLembretesDoRole(
        id,
        userIds,
        existente.criadorId,
        existente.dataHoraSaida,
      );
      await reagendarLembretesDoRole(
        id,
        atualizado.titulo,
        atualizado.dataHoraSaida,
        userIds,
        existente.criadorId,
      );
      log.info("Role", "Lembretes reagendados", {
        roleId: id,
        participantes: userIds.length + 1,
        novaDataHoraSaida: atualizado.dataHoraSaida,
      });
    }

    // SPEC 078 (MC19): estatística idempotente dos clubes envolvidos.
    if (existente.motoclubeId || atualizado.motoclubeId) {
      await recalcularEstatisticas(existente.motoclubeId);
      if (atualizado.motoclubeId !== existente.motoclubeId) {
        await recalcularEstatisticas(atualizado.motoclubeId);
        await avisarNovoRoleDoClube(atualizado);
      }
    }

    log.info("Role", "Rolê atualizado", {roleId: id, criadorId: existente.criadorId});
    res.json(atualizado);
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.patch("/:id/fixado", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const fixado = (req.body ?? {}).fixado;
    if (typeof fixado !== "boolean") {
      res.status(400).json({erro: "fixado inválido"});
      return;
    }

    const id = param(req, "id");
    const role = await roleRepository.buscarPorId(id);
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (role.criadorId !== uid) {
      res.status(403).json({erro: "Apenas o criador fixa este rolê"});
      return;
    }

    const resultado = await roleRepository.fixarDentroDoTeto(
      id,
      fixado,
      TETO_ROLES_FIXADOS,
    );
    if (resultado === "ausente") {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (resultado === "teto") {
      res.status(400).json({erro: ERRO_TETO_FIXADOS});
      return;
    }
    log.info("Role", fixado ? "Rolê fixado" : "Rolê desfixado", {roleId: id, criadorId: uid});
    res.json({id, fixado});
  } catch (error) {
    responderErro(res, error);
  }
});

/**
 * SPEC 076 — resumo do rolê encerrado: quem foi e as gravações de cada um
 * (as públicas e as minhas). Só líder e aceitos.
 */
rolesRouter.get("/:id/resumo", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!(await ehParticipanteAceito(role, uid))) {
      res.status(403).json({erro: "Só o líder e os pilotos confirmados veem o resumo"});
      return;
    }
    const config = await carregarConfigRoleAoVivo();
    const janela = janelaAoVivo(role, config);
    const [participantes, brutas] = await Promise.all([
      listarParticipantesRole(role.id, role.criadorId),
      roleTelemetriaRepository.listarPorRole(role.id, 50),
    ]);
    const visiveis = brutas.filter((g) => g.publica || g.usuarioId === uid);
    const autores = await usuarioRepository.buscarPorIds(
      visiveis.map((g) => g.usuarioId),
    );
    const porUid = new Map(autores.map((u) => [u.uid, u]));
    res.json({
      role: {
        id: role.id,
        titulo: role.titulo,
        status: statusRole(role, Date.now(), config),
        dataHoraSaida: role.dataHoraSaida,
        inicio: janela ? new Date(janela.inicio).toISOString() : role.dataHoraSaida,
        fim: janela ? new Date(janela.fim).toISOString() : null,
        localSaida: role.localSaida,
        destinoFinal: role.destinoFinal,
        paradas: role.paradas,
        criadorId: role.criadorId,
        localizacaoAoVivo: role.localizacaoAoVivo,
      },
      participantes,
      gravacoes: visiveis.map((g) => ({
        id: g.id,
        usuarioId: g.usuarioId,
        apelido: porUid.get(g.usuarioId)?.apelido ?? "",
        fotoUrl: porUid.get(g.usuarioId)?.fotoUrl ?? "",
        distanciaKm: g.distanciaKm,
        tempoSegundos: g.tempoSegundos,
        velocidadeMaxKmh: g.velocidadeMaxKmh,
        publica: g.publica,
        minha: g.usuarioId === uid,
      })),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 076 — o líder inicia o rolê (até `inicioAntecipadoMaxMin` antes da saída). */
rolesRouter.post("/:id/iniciar", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const id = param(req, "id");
    const role = await roleRepository.buscarPorId(id);
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!ehLiderDoRole(role, uid)) {
      res.status(403).json({erro: "Só o líder inicia o rolê"});
      return;
    }

    const config = await carregarConfigRoleAoVivo();
    const agora = Date.now();
    const status = statusRole(role, agora, config);
    if (status === "ao_vivo" && role.iniciadoEm) {
      // Idempotente: já iniciado.
      res.json({id, status, iniciadoEm: role.iniciadoEm});
      return;
    }
    if (status !== "agendado") {
      res.status(409).json({erro: "O rolê não está agendado"});
      return;
    }
    const faltaMs = Date.parse(role.dataHoraSaida) - agora;
    if (faltaMs > config.inicioAntecipadoMaxMin * 60 * 1000) {
      res.status(409).json({
        erro: `Só dá para iniciar o rolê até ${config.inicioAntecipadoMaxMin} min antes da saída`,
        codigo: "cedo_demais",
      });
      return;
    }

    const iniciadoEm = new Date(agora).toISOString();
    const atualizado = await roleRepository.atualizar(id, {
      iniciadoEm,
      iniciadoPor: uid,
    });
    if (!atualizado) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    await remarcarTarefasAoVivo(id, role, atualizado, config);
    await dispararInicioRoleAoVivo(atualizado);
    log.info("Role", "Rolê iniciado pelo líder", {roleId: id, criadorId: uid});
    res.json({
      id,
      status: statusRole(atualizado, Date.now(), config),
      iniciadoEm: atualizado.iniciadoEm ?? iniciadoEm,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 071 — o líder fecha a janela ao vivo antes do fim. */
rolesRouter.post("/:id/encerrar", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const id = param(req, "id");
    const role = await roleRepository.buscarPorId(id);
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!ehLiderDoRole(role, uid)) {
      res.status(403).json({erro: "Só o líder encerra o rolê"});
      return;
    }

    const config = await carregarConfigRoleAoVivo();
    if (statusRole(role, Date.now(), config) !== "ao_vivo") {
      res.status(409).json({erro: "O rolê não está ao vivo"});
      return;
    }

    const encerradoEm = new Date().toISOString();
    const atualizado = await roleRepository.atualizar(id, {encerradoEm});
    if (!atualizado) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    await cancelarTarefasAoVivo(id, role, config, ["fim"]);
    await aoEncerrarRole(id, "lider");
    log.info("Role", "Rolê encerrado pelo líder", {roleId: id, criadorId: uid});
    res.json({
      id,
      status: statusRole(atualizado, Date.now(), config),
      encerradoEm: atualizado.encerradoEm ?? encerradoEm,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

rolesRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const usuario = req.usuario;
    if (!usuario) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const id = param(req, "id");
    const existente = await roleRepository.buscarPorId(id);
    if (!existente) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    let podeApagar = isDonoOuAdmin(usuario, existente.criadorId);
    if (!podeApagar) {
      const perfil = await usuarioRepository.buscarPorId(usuario.uid);
      podeApagar = perfil?.admin === true;
    }
    if (!podeApagar) {
      res.status(403).json({
        erro: "Apenas o criador ou um administrador pode remover este rolê",
      });
      return;
    }

    const aceitos = await usuarioRoleRepository.listarConfirmadosDoRole(
      id,
      100,
    );
    const userIds = aceitos.map((p) => p.usuarioId);
    await cancelarLembretesDoRole(
      id,
      userIds,
      existente.criadorId,
      existente.dataHoraSaida,
    );
    await cancelarTarefasAoVivo(
      id,
      existente,
      await carregarConfigRoleAoVivo(),
    );

    // Confirmados (aceito === true), sem filtrar `notificar` — o rolê some.
    const aNotificar = aceitos
      .map((p) => p.usuarioId)
      .filter((uid) => uid && uid !== existente.criadorId);
    log.info("Role", "Cancelamento — notificando confirmados", {
      roleId: id,
      confirmados: aceitos.length,
      aNotificar,
    });

    const resultadosPush = await Promise.all(
      aNotificar.map((uid) =>
        notificarCancelamentoRole(uid, id, existente.titulo),
      ),
    );
    const semTokens = resultadosPush
      .filter((r) => r.tokens === 0)
      .map((r) => r.uid);
    const comErroFcm = resultadosPush
      .filter((r) => r.falha > 0)
      .map((r) => ({uid: r.uid, erros: r.erros}));
    log.info("Role", "Cancelamento — resultado push", {
      roleId: id,
      uidsNotificados: aNotificar,
      tokensEncontrados: resultadosPush.reduce((acc, r) => acc + r.tokens, 0),
      enviosOk: resultadosPush.reduce((acc, r) => acc + r.sucesso, 0),
      semTokens,
      comErroFcm,
      ignoradoEmulator: resultadosPush.some((r) => r.ignoradoEmulator),
    });

    const vinculosRemovidos = await usuarioRoleRepository.removerPorRoleId(id);
    const feedbacksRemovidos =
      await usuarioRoleFeedbackRepository.removerPorRole(id);
    await roleRepository.remover(id);
    await recalcularEstatisticas(existente.motoclubeId);
    await removerAtividadesDoAlvo("role", id, ["role_criado", "role_realizado", "entrada_role"]);
    // SPEC 072: rolê apagado não deixa posição do comboio para trás.
    try {
      await presencaComboioRepository.apagarPorRole(id);
    } catch (error) {
      log.warn("Role", "Falha ao apagar presenças do comboio", {
        roleId: id,
        detalhe: String(error),
      });
    }
    log.info("Role", "Rolê removido", {
      roleId: id,
      criadorId: existente.criadorId,
      lembretesCancelados: userIds.length + 1,
      vinculosRemovidos,
      feedbacksRemovidos,
      confirmadosNotificados: aNotificar.length,
    });
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
