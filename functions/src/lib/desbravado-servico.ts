import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "./firebase-admin";
import {calcularDesbravado} from "./desbravado";
import {
  calcularBandeiras,
  diferencaBandeiras,
  type Bandeira,
  type BandeiraNova,
  type DesbravadoCompleto,
  carregarMalhaMundo,
} from "./bandeiras";
import {decodificarPolyline} from "./tracado";
import {log, erroDe} from "./log";

const COLECAO_TELEMETRIA = "rolestelemetria";
export const COLECAO_DESBRAVADO = "usuariosdesbravado";

export type TracadoDoUsuario = {
  id: string;
  tracado: string;
  distanciaKm: number;
  iniciadoEm: string;
  /** SPEC 088: pedaços do traçado quando houve pausa. Vazio = usar `tracado`. */
  tracados: string[];
};

/** `iniciadoEm` fica como Timestamp no Firestore; aceita também texto ISO. */
const isoDe = (valor: unknown): string => {
  if (typeof valor === "string") return valor;
  const data = (valor as {toDate?: () => Date} | null | undefined)?.toDate?.();
  return data instanceof Date && !Number.isNaN(data.getTime()) ? data.toISOString() : "";
};

/** Todos os traçados da pessoa (só os campos usados), públicos e privados. */
export const lerTracadosDoUsuario = async (uid: string): Promise<TracadoDoUsuario[]> => {
  const snap = await firestore
    .collection(COLECAO_TELEMETRIA)
    .where("usuarioId", "==", uid)
    .select("tracado", "distanciaKm", "iniciadoEm", "tracados")
    .get();
  return snap.docs.map((d) => {
    const segmentos = d.get("tracados");
    return {
      id: d.id,
      tracado: typeof d.get("tracado") === "string" ? d.get("tracado") : "",
      distanciaKm: Number(d.get("distanciaKm") ?? 0),
      iniciadoEm: isoDe(d.get("iniciadoEm")),
      tracados: Array.isArray(segmentos) ?
        segmentos
          .map((x: unknown) => (x as {tracado?: unknown})?.tracado)
          .filter((t): t is string => typeof t === "string" && t.length > 0) :
        [],
    };
  });
};

/** Pedaços de um rolê: `tracados` (pausa) quando existe; senão o `tracado` inteiro. */
export const segmentosDoRole = (t: TracadoDoUsuario) => {
  const textos = t.tracados.length > 0 ? t.tracados : t.tracado ? [t.tracado] : [];
  return textos.map((x) => decodificarPolyline(x)).filter((s) => s.length > 0);
};

const lerListaBandeiras = (valor: unknown): Bandeira[] =>
  Array.isArray(valor) ? (valor as Bandeira[]) : [];

/** Doc antigo (sem `estados`/`paises`) é lido como listas vazias até o backfill passar. */
export const lerDesbravadoDoc = (dados: Record<string, unknown>): DesbravadoCompleto => ({
  municipios: (dados.municipios as string[]) ?? [],
  porEstado: (dados.porEstado as Record<string, number>) ?? {},
  kmTotal: Number(dados.kmTotal ?? 0),
  totalTracados: Number(dados.totalTracados ?? 0),
  estados: lerListaBandeiras(dados.estados),
  paises: lerListaBandeiras(dados.paises),
});

/**
 * Contadores para ordenar o ranking público (o Firestore não ordena pelo tamanho de uma lista).
 * `...Em` guarda quando o contador chegou ao valor atual: o desempate é quem chegou primeiro.
 */
