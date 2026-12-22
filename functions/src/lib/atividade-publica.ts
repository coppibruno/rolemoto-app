import {apelidoExibicao} from "./apelido";
import {agruparCompactos, ehCompacto, resumirTracado} from "./atividade";
import {eventoEncerrouParaAvaliacao} from "./avaliacao-experiencia";
import {ehMembroDoClube} from "./participacao-evento";
import {erroDe, log} from "./log";
import {
  brasaoDe,
  clubesDoUsuario,
  estaNoClube,
  roleVisivelPara,
  type ClubesDoLeitor,
} from "./motoclube";
import {TEXTO_LOCAL_OCULTO, diaDaSaida, saidaReservada} from "./sigilo-saida";
import type {Motoclube} from "../types/motoclube";
import {
  atividadeRepository,
  eventoRepository,
  motoclubeRepository,
  localRepository,
  postFotoRepository,
  roleRepository,
  roleTelemetriaRepository,
  usuarioEventoFeedbackRepository,
  usuarioEventoRepository,
  usuarioLocalFeedbackRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {
  AlvoAtividade,
  AlvoRoleAtividade,
  Atividade,
  ItemAtividade,
  MinhaParticipacaoRole,
} from "../types/atividade";
import type {
  UsuarioEventoFeedbackDoc,
  UsuarioLocalFeedbackDoc,
} from "../types/avaliacao-experiencia";
import type {Evento} from "../types/evento";
import type {Local} from "../types/local";
import type {AutorPost, PostFoto} from "../types/post-foto";
import type {Role} from "../types/role";
import type {RoleTelemetria} from "../types/role-telemetria";
import type {Usuario} from "../types/usuario";
import type {UsuarioRole} from "../types/usuario-role";

const MAX_PARTICIPANTES_CARD = 5;
const MAX_AUTORES_EXIBIDOS = 3;

type Contexto = {
  tokenUid: string;
  usuarios: Map<string, Usuario>;
  posts: Map<string, PostFoto>;
  telemetrias: Map<string, RoleTelemetria>;
  roles: Map<string, Role>;
  confirmados: Map<string, number>;
  minhasParticipacoes: Map<string, UsuarioRole | null>;
  participantes: Map<string, string[]>;
  eventos: Map<string, Evento>;
  inscritos: Set<string>;
  locais: Map<string, Local>;
  avaliacoesLocal: Map<string, UsuarioLocalFeedbackDoc>;
  avaliacoesEvento: Map<string, UsuarioEventoFeedbackDoc>;
  curtidas: Set<string>;
  /** SPEC 078 — clubes citados (marca de foto, entrada, rolê do clube). */
  motoclubes: Map<string, Motoclube>;
  /** Clube ativo do leitor, para rolê `soMembros`. */
  meuClubeId: ClubesDoLeitor;
};

const porId = <T extends {id: string}>(itens: T[]): Map<string, T> =>
  new Map(itens.map((item) => [item.id, item]));

const unicos = (valores: string[]): string[] => [...new Set(valores.filter(Boolean))];

const idsDo = (atividades: Atividade[], alvoTipo: Atividade["alvoTipo"]): string[] =>
  unicos(atividades.filter((a) => a.alvoTipo === alvoTipo).map((a) => a.alvoId));

const refsDo = (atividades: Atividade[], tipo: Atividade["tipo"]): string[] =>
  unicos(atividades.filter((a) => a.tipo === tipo).map((a) => a.refId));

export const autorPublico = (uid: string, usuario: Usuario | undefined): AutorPost => ({
  uid,
  apelido: apelidoExibicao(usuario),
  fotoUrl: usuario?.fotoUrl ?? "",
});

/** Autor com o brasão do clube (feed e stories). */
export const autorComBrasao = (uid: string, usuario: Usuario | undefined): AutorPost => ({
  ...autorPublico(uid, usuario),
  motoclube: brasaoDe(usuario?.motoclube),
});

const porChave = async <V>(
  chaves: string[],
  carregar: (chave: string) => Promise<V>,
): Promise<Map<string, V>> => {
  const valores = await Promise.all(chaves.map(carregar));
  return new Map(chaves.map((chave, i) => [chave, valores[i]]));
};

const carregarContexto = async (atividades: Atividade[], tokenUid: string): Promise<Contexto> => {
  const postIds = idsDo(atividades, "post");
  const telemetriaIds = idsDo(atividades, "telemetria");
  const roleIds = idsDo(atividades, "role");
  const realizados = unicos(
    atividades.filter((a) => a.tipo === "role_realizado").map((a) => a.alvoId),
  );

  const [posts, telemetrias, roles, avalLocal, avalEvento, curtidas] = await Promise.all([
    postFotoRepository.buscarPorIds(postIds),
    porChave(telemetriaIds, (id) => roleTelemetriaRepository.buscarPorId(id)),
    roleRepository.buscarPorIds(roleIds),
    usuarioLocalFeedbackRepository.buscarPorIds(refsDo(atividades, "avaliacao_local")),
    usuarioEventoFeedbackRepository.buscarPorIds(refsDo(atividades, "avaliacao_evento")),
    atividadeRepository.curtidasDe(tokenUid, atividades.map((a) => a.id)),
  ]);

  const marcas = posts.filter((p) => p.marcaTipo && p.marcaId);
  const localIds = unicos([
    ...idsDo(atividades, "local"),
    ...marcas.filter((p) => p.marcaTipo === "local").map((p) => p.marcaId as string),
  ]);
  const eventoIds = unicos([
    ...idsDo(atividades, "evento"),
    ...marcas.filter((p) => p.marcaTipo === "evento").map((p) => p.marcaId as string),
  ]);

  const [locais, eventos, confirmados, minhas, inscricoes, participantes] = await Promise.all([
    localRepository.buscarPorIds(localIds),
    eventoRepository.buscarPorIds(eventoIds),
    porChave(roleIds, (id) => usuarioRoleRepository.contarConfirmados(id)),
    porChave(roleIds, (id) => usuarioRoleRepository.buscarPorId(`${tokenUid}_${id}`)),
    porChave(idsDo(atividades, "evento"), (id) =>
      usuarioEventoRepository.buscarPorId(`${tokenUid}_${id}`)),
    porChave(realizados, async (id) =>
      (await usuarioRoleRepository.listarConfirmadosDoRole(id, MAX_PARTICIPANTES_CARD))
        .map((vinculo) => vinculo.usuarioId)),
  ]);

  const clubeIds = unicos([
    ...idsDo(atividades, "motoclube"),
    ...marcas.filter((p) => p.marcaTipo === "motoclube").map((p) => p.marcaId as string),
    ...roles.map((r) => r.motoclubeId ?? ""),
  ]);
  const uids = unicos([
    tokenUid,
    ...atividades.map((a) => a.autorId),
    ...[...participantes.values()].flat(),
  ]);
  const [usuarios, clubes] = await Promise.all([
    usuarioRepository.buscarPorIds(uids),
    motoclubeRepository.buscarPorIds(clubeIds),
  ]);
  const eu = usuarios.find((u) => u.uid === tokenUid);

  const telemetriasValidas = new Map<string, RoleTelemetria>();
  telemetrias.forEach((valor, chave) => {
    if (valor) telemetriasValidas.set(chave, valor);
  });

  return {
    tokenUid,
    usuarios: new Map(usuarios.map((u) => [u.uid, u])),
    posts: porId(posts),
    telemetrias: telemetriasValidas,
    roles: porId(roles),
    confirmados,
    minhasParticipacoes: minhas,
    participantes,
    eventos: porId(eventos),
    inscritos: new Set([...inscricoes].filter(([, v]) => v !== null).map(([k]) => k)),
    locais: porId(locais),
    avaliacoesLocal: porId(avalLocal),
    avaliacoesEvento: porId(avalEvento),
    curtidas,
    motoclubes: porId(clubes),
    meuClubeId: clubesDoUsuario(eu),
  };
};

const nomeDoPonto = (ponto: {nome: string; endereco: string}): string =>
  ponto.nome?.trim() || ponto.endereco?.trim() || "";

const minhaParticipacao = (role: Role, ctx: Contexto): MinhaParticipacaoRole => {
  if (role.criadorId === ctx.tokenUid) return "confirmado";
  const vinculo = ctx.minhasParticipacoes.get(role.id);
  if (!vinculo) return "nenhuma";
  return vinculo.aceito ? "confirmado" : "pendente";
};

const alvoRole = (atividade: Atividade, ctx: Contexto): AlvoRoleAtividade | null => {
  const role = ctx.roles.get(atividade.alvoId);
  if (!role) return null;
  const participacao = minhaParticipacao(role, ctx);
  const reservada = saidaReservada(role, ctx.tokenUid, participacao === "confirmado");
  const alvo: AlvoRoleAtividade = {
    tipo: "role",
    id: role.id,
    titulo: role.titulo,
    fotoCapaUrl: role.fotoCapaUrl,
    ritmo: role.ritmo,
    acesso: role.acesso,
    dataHoraSaida: reservada ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
    saidaNome: reservada ? TEXTO_LOCAL_OCULTO : nomeDoPonto(role.localSaida),
    destinoNome: nomeDoPonto(role.destinoFinal),
    confirmados: ctx.confirmados.get(role.id) ?? 0,
    jaSaiu: Date.parse(role.dataHoraSaida) <= Date.now(),
    minhaParticipacao: participacao,
  };
  if (reservada) alvo.saidaOculta = true;
  const clube = role.motoclubeId ? ctx.motoclubes.get(role.motoclubeId) : undefined;
  if (clube && clube.status === "ativo") {
    alvo.motoclube = {slug: clube.slug, sigla: clube.sigla, brasaoUrl: clube.brasaoUrl};
  }
  if (atividade.tipo === "role_realizado") {
    alvo.participantes = (ctx.participantes.get(role.id) ?? []).map((uid) => ({
      uid,
      fotoUrl: ctx.usuarios.get(uid)?.fotoUrl ?? "",
    }));
  }
  return alvo;
};

const marcaDoPost = (post: PostFoto, ctx: Contexto) => {
  if (!post.marcaTipo || !post.marcaId) return null;
  let nome: string | undefined;
  if (post.marcaTipo === "local") nome = ctx.locais.get(post.marcaId)?.nome;
  else if (post.marcaTipo === "evento") nome = ctx.eventos.get(post.marcaId)?.titulo;
  else {
    const clube = ctx.motoclubes.get(post.marcaId);
    nome = clube && clube.status === "ativo" ? clube.nome : undefined;
  }
  return nome ? {tipo: post.marcaTipo, id: post.marcaId, nome} : null;
};

/** `null` quando a origem sumiu (ou a telemetria deixou de ser pública). */
const alvoDe = (atividade: Atividade, ctx: Contexto): AlvoAtividade | null => {
  switch (atividade.tipo) {
  case "foto": {
    const post = ctx.posts.get(atividade.alvoId);
    if (!post) return null;
    return {
      tipo: "post",
      id: post.id,
      fotoUrl: post.fotoUrl,
      fotosUrls: post.fotos.map((foto) => foto.fotoUrl),
      legenda: post.legenda,
      marca: marcaDoPost(post, ctx),
    };
  }
  case "telemetria": {
    const t = ctx.telemetrias.get(atividade.alvoId);
    if (!t || !t.publica) return null;
    return {
      tipo: "telemetria",
      id: t.id,
      titulo: t.titulo,
      distanciaKm: t.distanciaKm,
      tempoMovimentoSegundos: t.tempoMovimentoSegundos,
      velocidadeMediaKmh: t.velocidadeMediaKmh,
      inicioNome: nomeDoPonto(t.pontoInicio),
      fimNome: nomeDoPonto(t.pontoFim),
      tracadoResumo: resumirTracado(t.tracado ?? ""),
      medalhas: (t.medalhas ?? []).map((m) => ({
        conquistaId: m.conquistaId,
        nome: m.nome,
        novidade: m.novidade,
      })),
    };
  }
  case "role_criado":
  case "role_realizado":
  case "entrada_role":
    return alvoRole(atividade, ctx);
  case "album_role": {
    const role = ctx.roles.get(atividade.alvoId);
    const albuns = role?.albuns ?? [];
    if (!role || albuns.length === 0) return null;
    const doAutor = albuns.filter((a) => a.criadoPor === atividade.autorId);
    const recente = (doAutor.length > 0 ? doAutor : albuns).slice(-1)[0];
    const alvo = alvoRole(atividade, ctx);
    return alvo ? {...alvo, albumUrl: recente?.url ?? null} : null;
  }
  case "inscricao_evento":
  case "album_evento": {
    const evento = ctx.eventos.get(atividade.alvoId);
    if (!evento) return null;
    if (atividade.tipo === "album_evento" && evento.albuns.length === 0) {
      return null;
    }
    const doAutor = evento.albuns.filter((a) => a.criadoPor === atividade.autorId);
    const albumRecente = (doAutor.length > 0 ? doAutor : evento.albuns).slice(-1)[0];
    // Evento restrito: quem vê o card no Início e ainda não entrou fica sem horário/local.
    const reservado = evento.participacao !== "aberto" && !ctx.inscritos.has(evento.id) &&
      !(evento.participacao !== "fechado" && ehMembroDoClube(evento, ctx.meuClubeId)) &&
      ctx.tokenUid !== evento.criadorId &&
      ctx.usuarios.get(ctx.tokenUid ?? "")?.admin !== true;
    const alvo: {
      tipo: "evento";
      id: string;
      titulo: string;
      fotoCapaUrl: string;
      dataHoraAbertura: string;
      localNome: string;
      encerrado: boolean;
      inscrito: boolean;
      albumUrl?: string | null;
      horarioOculto?: boolean;
    } = {
      tipo: "evento",
      id: evento.id,
      titulo: evento.titulo,
      fotoCapaUrl: evento.fotoCapaUrl,
      dataHoraAbertura: reservado ? diaDaSaida(evento.dataHoraAbertura) : evento.dataHoraAbertura,
      localNome: reservado ? "" : nomeDoPonto(evento.local),
      encerrado: eventoEncerrouParaAvaliacao(evento),
      inscrito: ctx.inscritos.has(evento.id),
      ...(reservado ? {horarioOculto: true} : {}),
    };
    if (atividade.tipo === "album_evento") {
      alvo.albumUrl = albumRecente?.url ?? null;
    }
    return alvo;
  }
  case "avaliacao_local":
  case "avaliacao_evento": {
    const local = atividade.tipo === "avaliacao_local";
    const doc = local ?
      ctx.avaliacoesLocal.get(atividade.refId) :
      ctx.avaliacoesEvento.get(atividade.refId);
    const alvoNome = local ?
      ctx.locais.get(atividade.alvoId)?.nome :
      ctx.eventos.get(atividade.alvoId)?.titulo;
    if (!doc || !alvoNome) return null;
    return {
      tipo: "avaliacao",
      alvoTipo: local ? "local" : "evento",
      alvoId: atividade.alvoId,
      alvoNome,
      nota: doc.nota,
      comentario: doc.comentario,
      fotosUrls: doc.fotosUrls,
      recomendaComboio: doc.recomendaComboio,
    };
  }
  case "entrada_motoclube": {
    const clube = ctx.motoclubes.get(atividade.alvoId);
    if (!clube || clube.status !== "ativo") return null;
    return {
      tipo: "motoclube",
      id: clube.id,
      slug: clube.slug,
      nome: clube.nome,
      sigla: clube.sigla,
      brasaoUrl: clube.brasaoUrl,
      cidade: clube.cidade,
      uf: clube.uf,
    };
  }
  case "selo": {
    const local = ctx.locais.get(atividade.alvoId);
    if (!local) return null;
    return {tipo: "local", id: local.id, nome: local.nome, categoria: local.categoria};
  }
  default:
    return null;
  }
};

const totalComentarios = (atividade: Atividade, ctx: Contexto): number | null => {
  if (
    ehCompacto(atividade.tipo) ||
    atividade.tipo === "album_evento" ||
    atividade.tipo === "album_role"
  ) return null;
  if (atividade.tipo === "foto") return ctx.posts.get(atividade.alvoId)?.totalComentarios ?? 0;
  return atividade.totalComentarios;
};

const montarItem = (
  atividade: Atividade,
  alvo: AlvoAtividade,
  autores: string[],
  ctx: Contexto,
): ItemAtividade => {
  const grupo = autores.length > 1;
  const exibidos = autores.slice(0, MAX_AUTORES_EXIBIDOS);
  const post = atividade.tipo === "foto" ? ctx.posts.get(atividade.alvoId) : undefined;
  const podeInteragir = !post || post.marcaTipo !== "motoclube" ||
    estaNoClube(ctx.meuClubeId, post.marcaId);
  return {
    id: atividade.id,
    tipo: atividade.tipo,
    createdAt: atividade.createdAt,
    autor: autorComBrasao(exibidos[0], ctx.usuarios.get(exibidos[0])),
    outrosAutores: exibidos.slice(1).map((uid) => autorComBrasao(uid, ctx.usuarios.get(uid))),
    totalAutores: autores.length,
    podeCurtir: !grupo && podeInteragir,
    curtidoPorMim: !grupo && ctx.curtidas.has(atividade.id),
    totalCurtidas: grupo ? 0 : atividade.totalCurtidas,
    totalComentarios: totalComentarios(atividade, ctx),
    alvo,
    podeInteragir,
  };
};

/** Some com a origem: remove sem segurar a resposta. */
export const removerSumidas = (ids: string[]): void => {
  for (const id of ids) {
    atividadeRepository.remover(id).catch((error) => {
      log.warn("Atividade", "Falha ao remover atividade sem origem", {id, ...erroDe(error)});
    });
  }
};

/**
 * Hidrata a página. `sumidas` são as atividades cuja origem não existe mais.
 * Com `agrupar`, compactos iguais sobre o mesmo alvo viram um item só.
 */
export const montarItens = async (
  atividades: Atividade[],
  tokenUid: string,
  agrupar: boolean,
): Promise<{itens: ItemAtividade[]; sumidas: string[]}> => {
  if (atividades.length === 0) return {itens: [], sumidas: []};
  const ctx = await carregarContexto(atividades, tokenUid);
  const alvos = new Map<string, AlvoAtividade>();
  const sumidas: string[] = [];
  for (const atividade of atividades) {
    // SPEC 078: rolê `soMembros` some para quem é de fora (sem apagar a atividade).
    const role = atividade.alvoTipo === "role" ? ctx.roles.get(atividade.alvoId) : undefined;
    if (role && !roleVisivelPara(role, ctx.meuClubeId)) continue;
    const alvo = alvoDe(atividade, ctx);
    if (alvo) alvos.set(atividade.id, alvo);
    else sumidas.push(atividade.id);
  }
  const validas = atividades.filter((a) => alvos.has(a.id));

  const grupos = agrupar ?
    agruparCompactos(validas) :
    validas.map((principal) => ({principal, autores: [principal.autorId]}));
  const itens = grupos.map(({principal, autores}) =>
    montarItem(principal, alvos.get(principal.id) as AlvoAtividade, autores, ctx));
  return {itens, sumidas};
};
