import {firestore} from "./firebase-admin";
import {apelidoExibicao} from "./apelido";
import {
  COLECAO_DESBRAVADO,
  bandeirasPublicas,
  lerDesbravadoDoc,
  type BandeirasPublicas,
} from "./desbravado-servico";
import {carregarMalhaMundo, regioesNoExterior, type RegiaoExterior} from "./bandeiras";
import {carregarMalha} from "./desbravado";
import {bloqueioRepository, usuarioRepository} from "../repositories";
import type {Usuario} from "../types/usuario";

/**
 * Rankings públicos sem velocidade: km rodados, países e cidades.
 * Saem de `usuariosdesbravado` (contadores gravados a cada recálculo).
 */
export type TipoRankingPublico = "km" | "paises" | "cidades";

export const TIPOS_RANKING_PUBLICO: readonly TipoRankingPublico[] = ["km", "paises", "cidades"];

export const TOPO_RANKING_PUBLICO = 50;
/** Lê a mais para sobrar depois de tirar bloqueados e quem desligou o ranking. */
const FOLGA_LEITURA = 3;

export type ItemRankingPublico = {
  posicao: number;
  uid: string;
  apelido: string;
  fotoUrl: string;
  valor: number;
  eu: boolean;
  /** Países (aba países) ou estados (aba cidades) para mostrar como bandeirinhas. */
  bandeiras: BandeiraRanking[];
};

export type BandeiraRanking = {codigo: string; nome: string; primeiraVezEm: string};

export type RankingPublico = {
  tipo: TipoRankingPublico;
  itens: ItemRankingPublico[];
  /** Sua posição quando fora do topo; `null` sem valor ou com o ranking desligado. */
  eu: {posicao: number; valor: number} | null;
};

const CAMPOS: Record<TipoRankingPublico, {valor: string; em: string | null}> = {
  km: {valor: "kmTotal", em: null},
  paises: {valor: "totalPaises", em: "totalPaisesEm"},
  cidades: {valor: "totalMunicipios", em: "totalMunicipiosEm"},
};

/** Quem desligou "Aparecer nos rankings" não entra (ausente = ligado). */
export const apareceNoRanking = (u: Pick<Usuario, "aparecerNosRankings"> | undefined): boolean =>
  u !== undefined && u.aparecerNosRankings !== false;

/** Bandeirinhas da linha: países na aba países, estados na aba cidades; km não mostra. */
export const bandeirasDaLinha = (
  tipo: TipoRankingPublico,
  dados: Record<string, unknown>,
): BandeiraRanking[] => {
  if (tipo === "km") return [];
  const doc = lerDesbravadoDoc(dados);
  const lista = tipo === "paises" ? doc.paises : doc.estados;
  if (lista.length === 0) return [];
  const {nomes} = carregarMalhaMundo();
  return lista.map((b) => ({
    codigo: b.codigo,
    nome: nomes[b.codigo] ?? b.codigo,
    primeiraVezEm: b.primeiraVezEm,
  }));
};

