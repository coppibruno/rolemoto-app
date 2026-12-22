import {apelidoExibicao} from "./apelido";
import {copiarParaStoryPerfil} from "./copiar-foto-story";
import {fimDoEventoMs} from "./evento-encerrado";
import {adminStorage} from "./firebase-admin";
import {filtrarEventosFeed, filtrarLocaisFeed} from "./feed-filtros";
import {erroDe, log} from "./log";
import {notificarStory, notificarStoryCompartilhado} from "./notificacoes";
import {
  cardDaStory,
  comConteudoValido,
  ehTipoConteudo,
  validarAlvoConteudo,
} from "./story-conteudo";
import {storyJaEncaminhada} from "./post-foto";
import {ymdSaoPaulo} from "./quando";
import {validarFotoStory} from "./validar-foto-storage";
import {
  dispositivoRepository,
  eventoRepository,
  localRepository,
  postFotoRepository,
  storyLocalRepository,
  usuarioEventoRepository,
  usuarioLocalFavoritoRepository,
  usuarioRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import type {Local} from "../types/local";
import type {PostFoto} from "../types/post-foto";
import type {
  AlbumStory,
  AnelStory,
  ConteudoStory,
  ConteudoStoryRef,
  CorSelo,
  EventoAoVivoResumo,
  ListaStories,
  LocalizacaoStory,
  MencaoStory,
  PessoaStory,
  ResultadoEncaminhar,
  StoryLocal,
  StoryPublica,
  StoryVisto,
} from "../types/story-local";
import type {Usuario} from "../types/usuario";

const TETO_FOTOS = 5;
const TETO_LISTA = 50;
const TETO_ANEIS = 20;
const TETO_PESSOAS = 30;
const LOTE_AVISO_EVENTO = 20;
const JANELA_MS = 24 * 60 * 60 * 1000;
const LOTE_RECENTES = 200;

const ERRO_FOTO = "foto inválida";
const ERRO_LOCALIZACAO = "localização inválida";
const ERRO_TETO_PONTO = "Você já postou 5 fotos neste ponto hoje";
const ERRO_TETO_ENCONTRO = "Você já postou 5 fotos neste encontro hoje";
const ERRO_TETO_PERFIL = "Você já postou 5 fotos no seu perfil hoje";
const ERRO_JANELA = "Este encontro não está rolando agora";
const ERRO_STORY = "Story não encontrada";
const ERRO_AUTOR = "só o autor apaga";

export type GeoAneis = {
  lat: number;
  lng: number;
  raioKm?: 25 | 50 | 100;
};

type Falha = {ok: false; status: number; erro: string};
type AnelInterno = AnelStory & {recenteEm: string};

export const eventoEstaAoVivo = (evento: Evento, agora = new Date()): boolean => {
  if (evento.cancelada) {
    return false;
  }
  const ms = agora.getTime();
  const abertura = Date.parse(evento.dataHoraAbertura);
  const fim = fimDoEventoMs(evento);
  if (!Number.isFinite(abertura) || !Number.isFinite(fim)) {
    return false;
  }
  return abertura <= ms && ms < fim;
};

const expirada = (story: StoryLocal, agora = Date.now()): boolean =>
  Date.parse(story.expiresAt) <= agora;

const idVistoLocal = (uid: string, localId: string): string =>
  `${uid}_local_${localId}`;

const idVistoEvento = (uid: string, eventoId: string): string =>
  `${uid}_evento_${eventoId}`;

const idVistoPessoa = (uid: string, autorUid: string): string =>
  `${uid}_pessoa_${autorUid}`;

const cortar = (texto: string): string =>
  texto.length <= 60 ? texto : texto.slice(0, 60);

const paraPublica = (
  story: StoryLocal,
  usuario: Usuario | null,
): StoryPublica => ({
  id: story.id,
  album: story.album,
  localId: story.localId,
  eventoId: story.eventoId,
  fotoUrl: story.fotoUrl,
  createdAt: story.createdAt,
  expiresAt: story.expiresAt,
  marcaX: story.marcaX,
  marcaY: story.marcaY,
  marcaCor: story.marcaCor ?? "neutro",
  autor: {
    uid: story.usuarioId,
    apelido: apelidoExibicao(usuario),
    fotoUrl: usuario?.fotoUrl ?? "",
  },
  mencao: null,
  localizacao: localizacaoPublica(story),
  publicacao: null,
  conteudo: null,
});

const localizacaoPublica = (story: StoryLocal): LocalizacaoStory | null => {
  if (
    !story.localizacaoNome ||
    story.localizacaoLat == null ||
    story.localizacaoLng == null
  ) {
    return null;
  }
  const x = story.localizacaoX;
  const y = story.localizacaoY;
  const temPosicao = x != null && y != null;
  return {
    nome: story.localizacaoNome,
    lat: story.localizacaoLat,
    lng: story.localizacaoLng,
    x: temPosicao ? x : null,
    y: temPosicao ? y : null,
    cor: story.localizacaoCor ?? "neutro",
  };
};

const vazioLocalizacao = (valor: unknown): boolean =>
  valor === undefined || valor === null || valor === "";

const localizacaoDoBody = (
  body: unknown,
): {ok: true; localizacao: LocalizacaoStory | null} | {ok: false} => {
  if (!body || typeof body !== "object") {
    return {ok: true, localizacao: null};
  }
  const bruto = body as Record<string, unknown>;
  if (
    vazioLocalizacao(bruto.localizacaoNome) &&
    vazioLocalizacao(bruto.localizacaoLat) &&
    vazioLocalizacao(bruto.localizacaoLng)
  ) {
    return {ok: true, localizacao: null};
  }
  const nome = typeof bruto.localizacaoNome === "string" ?
    bruto.localizacaoNome.trim() :
    "";
  const lat = bruto.localizacaoLat;
  const lng = bruto.localizacaoLng;
  if (
    !nome ||
    nome.length > 80 ||
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {ok: false};
  }
  return {
    ok: true,
    localizacao: {
      nome,
      lat,
      lng,
      ...posicaoDoPar(bruto, "localizacaoX", "localizacaoY"),
      cor: corDoValor(bruto.localizacaoCor),
    },
  };
};

const corDoValor = (valor: unknown): CorSelo => {
  if (
    valor === "neutro" ||
    valor === "branco" ||
    valor === "laranja" ||
    valor === "ciano"
  ) {
    return valor;
  }
  return "neutro";
};

const corMarcaDoBody = (body: unknown): CorSelo => {
  if (!body || typeof body !== "object") {
    return "neutro";
  }
  return corDoValor((body as Record<string, unknown>).marcaCor);
};

const camposMarca = (
  posicao: {marcaX: number; marcaY: number} | null,
  cor: CorSelo | null,
) => ({
  marcaX: posicao?.marcaX ?? null,
  marcaY: posicao?.marcaY ?? null,
  marcaCor: cor,
});

const camposLocalizacao = (localizacao: LocalizacaoStory | null) => ({
  localizacaoNome: localizacao?.nome ?? null,
  localizacaoLat: localizacao?.lat ?? null,
  localizacaoLng: localizacao?.lng ?? null,
  localizacaoX: localizacao?.x ?? null,
  localizacaoY: localizacao?.y ?? null,
  localizacaoCor: localizacao?.cor ?? null,
});

const resumo = (evento: Evento | null): EventoAoVivoResumo | null =>
  evento ? {id: evento.id, titulo: evento.titulo} : null;

const fotoDoBody = (body: unknown): unknown => {
  if (!body || typeof body !== "object") {
    return undefined;
  }
  return (body as Record<string, unknown>).fotoUrl;
};

const limitarEixo = (valor: number, min: number, max: number): number =>
  Math.round(Math.min(max, Math.max(min, valor)) * 10) / 10;

const posicaoDoPar = (
  bruto: Record<string, unknown>,
  chaveX: string,
  chaveY: string,
): {x: number | null; y: number | null} => {
  const x = bruto[chaveX];
  const y = bruto[chaveY];
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return {x: null, y: null};
  }
  return {
    x: limitarEixo(x, 12, 88),
    y: limitarEixo(y, 20, 76),
  };
};