export const contadoresDoRanking = (
  depois: DesbravadoCompleto,
  antes: Record<string, unknown>,
  agora: Date = new Date(),
): {totalMunicipios: number; totalMunicipiosEm: Date; totalPaises: number; totalPaisesEm: Date} => {
  const manter = (total: number, anterior: unknown, anteriorEm: unknown): Date => {
    const em = (anteriorEm as {toDate?: () => Date} | null | undefined)?.toDate?.();
    return Number(anterior) === total && em instanceof Date ? em : agora;
  };
  const totalMunicipios = depois.municipios.length;
  const totalPaises = depois.paises.length;
  return {
    totalMunicipios,
    totalMunicipiosEm: manter(totalMunicipios, antes.totalMunicipios, antes.totalMunicipiosEm),
    totalPaises,
    totalPaisesEm: manter(totalPaises, antes.totalPaises, antes.totalPaisesEm),
  };
};

/**
 * Recalcula do zero e grava. Ao salvar e ao apagar uma gravação roda a mesma conta,
 * então apagar devolve o placar ao valor anterior e o backfill nunca duplica.
 * Devolve também o doc anterior (null se não existia) para diferenciar bandeiras novas.
 */
export const recalcularDesbravado = async (
  uid: string,
): Promise<{antes: DesbravadoCompleto | null; depois: DesbravadoCompleto}> => {
  const ref = firestore.collection(COLECAO_DESBRAVADO).doc(uid);
  const [tracados, anterior] = await Promise.all([lerTracadosDoUsuario(uid), ref.get()]);
  const base = calcularDesbravado(tracados);
  const bandeiras = calcularBandeiras(
    tracados.map((t) => ({segmentos: segmentosDoRole(t), iniciadoEm: t.iniciadoEm})),
  );
  const depois: DesbravadoCompleto = {...base, ...bandeiras};
  const dadosAntes = anterior.exists ? anterior.data() ?? {} : {};
  await ref.set({
    ...depois,
    ...contadoresDoRanking(depois, dadosAntes),
    atualizadoEm: FieldValue.serverTimestamp(),
  });
  return {antes: anterior.exists ? lerDesbravadoDoc(dadosAntes) : null, depois};
};

/**
 * Gancho dos fluxos de telemetria: falha aqui nunca derruba a gravação.
 * Devolve as bandeiras que apareceram agora (vazio se falhou).
 */
export const atualizarDesbravadoSilencioso = async (uid: string): Promise<BandeiraNova[]> => {
  try {
    const {antes, depois} = await recalcularDesbravado(uid);
    // Sem doc anterior (1º rolê da pessoa) tudo que apareceu é novo.
    return diferencaBandeiras(antes ?? {estados: [], paises: []}, depois);
  } catch (erro) {
    log.error("desbravado", "falha ao recalcular", {uid, ...erroDe(erro)});
    return [];
  }
};

export type BandeirasPublicas = {
  estados: Array<{codigo: string; nome: string; pais: string; primeiraVezEm: string}>;
  paises: Array<{codigo: string; nome: string; primeiraVezEm: string}>;
};

/**
 * Bandeiras para o perfil (sem km — Q11). Só lê o doc: o cálculo não roda aqui,
 * para não pesar o perfil.
 * Falha ou doc ausente = listas vazias.
 */
export const bandeirasPublicas = async (uid: string): Promise<BandeirasPublicas> => {
  const vazio: BandeirasPublicas = {estados: [], paises: []};
  try {
    const doc = await firestore.collection(COLECAO_DESBRAVADO).doc(uid).get();
    if (!doc.exists) return vazio;
    const {estados, paises} = lerDesbravadoDoc(doc.data() ?? {});
    if (estados.length === 0 && paises.length === 0) return vazio;
    const {nomes} = carregarMalhaMundo();
    return {
      estados: estados.map((b) => ({
        codigo: b.codigo,
        nome: nomes[b.codigo] ?? b.codigo,
        pais: b.codigo.split("-")[0],
        primeiraVezEm: b.primeiraVezEm,
      })),
      paises: paises.map((b) => ({
        codigo: b.codigo,
        nome: nomes[b.codigo] ?? b.codigo,
        primeiraVezEm: b.primeiraVezEm,
      })),
    };
  } catch (erro) {
    log.warn("desbravado", "bandeiras indisponíveis no perfil", {uid, ...erroDe(erro)});
    return vazio;
  }
};
