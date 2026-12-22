/**
 * Factory dos repositórios.
 *
 * Rotas dependem das interfaces, não do Firestore.
 * Para trocar o banco, substitua as implementações neste arquivo.
 */
import {FirestoreMarketplaceRepository} from "./firestore/firestore-marketplace.repository";
import {FirestoreUsuarioRepository} from "./firestore/firestore-usuario.repository";
import {FirestoreRoleRepository} from "./firestore/firestore-role.repository";
import {FirestoreUsuarioRoleRepository} from "./firestore/firestore-usuario-role.repository";
import {
  FirestoreUsuarioRoleFeedbackRepository,
} from "./firestore/firestore-usuario-role-feedback.repository";
import {FirestoreDispositivoRepository} from "./firestore/firestore-dispositivo.repository";
import {FirestoreEventoRepository} from "./firestore/firestore-evento.repository";
import {FirestoreUsuarioEventoRepository} from "./firestore/firestore-usuario-evento.repository";
import {FirestoreLocalRepository} from "./firestore/firestore-local.repository";
import {
  FirestoreUsuarioLocalFeedbackRepository,
} from "./firestore/firestore-usuario-local-feedback.repository";
import {
  FirestoreUsuarioEventoFeedbackRepository,
} from "./firestore/firestore-usuario-evento-feedback.repository";
import {
  FirestoreUsuarioLocalFavoritoRepository,
} from "./firestore/firestore-usuario-local-favorito.repository";
import {
  FirestoreUsuarioLocalCheckinRepository,
} from "./firestore/firestore-usuario-local-checkin.repository";
import {
  FirestoreRoleTelemetriaRepository,
} from "./firestore/firestore-role-telemetria.repository";
import {
  FirestoreTelemetriaSessaoRepository,
} from "./firestore/firestore-telemetria-sessao.repository";
import {FirestoreRelampagoRepository} from "./firestore/firestore-relampago.repository";
import type {RelampagoRepository} from "./interfaces/relampago.repository";
import type {UsuarioRepository} from "./interfaces/usuario.repository";
import type {ComentarioCurtidaRepository} from "./interfaces/comentario-curtida.repository";
import {
  FirestoreComentarioCurtidaRepository,
} from "./firestore/firestore-comentario-curtida.repository";
import type {RoleRepository} from "./interfaces/role.repository";
import type {UsuarioRoleRepository} from "./interfaces/usuario-role.repository";
import type {
  UsuarioRoleFeedbackRepository,
} from "./interfaces/usuario-role-feedback.repository";
import type {DispositivoRepository} from "./interfaces/dispositivo.repository";
import type {EventoRepository} from "./interfaces/evento.repository";
import type {UsuarioEventoRepository} from "./interfaces/usuario-evento.repository";
import type {LocalRepository} from "./interfaces/local.repository";
import type {
  UsuarioLocalFeedbackRepository,
} from "./interfaces/usuario-local-feedback.repository";
import type {
  UsuarioEventoFeedbackRepository,
} from "./interfaces/usuario-evento-feedback.repository";
import type {
  UsuarioLocalFavoritoRepository,
} from "./interfaces/usuario-local-favorito.repository";
import type {UsuarioLocalCheckinRepository} from "./interfaces/usuario-local-checkin.repository";
import type {RoleTelemetriaRepository} from "./interfaces/role-telemetria.repository";
import type {TelemetriaSessaoRepository} from "./interfaces/telemetria-sessao.repository";
import type {StoryLocalRepository} from "./interfaces/story-local.repository";
import {
  FirestoreStoryLocalRepository,
} from "./firestore/firestore-story-local.repository";
import {
  FirestoreHistoricoOcultoRepository,
} from "./firestore/firestore-historico-oculto.repository";
import type {HistoricoOcultoRepository} from "./interfaces/historico-oculto.repository";
import type {SugestaoLocalRepository} from "./interfaces/sugestao-local.repository";
import {
  FirestoreSugestaoLocalRepository,
} from "./firestore/firestore-sugestao-local.repository";
import type {SugestaoEventoRepository} from "./interfaces/sugestao-evento.repository";
import {
  FirestoreSugestaoEventoRepository,
} from "./firestore/firestore-sugestao-evento.repository";
import type {LeituraFlyerRepository} from "./interfaces/leitura-flyer.repository";
import {
  FirestoreLeituraFlyerRepository,
} from "./firestore/firestore-leitura-flyer.repository";
import type {ContadorDiarioRepository} from "./interfaces/contador-diario.repository";
import {
  FirestoreContadorDiarioRepository,
} from "./firestore/firestore-contador-diario.repository";
import type {AlbumIndiceRepository} from "./interfaces/album-indice.repository";
import {
  FirestoreAlbumIndiceRepository,
} from "./firestore/firestore-album-indice.repository";
import type {SerieEventoRepository} from "./interfaces/serie-evento.repository";
import {
  FirestoreSerieEventoRepository,
} from "./firestore/firestore-serie-evento.repository";
import type {MapasGoogleRepository} from "./interfaces/mapas-google.repository";
import {
  FirestoreMapasGoogleRepository,
} from "./firestore/firestore-mapas-google.repository";
import type {SeguirRepository} from "./interfaces/seguir.repository";
import {FirestoreSeguirRepository} from "./firestore/firestore-seguir.repository";
import type {ConviteEventoRepository} from "./interfaces/convite-evento.repository";
import {
  FirestoreConviteEventoRepository,
} from "./firestore/firestore-convite-evento.repository";
import type {TokenInstagramRepository} from "./interfaces/token-instagram.repository";
import {
  FirestoreTokenInstagramRepository,
} from "./firestore/firestore-token-instagram.repository";
import type {ConquistaRepository} from "./interfaces/conquista.repository";
import {FirestoreConquistaRepository} from "./firestore/firestore-conquista.repository";
import type {PostFotoRepository} from "./interfaces/post-foto.repository";
import {FirestorePostFotoRepository} from "./firestore/firestore-post-foto.repository";
import type {OfertaLocalRepository} from "./interfaces/oferta-local.repository";
import {FirestoreOfertaLocalRepository} from "./firestore/firestore-oferta-local.repository";
import type {UsuarioOfertaCupomRepository} from "./interfaces/usuario-oferta-cupom.repository";
import {
  FirestoreUsuarioOfertaCupomRepository,
} from "./firestore/firestore-usuario-oferta-cupom.repository";

