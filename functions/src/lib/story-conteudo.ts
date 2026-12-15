import {resumirTracado} from "./atividade";
import {eventoEncerrouParaAvaliacao} from "./avaliacao-experiencia";
import {carregarConfigRoleAoVivo} from "./config-role-ao-vivo";
import {clubesDoUsuario, roleVisivelPara} from "./motoclube";
import {ehMembroDoClube} from "./participacao-evento";
import {TEXTO_LOCAL_OCULTO, diaDaSaida, saidaReservada} from "./sigilo-saida";
import {statusRole} from "./status-role";
import {
  eventoRepository,
  roleRepository,
  roleTelemetriaRepository,
  usuarioEventoRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import type {Role} from "../types/role";
import type {RoleTelemetria} from "../types/role-telemetria";
import type {
  ConteudoStory,
  ConteudoStoryRef,
  StoryLocal,
  TipoConteudoStory,
} from "../types/story-local";
import type {Usuario} from "../types/usuario";

/** SPEC 081 — quem recebe o aviso de "compartilhou seu …" e a quem pertence o item. */
export type AlvoConteudo = {
  autorUid: string;
  rotulo: "rolê" | "evento" | "traçado";
};

type Leitor = {uid: string | null; usuario: Usuario | null};

const nomeDoPonto = (ponto: {nome: string; endereco: string}): string =>
  ponto.nome?.trim() || ponto.endereco?.trim() || "";

const unicos = (valores: string[]): string[] => [...new Set(valores)];

export const ehTipoConteudo = (valor: unknown): valor is TipoConteudoStory =>
  valor === "role" || valor === "evento" || valor === "telemetria";

const chave = (ref: ConteudoStoryRef): string => `${ref.tipo}:${ref.id}`;

/** Rolê apagado (cancelado) some; rolê fechado esconde saída de quem não foi aceito. */
const paraRole = (
  role: Role,
  leitor: Leitor,
  aceito: boolean,
  encerrado: boolean,
): ConteudoStory | null => {
  if (!roleVisivelPara(role, clubesDoUsuario(leitor.usuario))) {
    return null;
  }
  const oculta = saidaReservada(role, leitor.uid, aceito);
  return {
    tipo: "role",
    id: role.id,
    titulo: role.titulo,
    fotoCapaUrl: role.fotoCapaUrl,
    dataHora: oculta ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
    saidaNome: oculta ? TEXTO_LOCAL_OCULTO : nomeDoPonto(role.localSaida) || null,
    destinoNome: nomeDoPonto(role.destinoFinal),
    saidaOculta: oculta,
    encerrado,
  };
};

const eventoReservadoPara = (
  evento: Evento,
  leitor: Leitor,
  inscrito: boolean,
): boolean =>
  evento.participacao !== "aberto" &&
  !inscrito &&
  !(evento.participacao !== "fechado" &&
    ehMembroDoClube(evento, leitor.usuario?.motoclube?.id ?? null)) &&
  leitor.uid !== evento.criadorId &&
  leitor.usuario?.admin !== true;

const paraEvento = (
  evento: Evento,
  leitor: Leitor,
  inscrito: boolean,
): ConteudoStory | null => {
  if (evento.cancelada) {
    return null;
  }
  const reservado = eventoReservadoPara(evento, leitor, inscrito);
  return {
    tipo: "evento",
    id: evento.id,
    titulo: evento.titulo,
    fotoCapaUrl: evento.fotoCapaUrl,
    dataHora: reservado ? null : evento.dataHoraAbertura,
    localNome: reservado ? "" : nomeDoPonto(evento.local),
    encerrado: eventoEncerrouParaAvaliacao(evento),
  };
};

const paraTelemetria = (
  t: RoleTelemetria,
  leitor: Leitor,
): ConteudoStory | null => {
  if (!t.publica && t.usuarioId !== leitor.uid) {
    return null;
  }
  return {
    tipo: "telemetria",
    id: t.id,
    titulo: t.titulo,
    tracadoResumo: resumirTracado(t.tracado ?? ""),
    distanciaKm: t.distanciaKm,
    tempoMovimentoSegundos: t.tempoMovimentoSegundos,
    velocidadeMediaKmh: t.velocidadeMediaKmh,
  };
};

/**
 * Card de cada story com `conteudo`, montado do documento atual para quem lê.
 * Item apagado, cancelado ou fora do alcance de quem lê fica de fora do mapa
 * (o player pula a story). Story sem `conteudo` não entra no mapa.
 */
export const montarConteudos = async (
  stories: StoryLocal[],
  leitorUid: string | null,
): Promise<Map<string, ConteudoStory>> => {
  const refs = stories.flatMap((story) => story.conteudo ? [story.conteudo] : []);
  const resultado = new Map<string, ConteudoStory>();
  if (refs.length === 0) {
    return resultado;
  }
  const idsDe = (tipo: TipoConteudoStory) =>
    unicos(refs.filter((ref) => ref.tipo === tipo).map((ref) => ref.id));
  const roleIds = idsDe("role");
  const eventoIds = idsDe("evento");
  const telemetriaIds = idsDe("telemetria");
  const [roles, eventos, telemetrias, usuario, config] = await Promise.all([
    roleRepository.buscarPorIds(roleIds),
    eventoRepository.buscarPorIds(eventoIds),
    Promise.all(telemetriaIds.map((id) => roleTelemetriaRepository.buscarPorId(id))),
    leitorUid ? usuarioRepository.buscarPorId(leitorUid) : Promise.resolve(null),
    roleIds.length > 0 ? carregarConfigRoleAoVivo() : Promise.resolve(null),
  ]);
  const leitor: Leitor = {uid: leitorUid, usuario};
  const [aceitos, inscritos] = await Promise.all([
    Promise.all(roles.map(async (role) => {
      if (!leitorUid || role.criadorId === leitorUid) {
        return role.criadorId === leitorUid;
      }
      const vinculo = await usuarioRoleRepository.buscarPorId(`${leitorUid}_${role.id}`);
      return vinculo?.aceito === true;
    })),
    Promise.all(eventos.map(async (evento) => {
      if (!leitorUid) {
        return false;
      }
      return (await usuarioEventoRepository.buscarPorId(`${leitorUid}_${evento.id}`)) !== null;
    })),
  ]);
  const agora = Date.now();
  roles.forEach((role, i) => {
    const encerrado = config ? statusRole(role, agora, config) === "encerrado" : false;
    const card = paraRole(role, leitor, aceitos[i], encerrado);
    if (card) {
      resultado.set(chave({tipo: "role", id: role.id}), card);
    }
  });
  eventos.forEach((evento, i) => {
    const card = paraEvento(evento, leitor, inscritos[i]);
    if (card) {
      resultado.set(chave({tipo: "evento", id: evento.id}), card);
    }
  });
  telemetrias.forEach((t) => {
    const card = t ? paraTelemetria(t, leitor) : null;
    if (card && t) {
      resultado.set(chave({tipo: "telemetria", id: t.id}), card);
    }
  });
  return resultado;
};

/** Deixa só as stories que ainda têm o que mostrar (foto, ou card com item vivo). */
export const comConteudoValido = async (
  stories: StoryLocal[],
  leitorUid: string | null,
): Promise<{stories: StoryLocal[]; cards: Map<string, ConteudoStory>}> => {
  const cards = await montarConteudos(stories, leitorUid);
  return {
    stories: stories.filter((story) =>
      !story.conteudo || cards.has(chave(story.conteudo))),
    cards,
  };
};

export const cardDaStory = (
  story: StoryLocal,
  cards: Map<string, ConteudoStory>,
): ConteudoStory | null =>
  story.conteudo ? cards.get(chave(story.conteudo)) ?? null : null;

export type ResultadoAlvo =
  | {ok: true; alvo: AlvoConteudo}
  | {ok: false; status: 403 | 404};

/** Item existe, não foi cancelado e quem pede enxerga no feed. */
export const validarAlvoConteudo = async (
  uid: string,
  ref: ConteudoStoryRef,
): Promise<ResultadoAlvo> => {
  if (ref.tipo === "role") {
    const role = await roleRepository.buscarPorId(ref.id);
    if (!role) {
      return {ok: false, status: 404};
    }
    const usuario = await usuarioRepository.buscarPorId(uid);
    if (!roleVisivelPara(role, clubesDoUsuario(usuario))) {
      return {ok: false, status: 403};
    }
    return {ok: true, alvo: {autorUid: role.criadorId, rotulo: "rolê"}};
  }
  if (ref.tipo === "evento") {
    const evento = await eventoRepository.buscarPorId(ref.id);
    if (!evento || evento.cancelada) {
      return {ok: false, status: 404};
    }
    return {ok: true, alvo: {autorUid: evento.criadorId, rotulo: "evento"}};
  }
  const t = await roleTelemetriaRepository.buscarPorId(ref.id);
  if (!t) {
    return {ok: false, status: 404};
  }
  if (!t.publica && t.usuarioId !== uid) {
    return {ok: false, status: 403};
  }
  return {ok: true, alvo: {autorUid: t.usuarioId, rotulo: "traçado"}};
};