const lerValor = (tipo: TipoRankingPublico, dados: Record<string, unknown>): number => {
  const n = Number(dados[CAMPOS[tipo].valor] ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const consulta = (tipo: TipoRankingPublico) => {
  const {valor, em} = CAMPOS[tipo];
  let q = firestore.collection(COLECAO_DESBRAVADO).where(valor, ">", 0).orderBy(valor, "desc");
  if (em) q = q.orderBy(em, "asc");
  return q;
};

/** Posição de quem ficou fora do topo: quantos têm mais (ou igual, mas chegaram antes). */
const posicaoDe = async (
  tipo: TipoRankingPublico,
  uid: string,
  valor: number,
): Promise<number> => {
  const {valor: campo, em} = CAMPOS[tipo];
  const colecao = firestore.collection(COLECAO_DESBRAVADO);
  const maiores = await colecao.where(campo, ">", valor).count().get();
  let antes = maiores.data().count;
  if (em) {
    const doc = await colecao.doc(uid).get();
    const quando = doc.get(em);
    if (quando) {
      const empatados = await colecao
        .where(campo, "==", valor)
        .where(em, "<", quando)
        .count()
        .get();
      antes += empatados.data().count;
    }
  }
  return antes + 1;
};

export const montarRankingPublico = async (
  tokenUid: string,
  tipo: TipoRankingPublico,
): Promise<RankingPublico> => {
  const [snap, bloqueados, eu, meuDoc] = await Promise.all([
    consulta(tipo).limit(TOPO_RANKING_PUBLICO * FOLGA_LEITURA).get(),
    bloqueioRepository.setDoPar(tokenUid),
    usuarioRepository.buscarPorIds([tokenUid]),
    firestore.collection(COLECAO_DESBRAVADO).doc(tokenUid).get(),
  ]);
  const candidatos = snap.docs.filter((d) => d.id === tokenUid || !bloqueados.has(d.id));
  const usuarios = await usuarioRepository.buscarPorIds(candidatos.map((d) => d.id));
  const porUid = new Map(usuarios.map((u) => [u.uid, u]));

  const visiveis = candidatos.filter((d) => apareceNoRanking(porUid.get(d.id)));
  const itens: ItemRankingPublico[] = visiveis.slice(0, TOPO_RANKING_PUBLICO).map((d, i) => {
    const pessoa = porUid.get(d.id);
    return {
      posicao: i + 1,
      uid: d.id,
      apelido: apelidoExibicao(pessoa),
      fotoUrl: pessoa?.fotoUrl ?? "",
      valor: lerValor(tipo, d.data()),
      eu: d.id === tokenUid,
      bandeiras: bandeirasDaLinha(tipo, d.data()),
    };
  });

  let resumoEu: RankingPublico["eu"] = null;
  const meuValor = lerValor(tipo, meuDoc.data() ?? {});
  if (apareceNoRanking(eu[0]) && meuValor > 0 && !itens.some((i) => i.eu)) {
    resumoEu = {posicao: await posicaoDe(tipo, tokenUid, meuValor), valor: meuValor};
  }
  return {tipo, itens, eu: resumoEu};
};

export type PessoaDesbravada = {
  pessoa: {uid: string; apelido: string; fotoUrl: string};
  kmTotal: number;
  municipios: string[];
  porEstado: Record<string, number>;
  totaisEstado: Record<string, number>;
  estados: string[];
  paises: Array<{codigo: string; nome: string}>;
  /** Bandeiras com a data da primeira vez (toque na bandeirinha). */
  bandeiras: BandeirasPublicas;
  /** Províncias/estados fora do Brasil, com o contorno para pintar no mapa. */
  exterior: RegiaoExterior[];
  /** É a própria pessoa que está vendo. */
  eu: boolean;
  /** Posições de destaque (1º ao 3º) nos rankings públicos. */
  destaques: DestaqueRanking[];
};

export type MedalhaRanking = "ouro" | "prata" | "bronze";
export type DestaqueRanking = {tipo: TipoRankingPublico; posicao: number; medalha: MedalhaRanking};

const MEDALHAS: MedalhaRanking[] = ["ouro", "prata", "bronze"];
/** Quantos lê por ranking para achar o pódio depois de tirar bloqueados e ocultos. */
const LEITURA_PODIO = 10;

/**
 * Em que ranking a pessoa está entre os 3 primeiros. Segue a regra da tela do ranking:
 * bloqueados e quem desligou o ranking não contam, e empate no valor não ganha medalha.
 */
export const destaquesDaPessoa = async (
  tokenUid: string,
  uid: string,
): Promise<DestaqueRanking[]> => {
  const bloqueados = await bloqueioRepository.setDoPar(tokenUid);
  const porTipo = await Promise.all(TIPOS_RANKING_PUBLICO.map(async (tipo) => {
    const snap = await consulta(tipo).limit(LEITURA_PODIO).get();
    const candidatos = snap.docs.filter((d) => d.id === tokenUid || !bloqueados.has(d.id));
    const usuarios = await usuarioRepository.buscarPorIds(candidatos.map((d) => d.id));
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const visiveis = candidatos.filter((d) => apareceNoRanking(porUid.get(d.id)));
    const valores = visiveis.map((d) => lerValor(tipo, d.data()));
    const indice = visiveis.findIndex((d) => d.id === uid);
    if (indice < 0 || indice >= MEDALHAS.length) return null;
    if (valores.filter((v) => v === valores[indice]).length !== 1) return null;
    return {tipo, posicao: indice + 1, medalha: MEDALHAS[indice]};
  }));
  return porTipo.filter((d): d is DestaqueRanking => d !== null);
};

/**
 * "Onde ela já rodou" de outra pessoa: só áreas (cidades, estados e países), nunca o
 * traçado. `null` quando não pode ver (bloqueio, ranking desligado ou sem dados).
 */
export const desbravadoDaPessoa = async (
  tokenUid: string,
  uid: string,
): Promise<PessoaDesbravada | null> => {
  if (uid !== tokenUid) {
    const bloqueados = await bloqueioRepository.setDoPar(tokenUid);
    if (bloqueados.has(uid)) return null;
  }
  const [[pessoa], doc] = await Promise.all([
    usuarioRepository.buscarPorIds([uid]),
    firestore.collection(COLECAO_DESBRAVADO).doc(uid).get(),
  ]);
  if (!pessoa || !doc.exists) return null;
  if (uid !== tokenUid && !apareceNoRanking(pessoa)) return null;
  const d = lerDesbravadoDoc(doc.data() ?? {});
  const [bandeiras, destaques] = await Promise.all([
    bandeirasPublicas(uid),
    destaquesDaPessoa(tokenUid, uid),
  ]);
  return {
    pessoa: {uid, apelido: apelidoExibicao(pessoa), fotoUrl: pessoa.fotoUrl ?? ""},
    kmTotal: d.kmTotal,
    municipios: d.municipios,
    porEstado: d.porEstado,
    totaisEstado: carregarMalha().totais,
    estados: bandeiras.estados.map((e) => e.codigo),
    paises: bandeiras.paises.map((p) => ({codigo: p.codigo, nome: p.nome})),
    bandeiras,
    exterior: regioesNoExterior(d),
    eu: uid === tokenUid,
    destaques,
  };
};
