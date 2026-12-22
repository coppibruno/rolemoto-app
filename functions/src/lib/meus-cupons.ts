import {haversineKm} from "./geo";
import {situacaoUso} from "./limite-uso-oferta";
import {ofertaVigente, rotuloOferta} from "./oferta-local";
import {ymdSaoPaulo} from "./quando";
import type {Local} from "../types/local";
import type {
  CupomAbertoItem,
  CupomDisponivelItem,
  CupomUsadoItem,
  OfertaLocal,
} from "../types/oferta-local";
import type {
  UsuarioOfertaCupomDoc,
} from "../repositories/interfaces/usuario-oferta-cupom.repository";

/**
 * SPEC 091 AP15 — "Meus cupons". Lib pura: período, busca por nome, cupom aberto
 * (com cópia do momento da abertura) e ofertas disponíveis por distância.
 */

export const TAMANHO_PAGINA_CUPONS = 20;
export type PeriodoCupons = "tudo" | "30d" | "6m";

const DIA_MS = 24 * 60 * 60 * 1000;

export const lerPeriodo = (valor: unknown): PeriodoCupons =>
  valor === "30d" || valor === "6m" ? valor : "tudo";

/** Limite inferior do período, ou `undefined` para "sem limite de data". */
export const desdeDoPeriodo = (periodo: PeriodoCupons, agora: Date): Date | undefined => {
  if (periodo === "30d") {
    return new Date(agora.getTime() - 30 * DIA_MS);
  }
  if (periodo === "6m") {
    return new Date(agora.getTime() - 182 * DIA_MS);
  }
  return undefined;
};

const semAcento = (texto: string): string =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export const combinaComBusca = (nome: string, busca: string): boolean => {
  const termo = semAcento(busca);
  return termo === "" || semAcento(nome).includes(termo);
};

/**
 * Cupom aberto como o piloto vê. A cópia gravada na abertura vale; sem ela
 * (cupom antigo), usa o que ainda existir. Oferta apagada ou pausada vira "encerrada";
 * fora do dia ou do horário ela continua valendo e a tela diz quando.
 */
export const montarCupomAberto = (
  doc: UsuarioOfertaCupomDoc,
  oferta: OfertaLocal | null,
  local: Pick<Local, "nome"> | null,
  agora: Date,
  usado = false,
): CupomAbertoItem => ({
  id: doc.id,
  ofertaId: doc.ofertaId,
  localId: doc.localId,
  localNome: doc.localNome ?? local?.nome ?? "Negócio",
  localTipo: doc.localTipo ?? "local",
  titulo: doc.titulo ?? oferta?.titulo ?? "Oferta",
  rotulo: doc.rotulo ?? (oferta ? rotuloOferta(oferta.tipo, oferta.valor) : ""),
  abertoEm: doc.createdAt,
  encerrada: !oferta?.ativa,
  foraDoHorario: oferta?.ativa && !ofertaVigente(oferta, agora) ?
    {dias: oferta.dias, horaInicio: oferta.horaInicio, horaFim: oferta.horaFim} :
    null,
  usado,
});

export const montarCupomUsado = (
  doc: UsuarioOfertaCupomDoc,
): CupomUsadoItem => ({
  id: doc.id,
  ofertaId: doc.ofertaId,
  localId: doc.localId,
  localNome: doc.localNome ?? "Negócio",
  localTipo: doc.localTipo ?? "local",
  titulo: doc.titulo ?? "Oferta",
  rotulo: doc.rotulo ?? "",
  usadoEm: doc.createdAt,
});

/** Liga a abertura ao uso: mesma oferta, mesmo dia de Brasília. */
export const chaveOfertaDia = (doc: {ofertaId: string; createdAt: string}): string =>
  `${doc.ofertaId}_${ymdSaoPaulo(new Date(doc.createdAt))}`;

type OrigemDistancia = {lat: number; lng: number} | null;

/**
 * Ofertas no ar agora, das mais perto para as mais longe (sem posição: ordem por nome).
 * As que o piloto já esgotou vão para o fim; a de uso único já usada sai da lista.
 */
export const montarDisponiveis = (
  ofertas: OfertaLocal[],
  locais: Map<string, Pick<Local, "nome" | "lat" | "lng"> & {tipo: "local" | "servico"}>,
  origem: OrigemDistancia,
  agora: Date,
  usos: {ofertaId: string; createdAt: string}[] = [],
): CupomDisponivelItem[] => {
  const itens: CupomDisponivelItem[] = [];
  for (const oferta of ofertas) {
    const local = locais.get(oferta.localId);
    if (!local || !ofertaVigente(oferta, agora)) {
      continue;
    }
    const uso = situacaoUso(
      oferta.limiteUso,
      usos.filter((u) => u.ofertaId === oferta.id).map((u) => u.createdAt),
      agora,
    );
    if (uso.esgotado && !uso.liberaEm) {
      continue;
    }
    itens.push({
      ofertaId: oferta.id,
      localId: oferta.localId,
      localNome: local.nome,
      localTipo: local.tipo,
      titulo: oferta.titulo,
      rotulo: rotuloOferta(oferta.tipo, oferta.valor),
      distanciaKm: origem ?
        Math.round(haversineKm(origem.lat, origem.lng, local.lat, local.lng) * 10) / 10 :
        null,
      liberaEm: uso.esgotado ? uso.liberaEm : null,
    });
  }
  return itens.sort((a, b) => {
    if ((a.liberaEm === null) !== (b.liberaEm === null)) return a.liberaEm === null ? -1 : 1;
    if (a.distanciaKm !== null && b.distanciaKm !== null && a.distanciaKm !== b.distanciaKm) {
      return a.distanciaKm - b.distanciaKm;
    }
    return a.localNome.localeCompare(b.localNome, "pt-BR");
  });
};