import type {ConversaRepository} from "./interfaces/conversa.repository";
import {FirestoreConversaRepository} from "./firestore/firestore-conversa.repository";
import type {AfiliadoRepository} from "./interfaces/afiliado.repository";
import {FirestoreAfiliadoRepository} from "./firestore/firestore-afiliado.repository";
import type {AtividadeRepository} from "./interfaces/atividade.repository";
import {FirestoreAtividadeRepository} from "./firestore/firestore-atividade.repository";
import type {SugestaoRepository} from "./interfaces/sugestao.repository";
import {FirestoreSugestaoRepository} from "./firestore/firestore-sugestao.repository";
import type {NotificacaoInboxRepository} from "./interfaces/notificacao-inbox.repository";
import {
  FirestoreNotificacaoInboxRepository,
} from "./firestore/firestore-notificacao-inbox.repository";
import type {BloqueioRepository} from "./interfaces/bloqueio.repository";
import {FirestoreBloqueioRepository} from "./firestore/firestore-bloqueio.repository";
import type {DenunciaRepository} from "./interfaces/denuncia.repository";
import {FirestoreDenunciaRepository} from "./firestore/firestore-denuncia.repository";
import type {VinculoMochilinhaRepository} from "./interfaces/vinculo-mochilinha.repository";
import {
  FirestoreVinculoMochilinhaRepository,
} from "./firestore/firestore-vinculo-mochilinha.repository";
import type {ConfigRepository} from "./interfaces/config.repository";
import {FirestoreConfigRepository} from "./firestore/firestore-config.repository";
import type {SosRepository, SosRespostaRepository} from "./interfaces/sos.repository";
import {
  FirestoreSosRepository,
  FirestoreSosRespostaRepository,
} from "./firestore/firestore-sos.repository";
import type {MotoclubeRepository} from "./interfaces/motoclube.repository";
import {FirestoreMotoclubeRepository} from "./firestore/firestore-motoclube.repository";
import {FirestorePedidoEventoRepository} from "./firestore/firestore-pedido-evento.repository";
import {FirestorePedidoDonoRepository} from "./firestore/firestore-pedido-dono.repository";
import type {PedidoDonoRepository} from "./interfaces/pedido-dono.repository";
import type {PresencaComboioRepository} from "./interfaces/presenca-comboio.repository";
import {
  FirestorePresencaComboioRepository,
} from "./firestore/firestore-presenca.repository";

import {
  FirestoreSolicitacaoClubeRepository,
} from "./firestore/firestore-solicitacao-clube.repository";
import {FirestoreClubeChatRepository} from "./firestore/firestore-clube-chat.repository";

export const solicitacaoClubeRepository = new FirestoreSolicitacaoClubeRepository();
export const clubeChatRepository = new FirestoreClubeChatRepository();

export const usuarioRepository: UsuarioRepository =
  new FirestoreUsuarioRepository();

export const roleRepository: RoleRepository = new FirestoreRoleRepository();

export const usuarioRoleRepository: UsuarioRoleRepository =
  new FirestoreUsuarioRoleRepository();

export const usuarioRoleFeedbackRepository: UsuarioRoleFeedbackRepository =
  new FirestoreUsuarioRoleFeedbackRepository();

export const dispositivoRepository: DispositivoRepository =
  new FirestoreDispositivoRepository();

export const eventoRepository: EventoRepository =
  new FirestoreEventoRepository();

export const usuarioEventoRepository: UsuarioEventoRepository =
  new FirestoreUsuarioEventoRepository();

export const localRepository: LocalRepository =
  new FirestoreLocalRepository();

export const usuarioLocalFeedbackRepository: UsuarioLocalFeedbackRepository =
  new FirestoreUsuarioLocalFeedbackRepository();