/** Mesmo intervalo do composer: a marca não entra no topo nem no botão de publicar. */
const posicaoDoBody = (
  body: unknown,
): {marcaX: number; marcaY: number} | null => {
  if (!body || typeof body !== "object") {
    return null;
  }
  const bruto = body as Record<string, unknown>;
  const x = bruto.marcaX;
  const y = bruto.marcaY;
  if (typeof x !== "number" || typeof y !== "number") {
    return null;
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return {
    marcaX: limitarEixo(x, 12, 88),
    marcaY: limitarEixo(y, 20, 76),
  };
};

const porCriacao = (stories: StoryLocal[]): StoryLocal[] =>
  [...stories].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );

export const apagarObjetoStory = async (storagePath: string): Promise<void> => {
  if (!storagePath) {
    return;
  }
  try {
    await adminStorage.bucket().file(storagePath).delete({ignoreNotFound: true});
  } catch (error) {
    log.warn("Story", "Falha ao apagar objeto", {storagePath, ...erroDe(error)});
  }
};

const eventoQueVeste = async (localId: string): Promise<Evento | null> => {
  const candidatos = await eventoRepository.listarPorLocalId(localId, 5);
  return candidatos.find((evento) => eventoEstaAoVivo(evento)) ?? null;
};

const hidratar = async (stories: StoryLocal[]): Promise<StoryPublica[]> => {
  const uids = [...new Set(stories.map((story) => story.usuarioId))];
  const usuarios = await usuarioRepository.buscarPorIds(uids);
  const porUid = new Map(usuarios.map((usuario) => [usuario.uid, usuario]));
  return stories.map((story) =>
    paraPublica(story, porUid.get(story.usuarioId) ?? null),
  );
};

/** O álbum ao vivo tem prioridade; a marca copiada do post só vale sem local e sem evento. */
const chaveMencao = (story: {
  localId: string | null;
  eventoId: string | null;
  marcaTipo: "local" | "evento" | null;
  marcaId: string | null;
}): string => {
  if (story.eventoId) {
    return `evento:${story.eventoId}`;
  }
  if (story.localId) {
    return `local:${story.localId}`;
  }
  return story.marcaTipo && story.marcaId ? `${story.marcaTipo}:${story.marcaId}` : "";
};

const nomesMencao = async (
  stories: StoryLocal[],
): Promise<Map<string, MencaoStory>> => {
  const chaves = stories.map(chaveMencao);
  const idsDe = (prefixo: string) => [...new Set(chaves.flatMap((chave) =>
    chave.startsWith(prefixo) ? [chave.slice(prefixo.length)] : [],
  ))];
  const locaisIds = idsDe("local:");
  const eventosIds = idsDe("evento:");
  const [locais, eventos] = await Promise.all([
    localRepository.buscarPorIds(locaisIds),
    eventoRepository.buscarPorIds(eventosIds),
  ]);
  const mapa = new Map<string, MencaoStory>();
  locais.forEach((local) => {
    mapa.set(`local:${local.id}`, {tipo: "local", id: local.id, nome: local.nome});
  });
  eventos.forEach((evento) => {
    mapa.set(`evento:${evento.id}`, {
      tipo: "evento",
      id: evento.id,
      nome: evento.titulo,
    });
  });
  return mapa;
};

