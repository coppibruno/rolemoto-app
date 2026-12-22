import {
  contadorDiarioRepository,
  usuarioLocalCheckinRepository,
  usuarioLocalFavoritoRepository,
  usuarioLocalFeedbackRepository,
  usuarioOfertaCupomRepository,
} from "../repositories";
import type {Local} from "../types/local";
import type {OfertaLocal} from "../types/oferta-local";
import {inicioSemanaSaoPaulo} from "./oferta-local";
import {SEMANAS_HISTORICO, montarPainelNegocio, type PainelNegocio} from "./painel-negocio";
import {ymdSaoPaulo} from "./quando";

/** Carrega os dados do negócio e monta o painel (rota do balcão e resumo semanal). */
export const carregarPainelNegocio = async (
  local: Local,
  ofertas: OfertaLocal[],
  completo: boolean,
  agora: Date,
): Promise<PainelNegocio> => {
  const dias = 24 * 60 * 60 * 1000;
  // Sem o painel completo só os 30 dias do básico são lidos.
  const desde = completo ?
    new Date(inicioSemanaSaoPaulo(agora).getTime() - SEMANAS_HISTORICO * 7 * dias) :
    new Date(agora.getTime() - 30 * dias);
  const [cupons, usos, checkins, avaliacoes, visitas, favoritos] = await Promise.all([
    usuarioOfertaCupomRepository.listarPorLocalDesde(local.id, desde),
    usuarioOfertaCupomRepository.listarUsosPorLocalDesde(local.id, desde),
    usuarioLocalCheckinRepository.listarDatasPorLocalDesde(local.id, desde),
    usuarioLocalFeedbackRepository.listarPorLocal(local.id, 200),
    completo ?
      contadorDiarioRepository.listar({colecao: "locais", id: local.id}, ymdSaoPaulo(desde)) :
      Promise.resolve([]),
    completo ?
      usuarioLocalFavoritoRepository.listarUsuarioIdsPorLocal(local.id, 1000) :
      Promise.resolve([]),
  ]);
  return montarPainelNegocio({
    agora,
    cupons,
    usos,
    checkins,
    avaliacoes,
    nota: local.notaMedia,
    totalAvaliacoes: local.totalAvaliacoes,
    ofertas: ofertas.map((o) => ({id: o.id, titulo: o.titulo})),
    visitas,
    favoritos: favoritos.length,
    completo,
  });
};
