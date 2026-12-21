import {erroDe, log} from "./log";
import {avaliarPassagens} from "./passagem-conquista";
import {avaliarTrechos, type TrechoConquista} from "./passagem-trecho";
import {DURACAO_PADRAO_S} from "./validar-conquista";
import {cortarRoda, distanciaReferenciaKm, montarRanking} from "./ranking-conquista";
import {decodificarPolyline} from "./tracado";
import type {Motoclube} from "../types/motoclube";
import {
  conquistaRepository,
  motoclubeRepository,
  roleTelemetriaRepository,
  usuarioRepository,
} from "../repositories";
import {TETO_RODA_RANKING} from "../types/conquista";
import type {
  AmostraConquista,
  AmostraTrecho,
  Conquista,
  ConquistaConcedida,
  ConquistaPerfil,
  ClubeDoRanking,
  ConquistaPublica,
  MedalhaPublica,
  MedalhaTelemetria,
  RankingConquista,
  ResultadoConcessao,
} from "../types/conquista";

export type PasseioParaConcessao = {
  usuarioId: string;
  telemetriaId: string;
  tracado: string;
  iniciadoEm: string;
  encerradoEm: string;
};

const MAX_MEDALHAS = 6;

const semConcessao = (): ResultadoConcessao => ({conquistas: [], medalhas: []});

/**
 * Concessão depois do `POST /telemetria`: pinos (SPEC 056 §6, SPEC 058 §4) e
 * trechos (SPEC 077 §5.3), cada um no seu `try`. Nunca lança: o passeio já
 * está gravado e uma falha aqui devolve listas vazias daquele tipo.
 */
export const concederConquistas = async (
  passeio: PasseioParaConcessao,
  amostras: AmostraConquista[],
  amostrasTrecho: AmostraTrecho[] = [],
): Promise<ResultadoConcessao> => {
  if (amostras.length === 0 && amostrasTrecho.length === 0) return semConcessao();
  let catalogo: Conquista[];
  try {
    if (decodificarPolyline(passeio.tracado).length < 2) return semConcessao();
    catalogo = await conquistaRepository.listar();
  } catch (error) {
    log.error("Conquista", "Falha na concessão", {
      telemetriaId: passeio.telemetriaId,
      ...erroDe(error),
    });
    return semConcessao();
  }
  const pinos = await concederPinos(passeio, amostras, catalogo);
  const trechos = await concederTrechos(passeio, amostrasTrecho, catalogo);
  return {
    conquistas: [...pinos.conquistas, ...trechos.conquistas],
    medalhas: [...pinos.medalhas, ...trechos.medalhas],
  };
};

const concederPinos = async (
  passeio: PasseioParaConcessao,
  amostras: AmostraConquista[],
  catalogo: Conquista[],
): Promise<ResultadoConcessao> => {
  if (amostras.length === 0) return semConcessao();
  try {
    const citadas = new Set(amostras.map((a) => a.conquistaId));
    // Amostra de pino que cita um trecho é descartada (SPEC 077 §5.1).
    const ativas = catalogo
      .filter((c) => c.ativa && c.tipo !== "trecho" && citadas.has(c.id));
    if (ativas.length === 0) return semConcessao();

    const passagens = avaliarPassagens({
      tracado: passeio.tracado,
      iniciadoEmMs: Date.parse(passeio.iniciadoEm),
      encerradoEmMs: Date.parse(passeio.encerradoEm),
      conquistas: ativas,
      amostras,
    });
    const porId = new Map(ativas.map((c) => [c.id, c]));
    const concedidas: ConquistaConcedida[] = [];
    const medalhas: MedalhaTelemetria[] = [];
    for (const passagem of passagens) {
      const conquista = porId.get(passagem.conquistaId);
      if (!conquista) continue;
      const novidade = await conquistaRepository.registrarPassagem({
        usuarioId: passeio.usuarioId,
        conquistaId: passagem.conquistaId,
        velocidadeMaxKmh: passagem.velocidadeMaxKmh,
        telemetriaId: passeio.telemetriaId,
      });
      if (medalhas.length < MAX_MEDALHAS) {
        medalhas.push({
          conquistaId: conquista.id,
          nome: conquista.nome,
          lat: conquista.lat,
          lng: conquista.lng,
          velocidadeMaxKmh: passagem.velocidadeMaxKmh,
          novidade: novidade ?? "passagem",
        });
      }
      if (!novidade) continue;
      concedidas.push({
        id: conquista.id,
        nome: conquista.nome,
        velocidadeMaxKmh: passagem.velocidadeMaxKmh,
        novidade,
      });
    }
    if (concedidas.length > 0) {
      log.info("Conquista", "Carimbos gravados", {
        uid: passeio.usuarioId,
        telemetriaId: passeio.telemetriaId,
        conquistas: concedidas.map((c) => `${c.id}:${c.novidade}`),
      });
    }
    return {conquistas: concedidas, medalhas};
  } catch (error) {
    log.error("Conquista", "Falha na concessão", {
      telemetriaId: passeio.telemetriaId,
      ...erroDe(error),
    });
    return semConcessao();
  }
};