const postsVivos = async (stories: StoryLocal[]): Promise<Map<string, string>> => {
  const ids = stories.flatMap((story) => story.postId ? [story.postId] : []);
  if (ids.length === 0) {
    return new Map();
  }
  const posts = await postFotoRepository.buscarPorIds(ids);
  return new Map(posts.map((post) => [post.id, post.usuarioId]));
};

const publicarLista = async (
  stories: StoryLocal[],
  cards: Map<string, ConteudoStory> = new Map(),
): Promise<StoryPublica[]> => {
  const [publicas, mapa, posts] = await Promise.all([
    hidratar(stories),
    nomesMencao(stories),
    postsVivos(stories),
  ]);
  return publicas.map((publica, i) => {
    const story = stories[i];
    const autorPost = story.postId ? posts.get(story.postId) : undefined;
    return {
      ...publica,
      mencao: mapa.get(chaveMencao(story)) ?? null,
      publicacao: story.postId && autorPost ?
        {id: story.postId, autorUid: autorPost} :
        null,
      conteudo: cardDaStory(story, cards),
    };
  });
};

export const publicarStoryPerfil = async (
  uid: string,
  body: unknown,
): Promise<{ok: true; story: StoryPublica} | Falha> => {
  const foto = validarFotoStory(fotoDoBody(body), `stories/perfil/${uid}`);
  if (!foto.ok) {
    return {ok: false, status: 400, erro: ERRO_FOTO};
  }
  const lugar = localizacaoDoBody(body);
  if (!lugar.ok) {
    return {ok: false, status: 400, erro: ERRO_LOCALIZACAO};
  }
  const desde = new Date(Date.now() - JANELA_MS);
  const recentes = (await storyLocalRepository.listarPorUsuario(uid, 50))
    .filter((story) =>
      story.album === "perfil" && Date.parse(story.createdAt) > desde.getTime(),
    );
  if (recentes.length >= TETO_FOTOS) {
    return {ok: false, status: 429, erro: ERRO_TETO_PERFIL};
  }
  const fotoUrl = (fotoDoBody(body) as string).trim();
  const criada = await storyLocalRepository.criar({
    usuarioId: uid,
    album: "perfil",
    localId: null,
    eventoId: null,
    fotoUrl,
    storagePath: foto.storagePath,
    ...camposMarca(null, null),
    ...camposLocalizacao(lugar.localizacao),
  });
  const usuario = await usuarioRepository.buscarPorId(uid);
  return {ok: true, story: paraPublica(criada, usuario)};
};

export const encaminhadoPor = async (uid: string, postId: string): Promise<boolean> => {
  const agora = new Date();
  const copias = await storyLocalRepository.listarCopiasAtivas(uid, postId, agora);
  return storyJaEncaminhada(copias, postId, agora);
};

/** Sem GPS e sem push `story_local`: a cópia vai para a bolinha de quem encaminha. */
export const encaminharPostParaStory = async (
  uid: string,
  post: PostFoto,
  indice = 0,
): Promise<{ok: true; storyId: string; criada: boolean} | Falha> => {
  const agora = new Date();
  const ativas = await storyLocalRepository.listarCopiasAtivas(uid, post.id, agora);
  if (storyJaEncaminhada(ativas, post.id, agora)) {
    return {ok: true, storyId: ativas[0].id, criada: false};
  }
  // Carrossel: o story leva uma imagem só (a que estava na tela; capa por padrão).
  const origem = post.fotos[indice]?.storagePath || post.storagePath;
  const copia = await copiarParaStoryPerfil(origem, uid);
  let resultado: ResultadoEncaminhar;
  try {
    resultado = await storyLocalRepository.encaminharPost({
      usuarioId: uid,
      album: "perfil",
      localId: null,
      eventoId: null,
      fotoUrl: copia.fotoUrl,
      storagePath: copia.storagePath,
      ...camposMarca(null, null),
      ...camposLocalizacao(null),
      postId: post.id,
      // SPEC 078: a marca de clube não vai para o story.
      marcaTipo: post.marcaTipo === "motoclube" ? null : post.marcaTipo,
      marcaId: post.marcaTipo === "motoclube" ? null : post.marcaId,
    }, TETO_FOTOS);
  } catch (error) {
    await apagarObjetoStory(copia.storagePath);
    throw error;
  }
  if (resultado.tipo === "criada") {
    return {ok: true, storyId: resultado.storyId, criada: true};
  }
  await apagarObjetoStory(copia.storagePath);
  if (resultado.tipo === "teto") {
    return {ok: false, status: 429, erro: ERRO_TETO_PERFIL};
  }
  return {ok: true, storyId: resultado.storyId, criada: false};
};

const ERRO_TETO_CARD = "Você já postou 5 stories no seu perfil hoje";
const ERRO_ITEM = "Conteúdo não encontrado";
const ERRO_SEM_ACESSO = "Você não tem acesso a este conteúdo";

const avisarAutorDoConteudo = async (
  uid: string,
  autorUid: string,
  rotulo: string,
): Promise<void> => {
  if (autorUid === uid) {
    return;
  }
  try {
    const usuario = await usuarioRepository.buscarPorId(uid);
    await notificarStoryCompartilhado(autorUid, uid, apelidoExibicao(usuario), rotulo);
  } catch (error) {
    log.warn("Story", "Falha no aviso de story compartilhado", {uid, ...erroDe(error)});
  }
};