export const usuarioEventoFeedbackRepository: UsuarioEventoFeedbackRepository =
  new FirestoreUsuarioEventoFeedbackRepository();

export const usuarioLocalFavoritoRepository: UsuarioLocalFavoritoRepository =
  new FirestoreUsuarioLocalFavoritoRepository();

export const usuarioLocalCheckinRepository: UsuarioLocalCheckinRepository =
  new FirestoreUsuarioLocalCheckinRepository();

export const roleTelemetriaRepository: RoleTelemetriaRepository =
  new FirestoreRoleTelemetriaRepository();

export const telemetriaSessaoRepository: TelemetriaSessaoRepository =
  new FirestoreTelemetriaSessaoRepository();

export const storyLocalRepository: StoryLocalRepository =
  new FirestoreStoryLocalRepository();

export const historicoOcultoRepository: HistoricoOcultoRepository =
  new FirestoreHistoricoOcultoRepository();

export const sugestaoLocalRepository: SugestaoLocalRepository =
  new FirestoreSugestaoLocalRepository();

export const sugestaoEventoRepository: SugestaoEventoRepository =
  new FirestoreSugestaoEventoRepository();

export const mapasGoogleRepository: MapasGoogleRepository =
  new FirestoreMapasGoogleRepository();

export const leituraFlyerRepository: LeituraFlyerRepository =
  new FirestoreLeituraFlyerRepository();

export const contadorDiarioRepository: ContadorDiarioRepository =
  new FirestoreContadorDiarioRepository();

export const albumIndiceRepository: AlbumIndiceRepository =
  new FirestoreAlbumIndiceRepository();

export const serieEventoRepository: SerieEventoRepository =
  new FirestoreSerieEventoRepository();

export const seguirRepository: SeguirRepository =
  new FirestoreSeguirRepository();

export const conviteEventoRepository: ConviteEventoRepository =
  new FirestoreConviteEventoRepository();

export const tokenInstagramRepository: TokenInstagramRepository =
  new FirestoreTokenInstagramRepository();

export const conquistaRepository: ConquistaRepository =
  new FirestoreConquistaRepository();

export const postFotoRepository: PostFotoRepository =
  new FirestorePostFotoRepository();

export const ofertaLocalRepository: OfertaLocalRepository =
  new FirestoreOfertaLocalRepository();

export const usuarioOfertaCupomRepository: UsuarioOfertaCupomRepository =
  new FirestoreUsuarioOfertaCupomRepository();

export const conversaRepository: ConversaRepository =
  new FirestoreConversaRepository();

export const afiliadoRepository: AfiliadoRepository =
  new FirestoreAfiliadoRepository();

export const atividadeRepository: AtividadeRepository =
  new FirestoreAtividadeRepository();

export const sugestaoRepository: SugestaoRepository =
  new FirestoreSugestaoRepository();

export const notificacaoInboxRepository: NotificacaoInboxRepository =
  new FirestoreNotificacaoInboxRepository();

export const bloqueioRepository: BloqueioRepository =
  new FirestoreBloqueioRepository();

export const denunciaRepository: DenunciaRepository =
  new FirestoreDenunciaRepository();

/** SPEC 070 — vínculo mochilinha ↔ piloto (`vinculosmochilinha`). */
export const vinculoMochilinhaRepository: VinculoMochilinhaRepository =
  new FirestoreVinculoMochilinhaRepository();

/** SPEC 071 — docs da coleção `config` (roleAoVivo, comboio, sos). */
export const configRepository: ConfigRepository =
  new FirestoreConfigRepository();

/** SPEC 073 — SOS no rolê (`rolessos`, `rolessosresposta`). */
export const sosRepository: SosRepository = new FirestoreSosRepository();

export const sosRespostaRepository: SosRespostaRepository =
  new FirestoreSosRespostaRepository();

/** SPEC 072 — `rolespresenca` e `rolesavaliacao` (comboio). */
/** SPEC 078 — `motoclubes`, `membrosmotoclube`, `convitesmotoclube`. */
export const motoclubeRepository: MotoclubeRepository =
  new FirestoreMotoclubeRepository();

/** Pedidos para entrar em evento fechado / "membros + pedidos". */
export const pedidoEventoRepository = new FirestorePedidoEventoRepository();
export const pedidoDonoRepository: PedidoDonoRepository = new FirestorePedidoDonoRepository();

export const presencaComboioRepository: PresencaComboioRepository =
  new FirestorePresencaComboioRepository();

/** Curtidas de comentário (`comentariocurtida`), de foto e de item do Início. */
export const comentarioCurtidaRepository: ComentarioCurtidaRepository =
  new FirestoreComentarioCurtidaRepository();

/** SPEC 083 — rolê relâmpago (`relampagos`, `relampagosreacoes`, `usuariosposicao`). */
export const relampagoRepository: RelampagoRepository =
  new FirestoreRelampagoRepository();

/** SPEC 084 — Marketplace (anúncios, conversas, salvos, catálogo FIPE). */
export const marketplaceRepository = new FirestoreMarketplaceRepository();
