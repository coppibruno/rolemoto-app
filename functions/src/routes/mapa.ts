import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {carregarConfigRoleAoVivo} from "../lib/config-role-ao-vivo";
import {erroDe, log} from "../lib/log";
import {relampagosDoMapa} from "../lib/relampago-servico";
import {distanciaViagemKm} from "../lib/mapa-viagem";
import {
  criarCacheCurto,
  ehRotaBiker,
  eventosDaJanela,
  limitarPinos,
  pinosDeEventos,
  pinosDeLocais,
  pinosDeRoles,
  serieDiaDoEvento,
  validarQueryMapa,
  type PinoMapa,
  type RespostaMapa,
  type TipoMapa,
} from "../lib/mapa";
import {clubesDoUsuario, roleVisivelPara} from "../lib/motoclube";
import {param} from "../lib/params";
import {enriquecerParticipantesEventos, enriquecerParticipantesRoles} from "../lib/participantes";
import {ofertaDoCard, resumoVigente} from "../lib/oferta-local";
import {leitorDe, aplicarSigiloEventos} from "../lib/sigilo-evento";
import {
  diaDaSaida,
  localSaidaOculto,
  saidaReservada,
} from "../lib/sigilo-saida";
import {statusRole} from "../lib/status-role";
import {tipoDoDocumento} from "../lib/tipo-local";
import {apelidoExibicao} from "../lib/apelido";
import {estaNoParBloqueado} from "../lib/moderacao";
import {
  bloqueioRepository,
  eventoRepository,
  localRepository,
  motoclubeRepository,
  ofertaLocalRepository,
  roleRepository,
  usuarioEventoRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import type {Local} from "../types/local";
import type {Role} from "../types/role";

/**
 * SPEC 082 — Mapa.
 *
 * GET /mapa?lat=&lng=&raioKm=&tipos=role,evento,local,servico
 * GET /mapa/item/:tipo/:id
 *
 * Pinos leves. As leituras que não dependem de quem pergunta ficam 60 s em
 * memória; o sigilo é aplicado por usuário depois, nunca dentro do cache.
 */
export const mapaRouter = Router();

mapaRouter.use(autenticar);
mapaRouter.use(rateLimitAutenticado);

const TTL_CACHE_MS = 60 * 1000;
const TETO_LEITURA = 200;
const HORA_MS = 60 * 60 * 1000;

// A janela (10/20/30/60 dias) muda a consulta: um cache por janela.
const cachesRoles = new Map<number, ReturnType<typeof criarCacheCurto<Role[]>>>();
const cachesEventos = new Map<number, ReturnType<typeof criarCacheCurto<Evento[]>>>();
const cacheDe = <T>(
  mapa: Map<number, ReturnType<typeof criarCacheCurto<T>>>,
  dias: number,
) => {
  let c = mapa.get(dias);
  if (!c) {
    c = criarCacheCurto<T>(TTL_CACHE_MS);
    mapa.set(dias, c);
  }
  return c;
};
const lerLocais = criarCacheCurto<Local[]>(TTL_CACHE_MS);

const carregarRoles = async (agora: number, dias: number): Promise<Role[]> => {
  const config = await carregarConfigRoleAoVivo();
  const roles = await cacheDe(cachesRoles, dias)(() =>
    roleRepository.listar({
      // Rolê em andamento saiu antes de agora: a borda de trás tem uma duração de folga.
      dataInicioIso: new Date(agora - 2 * config.duracaoPadraoHoras * HORA_MS).toISOString(),
      dataFimIso: new Date(agora + dias * 24 * HORA_MS).toISOString(),
    }),
  );
  if (roles.length >= TETO_LEITURA) {
    log.warn("mapa", "teto de leitura de rolês atingido", {total: roles.length});
  }
  return roles;
};

const carregarEventos = async (agora: number, dias: number): Promise<Evento[]> => {
  const eventos = await cacheDe(cachesEventos, dias)(() =>
    eventoRepository.listarFuturos({
      dataInicioIso: new Date(agora).toISOString(),
      dataFimIso: new Date(agora + dias * 24 * HORA_MS).toISOString(),
    }),
  );
  if (eventos.length >= TETO_LEITURA) {
    log.warn("mapa", "teto de leitura de eventos atingido", {total: eventos.length});
  }
  return eventos;
};

const clubeDoUsuario = async (uid: string): Promise<string[]> =>
  clubesDoUsuario(await usuarioRepository.buscarPorId(uid));

mapaRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const query = validarQueryMapa(req.query);
    if ("erro" in query) {
      res.status(400).json({erro: query.erro});
      return;
    }
    const agora = Date.now();
    const origem = {lat: query.lat, lng: query.lng, raioKm: query.raioKm};
    const querRoles = query.tipos.includes("role");
    const querEventos = query.tipos.includes("evento");
    const querLocais = query.tipos.some(
      (t) => t === "local" || t === "servico" || t === "rotabiker",
    );

    const [bloqueados, config] = await Promise.all([
      bloqueioRepository.setDoPar(uid),
      carregarConfigRoleAoVivo(),
    ]);

    const pinos: PinoMapa[] = [];

    if (querRoles) {
      const [roles, vinculos, meuClubeId] = await Promise.all([
        carregarRoles(agora, query.dias),
        usuarioRoleRepository.listarPorUsuario(uid),
        clubeDoUsuario(uid),
      ]);
      const aceitos = new Set(vinculos.filter((v) => v.aceito).map((v) => v.roleId));
      pinos.push(...pinosDeRoles(roles, {
        uid, agora, config, origem, aceitos, meuClubeId, bloqueados, dias: query.dias,
      }));
    }

    if (querEventos) {
      const [eventos, inscricoes, leitor] = await Promise.all([
        carregarEventos(agora, query.dias),
        usuarioEventoRepository.listarPorUsuario(uid),
        leitorDe(uid),
      ]);
      const daJanela = eventosDaJanela(eventos, agora, query.dias);
      const comSigilo = await aplicarSigiloEventos(
        daJanela,
        leitor,
        new Set(inscricoes.map((i) => i.eventoId)),
      );
      pinos.push(...pinosDeEventos(comSigilo, origem, agora, bloqueados, query.dias));
    }

    if (querLocais) {
      const locais = await lerLocais(() => localRepository.listar());
      pinos.push(...pinosDeLocais(locais, origem, query.tipos, bloqueados));
    }

    const {pinos: finais, truncado} = limitarPinos(pinos, origem);
    // SPEC 083: o relâmpago não segue o filtro de tipo. Falha dele não derruba o mapa.
    const relampagos = await relampagosDoMapa(uid, origem, bloqueados, agora).catch((e) => {
      log.warn("mapa", "falha ao ler relâmpagos", {...erroDe(e)});
      return [];
    });
    const resposta: RespostaMapa = {
      pinos: finais,
      relampagos,
      geradoEm: new Date(agora).toISOString(),
      ...(truncado ? {truncado: true} : {}),
    };
    res.json(resposta);
  } catch (error) {
    responderErro(res, error);
  }
});

