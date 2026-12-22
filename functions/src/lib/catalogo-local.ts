import {apelidoExibicao} from "./apelido";
import {ofertasVigentesPorLocal} from "./dono-local";
import {erroDe, log} from "./log";
import {ofertaDoCard, resumoVigente} from "./oferta-local";
import {detalheStoriesLocal} from "./story-local";
import {
  ofertaLocalRepository,
  pedidoDonoRepository,
  usuarioLocalCheckinRepository,
  usuarioLocalFavoritoRepository,
  usuarioLocalFeedbackRepository,
  usuarioRepository,
} from "../repositories";
import type {Local} from "../types/local";

/**
 * Peças comuns às rotas de `locais` e `servicos` (SPEC 075): marcações do
 * card e montagem do detalhe. A coleção é a mesma, então o shape também.
 */

const idFeedbackLocal = (usuarioId: string, localId: string): string =>
  `${usuarioId}_${localId}`;

export const marcarAvaliadosEFavoritos = async <T extends {id: string}>(
  itens: T[],
  uid: string,
) => {
  if (itens.length === 0) {
    return [];
  }
  const idsFeedback = itens.map((item) => idFeedbackLocal(uid, item.id));
  const [docs, favoritoIds, ofertas] = await Promise.all([
    usuarioLocalFeedbackRepository.buscarPorIds(idsFeedback),
    usuarioLocalFavoritoRepository.listarLocalIdsPorUsuario(uid),
    ofertasVigentesPorLocal(new Date()),
  ]);
  const avaliados = new Set(docs.map((doc) => doc.localId));
  const favoritos = new Set(favoritoIds);
  return itens.map((item) => ({
    ...item,
    avaliado: avaliados.has(item.id),
    favorito: favoritos.has(item.id),
    ofertaVigente: ofertas.get(item.id) ?? null,
  }));
};

/** `dono` só entra no JSON para admin. */
export const camposDonoDetalhe = async (uid: string, donoId: string | null) => {
  const souDono = donoId === uid;
  const [perfil, dono] = await Promise.all([
    usuarioRepository.buscarPorId(uid),
    donoId ? usuarioRepository.buscarPorId(donoId) : null,
  ]);
  if (perfil?.admin !== true) {
    return {souDono};
  }
  return {
    souDono,
    dono: donoId ? {uid: donoId, nome: apelidoExibicao(dono)} : null,
  };
};

/**
 * Serviço não entra em `locaisVisitadosIds` (não conta para o selo de
 * paradas), então o "já passei aqui" dele vem do último check-in.
 */
const checkinProprio = async (uid: string, local: Local): Promise<boolean> => {
  if (local.tipo === "servico") {
    const ultimo = await usuarioLocalCheckinRepository.buscarUltimoPorUsuarioELocal(
      uid,
      local.id,
    );
    return ultimo !== null;
  }
  const agregado = await usuarioRepository.buscarAgregadoCheckin(uid);
  return Boolean(agregado?.locaisVisitadosIds.includes(local.id));
};

export const montarDetalheCatalogo = async (
  uid: string,
  local: Local,
  donoId: string | null,
) => {
  const tipoPedido = local.tipo === "servico" ? "servico" : "local";
  const [
    feedback, favorito, jaPassou, stories, ofertas, camposDono, pedidoDono, pedidoEndereco,
  ] = await Promise.all([
    usuarioLocalFeedbackRepository.buscarPorUsuarioELocal(uid, local.id),
    usuarioLocalFavoritoRepository.buscarPorUsuarioELocal(uid, local.id),
    checkinProprio(uid, local),
    detalheStoriesLocal(local.id).catch((error) => {
      log.warn("Local", "Stories do detalhe indisponíveis", erroDe(error));
      return {storiesAtivas: 0, eventoAoVivo: null};
    }),
    ofertaLocalRepository.listarPorLocal(local.id),
    camposDonoDetalhe(uid, donoId),
    donoId ? null : pedidoDonoRepository.buscarPendente(uid, tipoPedido, local.id),
    donoId === uid ? pedidoDonoRepository.buscarPendente(uid, "endereco", local.id) : null,
  ]);
  const vigente = ofertaDoCard(ofertas, new Date());
  return {
    ...local,
    avaliado: feedback !== null,
    favorito: favorito !== null,
    checkinProprio: jaPassou,
    storiesAtivas: stories.storiesAtivas,
    eventoAoVivo: stories.eventoAoVivo,
    ofertaVigente: vigente ? resumoVigente(vigente) : null,
    // SPEC 091 AP6: "É o meu negócio" só aparece sem dono.
    semDono: donoId === null,
    pedidoDonoPendente: pedidoDono !== null,
    pedidoEnderecoPendente: pedidoEndereco !== null,
    ...camposDono,
  };
};