/** SPEC 081 — card ao vivo de rolê, evento ou telemetria no story de perfil. */
export const compartilharConteudoNoStory = async (
  uid: string,
  body: unknown,
): Promise<{ok: true; storyId: string; criada: boolean} | Falha> => {
  const bruto = body && typeof body === "object" ?
    body as Record<string, unknown> :
    {};
  const id = typeof bruto.id === "string" ? bruto.id.trim() : "";
  if (!ehTipoConteudo(bruto.tipo) || !id) {
    return {ok: false, status: 400, erro: ERRO_ITEM};
  }
  const ref: ConteudoStoryRef = {tipo: bruto.tipo, id};
  const alvo = await validarAlvoConteudo(uid, ref);
  if (!alvo.ok) {
    return {
      ok: false,
      status: alvo.status,
      erro: alvo.status === 404 ? ERRO_ITEM : ERRO_SEM_ACESSO,
    };
  }
  const resultado = await storyLocalRepository.compartilharConteudo({
    usuarioId: uid,
    album: "perfil",
    localId: null,
    eventoId: null,
    fotoUrl: "",
    storagePath: "",
    ...camposMarca(null, null),
    ...camposLocalizacao(null),
    conteudo: ref,
  }, TETO_FOTOS);
  if (resultado.tipo === "teto") {
    return {ok: false, status: 429, erro: ERRO_TETO_CARD};
  }
  if (resultado.tipo === "criada") {
    await avisarAutorDoConteudo(uid, alvo.alvo.autorUid, alvo.alvo.rotulo);
  }
  return {ok: true, storyId: resultado.storyId, criada: resultado.tipo === "criada"};
};

/** Aviso ao autor da foto quando a cópia vai para o story de outra pessoa. */
export const avisarFotoNoStory = (
  uid: string,
  autorUid: string,
): Promise<void> => avisarAutorDoConteudo(uid, autorUid, "foto");

const ativasBrutas = async (uid: string): Promise<StoryLocal[]> => {
  const agora = new Date();
  const [porUsuario, recentes] = await Promise.all([
    storyLocalRepository.listarPorUsuario(uid, 50),
    storyLocalRepository.listarRecentesNaoExpiradas(agora, LOTE_RECENTES),
  ]);
  const mapa = new Map<string, StoryLocal>();
  for (const story of [...porUsuario, ...recentes]) {
    if (story.usuarioId !== uid || expirada(story, agora.getTime())) {
      continue;
    }
    mapa.set(story.id, story);
  }
  return porCriacao([...mapa.values()]);
};

/** SPEC 081: story de card some quando o rolê/evento/traçado não existe mais. */
const ativasDoUsuario = async (
  uid: string,
  leitor: string | null = uid,
): Promise<StoryLocal[]> =>
  (await comConteudoValido(await ativasBrutas(uid), leitor)).stories;

export const contarStoriesUsuario = async (
  uid: string,
  leitor: string | null = uid,
): Promise<number> => (await ativasDoUsuario(uid, leitor)).length;

export const listarStoriesUsuario = async (
  uid: string,
  leitor: string | null = uid,
): Promise<{stories: StoryPublica[]; storiesAtivas: number}> => {
  const {stories: proprias, cards} = await comConteudoValido(
    await ativasBrutas(uid),
    leitor,
  );
  return {
    stories: await publicarLista(proprias, cards),
    storiesAtivas: proprias.length,
  };
};

export const apagarStoryPerfil = async (
  uid: string,
  storyId: string,
): Promise<{ok: true} | Falha> =>
  apagarSe(uid, storyId, (story) =>
    story.album === "perfil" && story.usuarioId === uid,
  );

export const marcarVistoPerfil = async (
  uid: string,
  autorUid: string,
  storyId: string,
): Promise<{ok: true} | Falha> => {
  const story = await storyLocalRepository.buscarPorId(storyId);
  if (!story || story.usuarioId !== autorUid || expirada(story)) {
    return {ok: false, status: 404, erro: ERRO_STORY};
  }
  await storyLocalRepository.registrarVisto({
    id: idVistoPessoa(uid, autorUid),
    usuarioId: uid,
    album: "pessoa",
    localId: null,
    eventoId: null,
    vistoAte: story.createdAt,
  });
  return {ok: true};
};

/** Foto no ponto só avisa se um encontro está ao vivo ali. Sem encontro, sem push. */
const dispararPushLocal = async (
  local: Local,
  autorUid: string,
  apelido: string,
): Promise<void> => {
  const vestindo = await eventoQueVeste(local.id);
  if (!vestindo) {
    return;
  }
  await dispararPushEvento(vestindo, autorUid, apelido, local);
};

const urlStoryEvento = (evento: Evento): string =>
  evento.localId ?
    `/locais/${evento.localId}?stories=1` :
    `/eventos/${evento.id}?stories=1`;

const dispararPushEvento = async (
  evento: Evento,
  autorUid: string,
  apelido: string,
  localConhecido?: Local,
): Promise<void> => {
  const reservou = await eventoRepository.reservarPushDoDia(
    evento.id,
    ymdSaoPaulo(new Date()),
  );
  if (!reservou) {
    return;
  }
  const uids = (await dispositivoRepository.listarUids())
    .filter((id) => id !== autorUid);
  const titulo = cortar(evento.titulo);
  const local = localConhecido ?? (
    evento.localId ? await localRepository.buscarPorId(evento.localId) : null
  );
  const body = local ?
    `${apelido} postou uma foto no ${cortar(local.nome)}` :
    `${apelido} postou uma foto`;
  await notificarStory(
    uids,
    `O ${titulo} está rolando`,
    body,
    urlStoryEvento(evento),
    {localId: evento.localId ?? "", eventoId: evento.id},
    LOTE_AVISO_EVENTO,
  );
};

const comPush = async (
  story: StoryLocal,
  uid: string,
  enviar: (apelido: string) => Promise<void>,
): Promise<StoryPublica> => {
  const usuario = await usuarioRepository.buscarPorId(uid);
  try {
    await enviar(apelidoExibicao(usuario));
  } catch (error) {
    log.warn("Story", "Push não enviado", {storyId: story.id, ...erroDe(error)});
  }
  return paraPublica(story, usuario);
};

