import {apelidoExibicao} from "./apelido";
import {criarCacheCurto} from "./mapa";
import {estaNoParBloqueado} from "./moderacao";
import {
  distanciaMetros,
  relampagosNoRaio,
  statusRelampago,
} from "./relampago";
import {relampagoRepository, usuarioRepository} from "../repositories";
import type {
  PessoaRelampago,
  ReacaoRelampago,
  Relampago,
  RelampagoMapa,
} from "../types/relampago";

/** SPEC 083 Q13 — cache próprio de 15 s da lista de relâmpagos não expirados. */
const TTL_CACHE_RELAMPAGO_MS = 15 * 1000;
let cache = criarCacheCurto<Relampago[]>(TTL_CACHE_RELAMPAGO_MS);

export const invalidarCacheRelampagos = (): void => {
  cache = criarCacheCurto<Relampago[]>(TTL_CACHE_RELAMPAGO_MS);
};

const carregarAtivos = (agora: number): Promise<Relampago[]> =>
  cache(() => relampagoRepository.listarNaoExpirados(new Date(agora).toISOString()), agora);

const pessoa = (uid: string, u: {nome?: string; apelido?: string; fotoUrl?: string} | undefined):
PessoaRelampago => ({
  uid,
  nome: apelidoExibicao(u ? {nome: u.nome ?? "", apelido: u.apelido ?? ""} : null),
  fotoUrl: u?.fotoUrl ?? "",
});

/** "Estou indo" vale 3 h; "Cheguei" não expira. */
const vigente = (r: ReacaoRelampago, agora: number): boolean =>
  r.tipo === "cheguei" || !r.expiraIndoEm || Date.parse(r.expiraIndoEm) > agora;

export const paraRelampagoMapa = async (
  lista: readonly Relampago[],
  uid: string,
  agora: number,
): Promise<RelampagoMapa[]> => {
  if (lista.length === 0) return [];
  const uids = [...new Set(lista.flatMap((r) => [r.criadorId, ...r.marcados]))];
  const reacoesPorId = new Map<string, ReacaoRelampago[]>();
  const [usuarios] = await Promise.all([
    usuarioRepository.buscarPorIds(uids),
    Promise.all(lista.map(async (r) => {
      const todas = await relampagoRepository.listarReacoes(r.id);
      reacoesPorId.set(r.id, todas.filter((x) => vigente(x, agora)));
    })),
  ]);
  const porUid = new Map(usuarios.map((u) => [u.uid, u]));
  // Reagentes (que não são marcados) também aparecem para o criador.
  const extras = new Set<string>();
  for (const r of lista) {
    if (r.criadorId !== uid) continue;
    for (const x of reacoesPorId.get(r.id) ?? []) if (!porUid.has(x.uid)) extras.add(x.uid);
  }
  if (extras.size > 0) {
    for (const u of await usuarioRepository.buscarPorIds([...extras])) porUid.set(u.uid, u);
  }
  return lista.map((r) => {
    const reacoes = reacoesPorId.get(r.id) ?? [];
    const cheguei = new Set([
      ...r.marcados,
      ...reacoes.filter((x) => x.tipo === "cheguei").map((x) => x.uid),
    ]);
    const indo = reacoes.filter((x) => x.tipo === "indo" && !cheguei.has(x.uid));
    const minha = reacoes.find((x) => x.uid === uid)?.tipo ?? null;
    const souCriador = r.criadorId === uid;
    return {
      id: r.id,
      lat: r.lat,
      lng: r.lng,
      frase: r.frase ?? "",
      descricao: r.descricao ?? "",
      fotoUrl: r.fotoUrl ?? null,
      criadoEm: r.criadoEm,
      expiraEm: r.expiraEm,
      criador: pessoa(r.criadorId, porUid.get(r.criadorId)),
      marcados: r.marcados.map((m) => pessoa(m, porUid.get(m))),
      qtdIndo: indo.length,
      qtdCheguei: cheguei.size,
      minhaReacao: r.marcados.includes(uid) && minha !== "cheguei" ? "cheguei" : minha,
      souCriador,
      souMarcado: r.marcados.includes(uid),
      renovacoes: r.renovacoes,
      ...(souCriador ? {
        reagentes: [
          ...r.marcados.map((m) => ({...pessoa(m, porUid.get(m)), tipo: "cheguei" as const})),
          ...reacoes
            .filter((x) => !r.marcados.includes(x.uid))
            .map((x) => ({...pessoa(x.uid, porUid.get(x.uid)), tipo: x.tipo})),
        ],
      } : {}),
    };
  });
};

/** `GET /mapa`: ativos no raio, sem criador bloqueado (qualquer sentido). Sem filtro de tipo. */
export const relampagosDoMapa = async (
  uid: string,
  origem: {lat: number; lng: number; raioKm: number},
  bloqueados: ReadonlySet<string>,
  agora: number = Date.now(),
): Promise<RelampagoMapa[]> => {
  const todos = await carregarAtivos(agora);
  const visiveis = relampagosNoRaio(todos, origem, agora)
    .filter((r) => !estaNoParBloqueado(bloqueados, r.criadorId));
  return paraRelampagoMapa(visiveis, uid, agora);
};

export const aindaAtivo = (r: Relampago, agora: number = Date.now()): boolean =>
  statusRelampago(r, agora) === "ativo";

export {distanciaMetros};