const TIPOS_ITEM: readonly TipoMapa[] = ["role", "evento", "local", "rotabiker", "servico"];

const naoEncontrado = (res: Response) =>
  res.status(404).json({erro: "Item não encontrado"});

type Ponto = {lat: number; lng: number; nome: string};

mapaRouter.get("/item/:tipo/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const tipo = param(req, "tipo") as TipoMapa;
    const id = param(req, "id");
    if (!TIPOS_ITEM.includes(tipo)) {
      res.status(400).json({erro: "tipo inválido"});
      return;
    }
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    const agora = Date.now();

    if (tipo === "role") {
      const role = await roleRepository.buscarPorId(id);
      if (!role || estaNoParBloqueado(bloqueados, role.criadorId)) {
        naoEncontrado(res);
        return;
      }
      const meuClubeId = await clubeDoUsuario(uid);
      if (role.criadorId !== uid && !roleVisivelPara(role, meuClubeId)) {
        naoEncontrado(res);
        return;
      }
      const [vinculo, config, criador, participantes, clube] = await Promise.all([
        usuarioRoleRepository.buscarPorUsuarioERole(uid, role.id),
        carregarConfigRoleAoVivo(),
        usuarioRepository.buscarPorId(role.criadorId),
        enriquecerParticipantesRoles([role.id]),
        role.motoclubeId ?
          motoclubeRepository.buscarPorIds([role.motoclubeId]) :
          Promise.resolve([]),
      ]);
      const aceito = vinculo?.aceito === true;
      const reservada = saidaReservada(role, uid, aceito);
      const saida = reservada ? localSaidaOculto(role) : role.localSaida;
      const paradas: Ponto[] = role.paradas.map((p) => ({
        lat: p.lat,
        lng: p.lng,
        nome: p.nome || p.endereco,
      }));
      const trajeto = reservada ?
        [...role.paradas, role.destinoFinal] :
        [role.localSaida, ...role.paradas, role.destinoFinal];
      res.json({
        tipo: "role",
        id: role.id,
        titulo: role.titulo,
        inicio: reservada ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
        aoVivo: statusRole(role, agora, config) === "ao_vivo",
        saidaOculta: reservada,
        saida: {
          lat: saida.lat,
          lng: saida.lng,
          nome: reservada ? "" : role.localSaida.nome || role.localSaida.endereco,
          endereco: saida.endereco,
        },
        destino: {
          lat: role.destinoFinal.lat,
          lng: role.destinoFinal.lng,
          nome: role.destinoFinal.nome || role.destinoFinal.endereco,
        },
        paradas,
        trajeto: trajeto.map((p) => ({lat: p.lat, lng: p.lng})),
        rotaKm: distanciaViagemKm(role),
        organizador: apelidoExibicao(criador),
        motoclubeSigla: clube.find((c) => c.status === "ativo")?.sigla ?? null,
        confirmados: participantes.get(role.id)?.total ?? 0,
        participando: aceito || role.criadorId === uid,
        acesso: role.acesso,
      });
      return;
    }

    if (tipo === "evento") {
      const evento = await eventoRepository.buscarPorId(id);
      if (!evento || evento.cancelada || estaNoParBloqueado(bloqueados, evento.criadorId)) {
        naoEncontrado(res);
        return;
      }
      const [leitor, inscricoes, participantes] = await Promise.all([
        leitorDe(uid),
        usuarioEventoRepository.listarPorUsuario(uid),
        enriquecerParticipantesEventos([evento.id]),
      ]);
      const inscritos = new Set(inscricoes.map((i) => i.eventoId));
      const [liberado] = await aplicarSigiloEventos([evento], leitor, inscritos);
      if (liberado.horarioOculto) {
        // Sem ponto liberado não existe pino, e o card não entrega o local.
        naoEncontrado(res);
        return;
      }
      const inicio = Date.parse(evento.dataHoraAbertura);
      const fim = evento.dataHoraEncerramento ?
        Date.parse(evento.dataHoraEncerramento) :
        inicio + 4 * HORA_MS;
      res.json({
        tipo: "evento",
        id: evento.id,
        titulo: evento.titulo,
        categoria: evento.tipo,
        inicio: evento.dataHoraAbertura,
        aoVivo: inicio <= agora && agora < fim,
        serieDia: serieDiaDoEvento(evento) ?? null,
        local: {
          lat: evento.local.lat,
          lng: evento.local.lng,
          nome: evento.local.nome || evento.local.endereco,
          endereco: evento.local.endereco,
        },
        gratis: evento.acesso === "gratis",
        confirmados: participantes.get(evento.id)?.total ?? 0,
        participando: inscritos.has(evento.id),
        motoclubeSigla: liberado.motoclubeSigla,
      });
      return;
    }

    const local = await localRepository.buscarPorId(id);
    const ehServico = tipo === "servico";
    const tipoDoc = local ? tipoDoDocumento(local) : "local";
    // `rotabiker` é local marcado; o pino do mapa já diz qual dos dois é.
    if (!local || tipoDoc !== (ehServico ? "servico" : "local") ||
      estaNoParBloqueado(bloqueados, local.criadorId)) {
      naoEncontrado(res);
      return;
    }
    // SPEC 091 AP15: selo e faixa da oferta só no card de prévia (o pino não muda).
    const vigente = ofertaDoCard(await ofertaLocalRepository.listarPorLocal(local.id), new Date());
    res.json({
      ofertaVigente: vigente ? resumoVigente(vigente) : null,
      tipo: ehRotaBiker(local) ? "rotabiker" : tipo,
      rotaBikerNumero: ehRotaBiker(local) ? local.rotaBikerNumero ?? null : null,
      id: local.id,
      titulo: local.nome,
      categoria: local.categoria,
      endereco: local.endereco,
      lat: local.lat,
      lng: local.lng,
      notaMedia: local.notaMedia,
      totalAvaliacoes: local.totalAvaliacoes,
      aberto24h: local.aberto24h,
      horarios: local.horarios,
    });
  } catch (error) {
    responderErro(res, error);
  }
});