const gravarLocal = async (
  uid: string,
  local: Local,
  eventoId: string | null,
  fotoUrl: string,
  storagePath: string,
  posicao: {marcaX: number; marcaY: number} | null,
  cor: CorSelo,
  localizacao: LocalizacaoStory | null,
): Promise<StoryPublica> => {
  const criada = await storyLocalRepository.criar({
    usuarioId: uid,
    album: "local",
    localId: local.id,
    eventoId,
    fotoUrl,
    storagePath,
    ...camposMarca(posicao, cor),
    ...camposLocalizacao(localizacao),
  });
  return comPush(criada, uid, (apelido) => dispararPushLocal(local, uid, apelido));
};

export const publicarStoryLocal = async (
  uid: string,
  local: Local,
  body: unknown,
): Promise<{ok: true; story: StoryPublica} | Falha> => {
  const lugar = localizacaoDoBody(body);
  if (!lugar.ok) {
    return {ok: false, status: 400, erro: ERRO_LOCALIZACAO};
  }
  const foto = validarFotoStory(
    fotoDoBody(body),
    `stories/locais/${local.id}/${uid}`,
  );
  if (!foto.ok) {
    return {ok: false, status: 400, erro: ERRO_FOTO};
  }
  const desde = new Date(Date.now() - JANELA_MS);
  const recentes = await storyLocalRepository.contarRecentesLocal(
    uid,
    local.id,
    desde,
  );
  if (recentes >= TETO_FOTOS) {
    return {ok: false, status: 429, erro: ERRO_TETO_PONTO};
  }
  const vestindo = await eventoQueVeste(local.id);
  const fotoUrl = (fotoDoBody(body) as string).trim();
  const story = await gravarLocal(
    uid,
    local,
    vestindo?.id ?? null,
    fotoUrl,
    foto.storagePath,
    posicaoDoBody(body),
    corMarcaDoBody(body),
    lugar.localizacao,
  );
  return {ok: true, story};
};

export const publicarStoryEvento = async (
  uid: string,
  evento: Evento,
  body: unknown,
): Promise<{ok: true; story: StoryPublica} | Falha> => {
  const lugar = localizacaoDoBody(body);
  if (!lugar.ok) {
    return {ok: false, status: 400, erro: ERRO_LOCALIZACAO};
  }
  if (!eventoEstaAoVivo(evento)) {
    return {ok: false, status: 400, erro: ERRO_JANELA};
  }
  if (evento.localId) {
    const local = await localRepository.buscarPorId(evento.localId);
    if (!local) {
      return {ok: false, status: 400, erro: "local não encontrado"};
    }
    const foto = validarFotoStory(
      fotoDoBody(body),
      `stories/locais/${local.id}/${uid}`,
    );
    if (!foto.ok) {
      return {ok: false, status: 400, erro: ERRO_FOTO};
    }
    const desde = new Date(Date.now() - JANELA_MS);
    const recentes = await storyLocalRepository.contarRecentesLocal(
      uid,
      local.id,
      desde,
    );
    if (recentes >= TETO_FOTOS) {
      return {ok: false, status: 429, erro: ERRO_TETO_PONTO};
    }
    const fotoUrl = (fotoDoBody(body) as string).trim();
    const story = await gravarLocal(
      uid,
      local,
      evento.id,
      fotoUrl,
      foto.storagePath,
      posicaoDoBody(body),
      corMarcaDoBody(body),
      lugar.localizacao,
    );
    return {ok: true, story};
  }

  const foto = validarFotoStory(
    fotoDoBody(body),
    `stories/eventos/${evento.id}/${uid}`,
  );
  if (!foto.ok) {
    return {ok: false, status: 400, erro: ERRO_FOTO};
  }
  const desde = new Date(Date.now() - JANELA_MS);
  const recentes = await storyLocalRepository.contarRecentesEvento(
    uid,
    evento.id,
    desde,
  );
  if (recentes >= TETO_FOTOS) {
    return {ok: false, status: 429, erro: ERRO_TETO_ENCONTRO};
  }
  const fotoUrl = (fotoDoBody(body) as string).trim();
  const posicao = posicaoDoBody(body);
  const criada = await storyLocalRepository.criar({
    usuarioId: uid,
    album: "evento",
    localId: null,
    eventoId: evento.id,
    fotoUrl,
    storagePath: foto.storagePath,
    ...camposMarca(posicao, corMarcaDoBody(body)),
    ...camposLocalizacao(lugar.localizacao),
  });
  const story = await comPush(
    criada,
    uid,
    (apelido) => dispararPushEvento(evento, uid, apelido),
  );
  return {ok: true, story};
};

export const listarStoriesLocal = async (
  localId: string,
): Promise<ListaStories> => {
  const stories = await storyLocalRepository.listarAtivasLocal(
    localId,
    new Date(),
    TETO_LISTA,
  );
  const vestindo = await eventoQueVeste(localId);
  return {
    album: "local",
    localId,
    eventoId: vestindo?.id ?? null,
    eventoAoVivo: resumo(vestindo),
    stories: await publicarLista(stories),
  };
};

export const listarStoriesEvento = async (
  evento: Evento,
): Promise<ListaStories> => {
  if (evento.localId) {
    return listarStoriesLocal(evento.localId);
  }
  const stories = await storyLocalRepository.listarAtivasEvento(
    evento.id,
    new Date(),
    TETO_LISTA,
  );
  return {
    album: "evento",
    localId: null,
    eventoId: evento.id,
    eventoAoVivo: eventoEstaAoVivo(evento) ? resumo(evento) : null,
    stories: await publicarLista(stories),
  };
};

