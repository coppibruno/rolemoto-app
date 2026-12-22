import {ofertaLocalRepository} from "../repositories";
import type {Evento} from "../types/evento";
import type {CupomEventoCliente, CupomEventoResumo} from "../types/cupom-evento";
import type {OfertaLocal, OfertaVigenteResumo} from "../types/oferta-local";
import {codigoVisivel} from "./cupom-evento";
import {terminoDoEvento} from "./evento-impulsionado";
import {ofertaDoCard, resumoVigente} from "./oferta-local";
import {ofertasVigentesPorLocal} from "./dono-local";

/** Tira dos itens os campos que o cliente comum nunca vê. */
export const semCamposInternos = <T extends object>(
  item: T,
): Omit<T, "impulsionamento" | "cupomEvento" | "origemSugestao"> => {
  const resto = {...item} as Record<string, unknown>;
  delete resto.impulsionamento;
  delete resto.cupomEvento;
  delete resto.origemSugestao;
  return resto as Omit<T, "impulsionamento" | "cupomEvento" | "origemSugestao">;
};

/**
 * Feed: troca `cupomEvento` por `cupom` (resumo) ou `ofertaLocal` (Q11).
 * Nunca os dois.
 */
export const anexarCuponsFeed = async <T extends Evento>(
  itens: T[],
  agora: Date,
): Promise<Array<Omit<T, "impulsionamento" | "cupomEvento" | "origemSugestao"> & {
  cupom: CupomEventoResumo | null;
  ofertaLocal: OfertaVigenteResumo | null;
}>> => {
  if (itens.length === 0) {
    return [];
  }
  const ofertaIds = [
    ...new Set(itens.flatMap((i) => (i.cupomEvento ? [i.cupomEvento.ofertaId] : []))),
  ];
  const ofertas = new Map<string, OfertaLocal | null>();
  await Promise.all(ofertaIds.map(async (id) => {
    ofertas.set(id, await ofertaLocalRepository.buscarPorId(id));
  }));
  const precisaVigente = itens.some((i) => !i.cupomEvento && i.localId);
  const vigentes = precisaVigente ?
    await ofertasVigentesPorLocal(agora) :
    new Map<string, OfertaVigenteResumo>();
  return itens.map((item) => {
    const oferta = item.cupomEvento ? ofertas.get(item.cupomEvento.ofertaId) ?? null : null;
    const cupom: CupomEventoResumo | null = item.cupomEvento && oferta?.ativa ?
      {titulo: oferta.titulo} :
      null;
    const ofertaLocal = !cupom && item.localId ? vigentes.get(item.localId) ?? null : null;
    return {...semCamposInternos(item), cupom, ofertaLocal};
  });
};

/**
 * Detalhe: o cupom do evento só informa. O código e a regra aparecem para quem
 * confirmou presença, a partir do dia do evento; retirar e controlar a
 * quantidade é com o estabelecimento.
 */
export const cupomDoDetalhe = async (
  evento: Evento,
  inscrito: boolean,
  agora: Date,
): Promise<{cupom: CupomEventoCliente | null; ofertaLocal: OfertaVigenteResumo | null}> => {
  if (evento.cupomEvento) {
    const oferta = await ofertaLocalRepository.buscarPorId(evento.cupomEvento.ofertaId);
    if (oferta?.ativa) {
      const liberado = inscrito && codigoVisivel(evento, agora);
      return {
        cupom: {
          titulo: oferta.titulo,
          tipo: oferta.tipo,
          valor: oferta.valor,
          codigo: liberado ? oferta.codigo : null,
          regra: liberado ? oferta.regra : null,
          valeDe: evento.dataHoraAbertura,
          valeAte: new Date(terminoDoEvento(evento)).toISOString(),
        },
        ofertaLocal: null,
      };
    }
  }
  if (!evento.localId) {
    return {cupom: null, ofertaLocal: null};
  }
  const ofertas = await ofertaLocalRepository.listarPorLocal(evento.localId);
  const escolhida = ofertaDoCard(ofertas.filter((o) => o.ativa), agora);
  return {cupom: null, ofertaLocal: escolhida ? resumoVigente(escolhida) : null};
};