const paraTrechoDaRegra = (c: Conquista): TrechoConquista | null =>
  c.latFim === undefined || c.lngFim === undefined ?
    null :
    {
      id: c.id,
      lat: c.lat,
      lng: c.lng,
      latFim: c.latFim,
      lngFim: c.lngFim,
      raioMetros: c.raioMetros,
      duracaoMaxSegundos: c.duracaoMaxSegundos ?? DURACAO_PADRAO_S,
    };

const concederTrechos = async (
  passeio: PasseioParaConcessao,
  amostras: AmostraTrecho[],
  catalogo: Conquista[],
): Promise<ResultadoConcessao> => {
  if (amostras.length === 0) return semConcessao();
  try {
    const citadas = new Set(amostras.map((a) => a.conquistaId));
    const ativos = catalogo.filter(
      (c) => c.ativa && c.tipo === "trecho" && citadas.has(c.id),
    );
    const trechos = ativos
      .map(paraTrechoDaRegra)
      .filter((t): t is TrechoConquista => t !== null);
    if (trechos.length === 0) return semConcessao();

    const passagens = avaliarTrechos({
      tracado: passeio.tracado,
      iniciadoEmMs: Date.parse(passeio.iniciadoEm),
      encerradoEmMs: Date.parse(passeio.encerradoEm),
      trechos,
      amostras,
    });
    const porId = new Map(ativos.map((c) => [c.id, c]));
    const concedidas: ConquistaConcedida[] = [];
    const medalhas: MedalhaTelemetria[] = [];
    for (const passagem of passagens) {
      const trecho = porId.get(passagem.conquistaId);
      if (!trecho) continue;
      const novidade = await conquistaRepository.registrarPassagemTempo({
        usuarioId: passeio.usuarioId,
        conquistaId: trecho.id,
        tempoSegundos: passagem.tempoSegundos,
        velocidadeMediaKmh: passagem.velocidadeMediaKmh,
        telemetriaId: passeio.telemetriaId,
      });
      if (medalhas.length < MAX_MEDALHAS) {
        medalhas.push({
          conquistaId: trecho.id,
          nome: trecho.nome,
          tipo: "trecho",
          lat: trecho.lat,
          lng: trecho.lng,
          latFim: trecho.latFim,
          lngFim: trecho.lngFim,
          raioMetros: trecho.raioMetros,
          tempoSegundos: passagem.tempoSegundos,
          velocidadeMediaKmh: passagem.velocidadeMediaKmh,
          novidade: novidade ?? "passagem",
        });
      }
      if (!novidade) continue;
      concedidas.push({
        id: trecho.id,
        nome: trecho.nome,
        tipo: "trecho",
        velocidadeMaxKmh: 0,
        tempoSegundos: passagem.tempoSegundos,
        novidade,
      });
    }
    if (concedidas.length > 0) {
      log.info("Trecho", "Carimbos gravados", {
        uid: passeio.usuarioId,
        telemetriaId: passeio.telemetriaId,
        conquistas: concedidas.map((c) => `${c.id}:${c.novidade}`),
      });
    }
    return {conquistas: concedidas, medalhas};
  } catch (error) {
    log.error("Trecho", "Falha na concessão", {
      telemetriaId: passeio.telemetriaId,
      ...erroDe(error),
    });
    return semConcessao();
  }
};

/** Update das medalhas no doc já criado. Nunca lança: o 201 do passeio segue. */
export const gravarMedalhas = async (
  telemetriaId: string,
  medalhas: MedalhaTelemetria[],
): Promise<void> => {
  if (medalhas.length === 0) return;
  try {
    await roleTelemetriaRepository.atualizarMedalhas(telemetriaId, medalhas);
  } catch (error) {
    log.error("Medalha", "Falha ao gravar medalhas", {telemetriaId, ...erroDe(error)});
  }
};

/** O pino continua no mapa de quem vê o passeio; o número fica com o dono. */
export const medalhasParaLeitor = (
  medalhas: MedalhaTelemetria[],
  dono: boolean,
): (MedalhaTelemetria | MedalhaPublica)[] =>
  dono ?
    medalhas :
    medalhas.map((m) => ({
      conquistaId: m.conquistaId,
      nome: m.nome,
      lat: m.lat,
      lng: m.lng,
      novidade: m.novidade,
      ...(m.tipo === "trecho" ?
        {tipo: m.tipo, latFim: m.latFim, lngFim: m.lngFim, raioMetros: m.raioMetros} :
        {}),
    }));

/** Passagens lidas para a distância de referência do trecho. */
const AMOSTRA_REFERENCIA_TRECHO = 200;

export type ResultadoRankingClube =
  | {ok: true; ranking: RankingConquista}
  | {ok: false; motivo: "conquista" | "clube"};

const paraClubeDoRanking = (c: Motoclube): ClubeDoRanking => ({
  id: c.id,
  slug: c.slug,
  nome: c.nome,
  sigla: c.sigla,
  tipo: c.tipo === "grupo" ? "grupo" : "motoclube",
});