export const apagarStoryLocal = async (
  uid: string,
  localId: string,
  storyId: string,
): Promise<{ok: true} | Falha> =>
  apagarSe(uid, storyId, (story) =>
    story.album === "local" && story.localId === localId,
  );

export const apagarStoryEvento = async (
  uid: string,
  evento: Evento,
  storyId: string,
): Promise<{ok: true} | Falha> =>
  apagarSe(uid, storyId, (story) => {
    if (evento.localId) {
      return story.album === "local" && story.localId === evento.localId;
    }
    return story.album === "evento" && story.eventoId === evento.id;
  });

const apagarSe = async (
  uid: string,
  storyId: string,
  pertence: (story: StoryLocal) => boolean,
): Promise<{ok: true} | Falha> => {
  const story = await storyLocalRepository.buscarPorId(storyId);
  if (!story || !pertence(story) || expirada(story)) {
    return {ok: false, status: 404, erro: ERRO_STORY};
  }
  if (story.usuarioId !== uid) {
    return {ok: false, status: 403, erro: ERRO_AUTOR};
  }
  await apagarObjetoStory(story.storagePath);
  await storyLocalRepository.remover(story.id);
  return {ok: true};
};

export const marcarVistoLocal = async (
  uid: string,
  localId: string,
  storyId: string,
): Promise<{ok: true} | Falha> =>
  marcarVisto(uid, storyId, "local", localId);

export const marcarVistoEvento = async (
  uid: string,
  evento: Evento,
  storyId: string,
): Promise<{ok: true} | Falha> => {
  if (evento.localId) {
    return marcarVisto(uid, storyId, "local", evento.localId);
  }
  return marcarVisto(uid, storyId, "evento", evento.id);
};

const marcarVisto = async (
  uid: string,
  storyId: string,
  album: AlbumStory,
  alvoId: string,
): Promise<{ok: true} | Falha> => {
  const story = await storyLocalRepository.buscarPorId(storyId);
  if (!story || expirada(story)) {
    return {ok: false, status: 404, erro: ERRO_STORY};
  }
  const doAlbum = album === "local" ?
    story.album === "local" && story.localId === alvoId :
    story.album === "evento" && story.eventoId === alvoId;
  if (!doAlbum) {
    return {ok: false, status: 404, erro: ERRO_STORY};
  }
  await storyLocalRepository.registrarVisto({
    id: album === "local" ?
      idVistoLocal(uid, alvoId) :
      idVistoEvento(uid, alvoId),
    usuarioId: uid,
    album,
    localId: album === "local" ? alvoId : null,
    eventoId: album === "evento" ? alvoId : null,
    vistoAte: story.createdAt,
  });
  return {ok: true};
};

export const detalheStoriesLocal = async (localId: string): Promise<{
  storiesAtivas: number;
  eventoAoVivo: EventoAoVivoResumo | null;
}> => {
  const [storiesAtivas, vestindo] = await Promise.all([
    storyLocalRepository.contarAtivasLocal(localId, new Date()),
    eventoQueVeste(localId),
  ]);
  return {storiesAtivas, eventoAoVivo: resumo(vestindo)};
};

export const detalheStoriesEvento = async (evento: Evento): Promise<{
  storiesAtivas: number;
  podePostarStory: boolean;
}> => {
  const storiesAtivas = evento.localId ?
    await storyLocalRepository.contarAtivasLocal(evento.localId, new Date()) :
    await storyLocalRepository.contarAtivasEvento(evento.id, new Date());
  return {storiesAtivas, podePostarStory: eventoEstaAoVivo(evento)};
};

export const aoVivoPorEvento = async (
  eventos: Array<{id: string; localId: string | null}>,
): Promise<Map<string, boolean>> => {
  const chaves = new Map<string, {album: AlbumStory; id: string}>();
  for (const evento of eventos) {
    if (evento.localId) {
      chaves.set(`local:${evento.localId}`, {
        album: "local",
        id: evento.localId,
      });
    } else {
      chaves.set(`evento:${evento.id}`, {album: "evento", id: evento.id});
    }
  }
  const entradas = [...chaves.entries()];
  const contagens = new Map<string, number>();
  const agora = new Date();
  for (let i = 0; i < entradas.length; i += 8) {
    const lote = entradas.slice(i, i + 8);
    const pares = await Promise.all(lote.map(async ([chave, alvo]) => {
      const total = alvo.album === "local" ?
        await storyLocalRepository.contarAtivasLocal(alvo.id, agora) :
        await storyLocalRepository.contarAtivasEvento(alvo.id, agora);
      return [chave, total] as const;
    }));
    for (const [chave, total] of pares) {
      contagens.set(chave, total);
    }
  }
  const mapa = new Map<string, boolean>();
  for (const evento of eventos) {
    const chave = evento.localId ?
      `local:${evento.localId}` :
      `evento:${evento.id}`;
    mapa.set(evento.id, (contagens.get(chave) ?? 0) > 0);
  }
  return mapa;
};

const temNaoVisto = (
  stories: StoryLocal[],
  uid: string,
  vistoAte: string | null,
): boolean => {
  const limite = vistoAte ? Date.parse(vistoAte) : Number.NEGATIVE_INFINITY;
  return stories.some((story) =>
    story.usuarioId !== uid && Date.parse(story.createdAt) > limite,
  );
};

const anelDoLocal = async (
  local: Local,
  uid: string,
  vistos: Map<string, StoryVisto>,
): Promise<AnelInterno | null> => {
  const agora = new Date();
  const stories = await storyLocalRepository.listarAtivasLocal(
    local.id,
    agora,
    TETO_LISTA,
  );
  if (stories.length === 0) {
    return null;
  }
  const contagem = stories.length < TETO_LISTA ?
    stories.length :
    await storyLocalRepository.contarAtivasLocal(local.id, agora);
  const vestindo = await eventoQueVeste(local.id);
  const ultima = stories[stories.length - 1];
  const visto = vistos.get(idVistoLocal(uid, local.id));
  return {
    album: "local",
    localId: local.id,
    eventoId: vestindo?.id ?? null,
    nome: local.nome,
    fotoUrl: ultima.fotoUrl,
    contagem,
    naoVisto: temNaoVisto(stories, uid, visto?.vistoAte ?? null),
    eventoAoVivo: resumo(vestindo),
    recenteEm: ultima.createdAt,
  };
};

const ordenarAneis = (aneis: AnelInterno[]): AnelStory[] =>
  [...aneis]
    .sort((a, b) => {
      if (a.naoVisto !== b.naoVisto) {
        return a.naoVisto ? -1 : 1;
      }
      const vivoA = a.eventoAoVivo ? 1 : 0;
      const vivoB = b.eventoAoVivo ? 1 : 0;
      if (vivoA !== vivoB) {
        return vivoB - vivoA;
      }
      return b.recenteEm.localeCompare(a.recenteEm);
    })
    .map((anel) => ({
      album: anel.album,
      localId: anel.localId,
      eventoId: anel.eventoId,
      nome: anel.nome,
      fotoUrl: anel.fotoUrl,
      contagem: anel.contagem,
      naoVisto: anel.naoVisto,
      eventoAoVivo: anel.eventoAoVivo,
    }));