/** Clubes e grupos ativos da pessoa: o clube principal vem primeiro. */
export const clubesDoRanking = async (uid: string): Promise<ClubeDoRanking[]> => {
  const membros = await motoclubeRepository.membrosAtivosDoUsuario(uid);
  if (membros.length === 0) return [];
  const clubes = await motoclubeRepository.buscarPorIds(membros.map((m) => m.motoclubeId));
  return clubes
    .filter((c) => c.status === "ativo")
    .sort((a, b) => Number(a.tipo === "grupo") - Number(b.tipo === "grupo") ||
      a.nome.localeCompare(b.nome, "pt-BR"))
    .map(paraClubeDoRanking);
};

/**
 * Destaques (velocidade) entre os membros ativos de UM clube ou grupo. Sem `clubeId`
 * usa o primeiro clube da pessoa; sem nenhum, devolve a lista vazia com `clube: null`.
 * Quem não é membro do clube pedido não vê o placar.
 */
export const rankingDaConquista = async (
  tokenUid: string,
  conquistaId: string,
  clubeId?: string,
): Promise<ResultadoRankingClube> => {
  const conquista = await conquistaRepository.buscarPorId(conquistaId);
  if (!conquista) return {ok: false, motivo: "conquista"};
  const clubes = await clubesDoRanking(tokenUid);
  const clube = clubeId ? clubes.find((c) => c.id === clubeId) ?? null : clubes[0] ?? null;
  if (clubeId && !clube) return {ok: false, motivo: "clube"};
  const base = {conquista: {id: conquista.id, nome: conquista.nome, tipo: conquista.tipo}};
  if (!clube) {
    const [eu] = await usuarioRepository.buscarPorIds([tokenUid]);
    return {
      ok: true,
      ranking: {
        ...base,
        teto: TETO_RODA_RANKING,
        clube: null,
        clubes,
        itens: montarRanking({
          tokenUid,
          carimbos: [],
          pessoas: eu ? [eu] : [],
          tipo: conquista.tipo,
        }),
      },
    };
  }
  const membros = await motoclubeRepository.listarMembrosAtivos(clube.id);
  const roda = cortarRoda(tokenUid, membros.map((m) => m.usuarioId));
  const trecho = conquista.tipo === "trecho";
  const carimbos = await conquistaRepository.buscarCarimbos(roda, conquista.id);
  const [usuarios, todosDoTrecho] = await Promise.all([
    usuarioRepository.buscarPorIds([
      ...new Set([tokenUid, ...carimbos.map((c) => c.usuarioId)]),
    ]),
    // De todos os pilotos, não só do clube: a média de um piloto não muda com quem olha.
    trecho ?
      conquistaRepository.listarCarimbosDaConquista(conquista.id, AMOSTRA_REFERENCIA_TRECHO) :
      Promise.resolve([]),
  ]);
  return {
    ok: true,
    ranking: {
      ...base,
      teto: TETO_RODA_RANKING,
      clube,
      clubes,
      itens: montarRanking({
        tokenUid,
        carimbos,
        pessoas: usuarios,
        tipo: conquista.tipo,
        ...(trecho ? {distanciaReferenciaKm: distanciaReferenciaKm(todosDoTrecho)} : {}),
      }),
    },
  };
};

/** Nome atual do catálogo; conquista sumida do catálogo sai da lista. */
export const conquistasDoPerfil = async (uid: string): Promise<ConquistaPerfil[]> => {
  const carimbos = await conquistaRepository.listarPorUsuario(uid);
  if (carimbos.length === 0) return [];
  const catalogo = new Map(
    (await conquistaRepository.listar()).map((c) => [c.id, c]),
  );
  return carimbos.flatMap((carimbo): ConquistaPerfil[] => {
    const conquista = catalogo.get(carimbo.conquistaId);
    if (!conquista) return [];
    if (conquista.tipo === "trecho") {
      if (carimbo.tempoSegundos === undefined) return [];
      return [{
        id: conquista.id,
        nome: conquista.nome,
        tipo: "trecho" as const,
        tempoSegundos: carimbo.tempoSegundos,
      }];
    }
    return [{
      id: conquista.id,
      nome: conquista.nome,
      tipo: "pino" as const,
      velocidadeMaxKmh: carimbo.velocidadeMaxKmh,
    }];
  });
};

/** Mesma lista do perfil, sem velocidade nem tempo — vale também para o próprio uid. */
export const conquistasPublicas = async (uid: string): Promise<ConquistaPublica[]> =>
  (await conquistasDoPerfil(uid)).map(({id, nome, tipo}) => ({id, nome, tipo}));

/** Perfil não cai se a faixa falhar: segue com `[]`. */
export const semFalhar = async <T>(
  area: string,
  uid: string,
  carregar: () => Promise<T[]>,
): Promise<T[]> => {
  try {
    return await carregar();
  } catch (error) {
    log.warn(area, "Conquistas indisponíveis no perfil", {uid, ...erroDe(error)});
    return [];
  }
};