const emLotes = async <T, R>(
  itens: T[],
  tamanho: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> => {
  const saida: R[] = [];
  for (let i = 0; i < itens.length; i += tamanho) {
    const parcial = await Promise.all(itens.slice(i, i + tamanho).map(fn));
    saida.push(...parcial);
  }
  return saida;
};

const candidatosLocais = async (
  uid: string,
  geo: GeoAneis | null,
): Promise<Local[]> => {
  if (!geo) {
    const ids = await usuarioLocalFavoritoRepository.listarLocalIdsPorUsuario(uid);
    return localRepository.buscarPorIds(ids);
  }
  if (geo.raioKm === undefined) {
    const recentes = await storyLocalRepository.listarRecentesNaoExpiradas(
      new Date(),
      LOTE_RECENTES,
    );
    const ids: string[] = [];
    const ja = new Set<string>();
    for (const story of recentes) {
      if (story.album !== "local" || !story.localId || ja.has(story.localId)) {
        continue;
      }
      ja.add(story.localId);
      ids.push(story.localId);
      if (ids.length >= TETO_ANEIS) {
        break;
      }
    }
    const locais = await localRepository.buscarPorIds(ids);
    const porId = new Map(locais.map((local) => [local.id, local]));
    return ids.flatMap((id) => {
      const local = porId.get(id);
      return local ? [local] : [];
    });
  }
  const todos = await localRepository.listar();
  return filtrarLocaisFeed(todos, {
    lat: geo.lat,
    lng: geo.lng,
    raioKm: geo.raioKm,
  });
};

const aneisLocais = async (
  uid: string,
  geo: GeoAneis | null,
): Promise<AnelStory[]> => {
  const locais = await candidatosLocais(uid, geo);
  if (locais.length === 0) {
    return [];
  }
  const vistos = await storyLocalRepository.buscarVistos(
    locais.map((local) => idVistoLocal(uid, local.id)),
  );
  const porId = new Map(vistos.map((visto) => [visto.id, visto]));
  const aneis = await emLotes(locais, 6, (local) =>
    anelDoLocal(local, uid, porId),
  );
  return cortarAneis(
    ordenarAneis(aneis.filter((anel): anel is AnelInterno => anel !== null)),
    geo,
  );
};

const cortarAneis = (aneis: AnelStory[], geo: GeoAneis | null): AnelStory[] =>
  geo?.raioKm !== undefined ? aneis : aneis.slice(0, TETO_ANEIS);

const candidatosEventos = async (
  uid: string,
  geo: GeoAneis | null,
): Promise<Evento[]> => {
  if (!geo) {
    const inscricoes = await usuarioEventoRepository.listarPorUsuario(uid);
    const eventos = await eventoRepository.buscarPorIds(
      inscricoes.map((item) => item.eventoId),
    );
    return eventos.filter((evento) => eventoEstaAoVivo(evento));
  }
  const aoVivo = (await eventoRepository.listarFuturos())
    .filter((evento) => eventoEstaAoVivo(evento));
  if (geo.raioKm === undefined) {
    return [...aoVivo]
      .sort((a, b) => b.dataHoraAbertura.localeCompare(a.dataHoraAbertura))
      .slice(0, TETO_ANEIS);
  }
  return filtrarEventosFeed(aoVivo, {
    lat: geo.lat,
    lng: geo.lng,
    raioKm: geo.raioKm,
  });
};

const anelDoEvento = async (
  evento: Evento,
  uid: string,
  vistos: Map<string, StoryVisto>,
): Promise<AnelInterno | null> => {
  if (evento.localId) {
    const local = await localRepository.buscarPorId(evento.localId);
    if (!local) {
      return null;
    }
    const base = await anelDoLocal(local, uid, vistos);
    if (!base) {
      return null;
    }
    return {
      ...base,
      eventoId: evento.id,
      nome: evento.titulo,
      eventoAoVivo: {id: evento.id, titulo: evento.titulo},
    };
  }
  const agora = new Date();
  const stories = await storyLocalRepository.listarAtivasEvento(
    evento.id,
    agora,
    TETO_LISTA,
  );
  if (stories.length === 0) {
    return null;
  }
  const contagem = stories.length < TETO_LISTA ?
    stories.length :
    await storyLocalRepository.contarAtivasEvento(evento.id, agora);
  const ultima = stories[stories.length - 1];
  const visto = vistos.get(idVistoEvento(uid, evento.id));
  return {
    album: "evento",
    localId: null,
    eventoId: evento.id,
    nome: evento.titulo,
    fotoUrl: ultima.fotoUrl,
    contagem,
    naoVisto: temNaoVisto(stories, uid, visto?.vistoAte ?? null),
    eventoAoVivo: {id: evento.id, titulo: evento.titulo},
    recenteEm: ultima.createdAt,
  };
};

const aneisEventos = async (
  uid: string,
  geo: GeoAneis | null,
): Promise<AnelStory[]> => {
  const eventos = await candidatosEventos(uid, geo);
  if (eventos.length === 0) {
    return [];
  }
  const vistos = await storyLocalRepository.buscarVistos(eventos.map((evento) =>
    evento.localId ?
      idVistoLocal(uid, evento.localId) :
      idVistoEvento(uid, evento.id),
  ));
  const porId = new Map(vistos.map((visto) => [visto.id, visto]));
  const aneis = await emLotes(eventos, 6, (evento) =>
    anelDoEvento(evento, uid, porId),
  );
  return cortarAneis(
    ordenarAneis(aneis.filter((anel): anel is AnelInterno => anel !== null)),
    geo,
  );
};

export const listarAneisAoVivo = async (
  uid: string,
  aba: "locais" | "eventos",
  geo: GeoAneis | null,
): Promise<AnelStory[]> =>
  aba === "locais" ? aneisLocais(uid, geo) : aneisEventos(uid, geo);

const recenteDaPessoa = (stories: StoryLocal[]): string =>
  stories.reduce((maior, story) =>
    story.createdAt > maior ? story.createdAt : maior, "");

export const listarPessoasStory = async (uid: string): Promise<PessoaStory[]> => {
  const agora = new Date();
  const recentes = await storyLocalRepository.listarRecentesNaoExpiradas(
    agora,
    LOTE_RECENTES,
  );
  const porAutor = new Map<string, StoryLocal[]>();
  const vivas = (await comConteudoValido(
    recentes.filter((story) => !expirada(story, agora.getTime())),
    uid,
  )).stories;
  for (const story of vivas) {
    const lista = porAutor.get(story.usuarioId) ?? [];
    lista.push(story);
    porAutor.set(story.usuarioId, lista);
  }
  if (!porAutor.has(uid)) {
    const proprias = await ativasDoUsuario(uid);
    if (proprias.length > 0) {
      porAutor.set(uid, proprias);
    }
  }
  const autores = [...porAutor.keys()];
  const [usuarios, vistos] = await Promise.all([
    usuarioRepository.buscarPorIds(autores),
    storyLocalRepository.buscarVistos(
      autores
        .filter((autor) => autor !== uid)
        .map((autor) => idVistoPessoa(uid, autor)),
    ),
  ]);
  const porUsuario = new Map(usuarios.map((usuario) => [usuario.uid, usuario]));
  const porVisto = new Map(vistos.map((visto) => [visto.id, visto]));
  const montadas = autores.map((autor) => {
    const stories = porAutor.get(autor) ?? [];
    const usuario = porUsuario.get(autor) ?? null;
    const propria = autor === uid;
    const visto = porVisto.get(idVistoPessoa(uid, autor));
    return {
      uid: autor,
      apelido: apelidoExibicao(usuario),
      fotoUrl: usuario?.fotoUrl ?? "",
      contagem: stories.length,
      naoVisto: propria ?
        false :
        temNaoVisto(stories, uid, visto?.vistoAte ?? null),
      propria,
      recenteEm: recenteDaPessoa(stories),
    };
  });
  montadas.sort((a, b) => {
    if (a.propria !== b.propria) {
      return a.propria ? -1 : 1;
    }
    if (a.naoVisto !== b.naoVisto) {
      return a.naoVisto ? -1 : 1;
    }
    return b.recenteEm.localeCompare(a.recenteEm) || a.uid.localeCompare(b.uid);
  });
  const outras = montadas
    .filter((pessoa) => !pessoa.propria)
    .slice(0, TETO_PESSOAS - 1)
    .map((pessoa) => ({
      uid: pessoa.uid,
      apelido: pessoa.apelido,
      fotoUrl: pessoa.fotoUrl,
      contagem: pessoa.contagem,
      naoVisto: pessoa.naoVisto,
      propria: pessoa.propria,
    }));
  const eu = montadas.find((pessoa) => pessoa.propria);
  if (eu) {
    return [{
      uid: eu.uid,
      apelido: eu.apelido,
      fotoUrl: eu.fotoUrl,
      contagem: eu.contagem,
      naoVisto: eu.naoVisto,
      propria: eu.propria,
    }, ...outras];
  }
  const usuario = await usuarioRepository.buscarPorId(uid);
  return [
    {
      uid,
      apelido: apelidoExibicao(usuario),
      fotoUrl: usuario?.fotoUrl ?? "",
      contagem: 0,
      naoVisto: false,
      propria: true,
    },
    ...outras,
  ];
};

export const expirarStoriesLote = async (): Promise<number> => {
  const stories = await storyLocalRepository.listarExpiradas(new Date(), 200);
  let apagados = 0;
  for (const story of stories) {
    await apagarObjetoStory(story.storagePath);
    await storyLocalRepository.remover(story.id);
    apagados += 1;
  }
  return apagados;
};

export const apagarStoriesDoUsuario = async (uid: string): Promise<void> => {
  const agora = Date.now();
  const stories = await storyLocalRepository.listarPorUsuario(uid, 200);
  for (const story of stories) {
    if (Date.parse(story.expiresAt) <= agora) {
      continue;
    }
    await apagarObjetoStory(story.storagePath);
    await storyLocalRepository.remover(story.id);
  }
};

export {validarFotoStory};
