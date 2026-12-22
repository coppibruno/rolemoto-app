import type { TipoNotificacaoInbox } from "@/types/notificacao";

export const COPY = {
  titulo: "Notificações",
  marcarTodas: "Marcar todas",
  empty: "Tudo em dia por aqui.",
  emptyBotao: "Ver rolês",
  erro: "Não foi possível carregar as notificações.",
  tentar: "Tentar de novo",
} as const;

export const iconeDoTipo = (tipo: TipoNotificacaoInbox): string => {
  switch (tipo) {
    case "pedido_vaga":
    case "entrada_role":
    case "aceite_vaga":
    case "lembrete_role":
    case "cancelamento_role":
      return "two_wheeler";
    case "role_ao_vivo":
      return "sensors";
    case "comboio_afastado":
      return "groups";
    case "lembrete_evento":
    case "evento_alterado":
    case "convite_evento":
    case "album_evento":
      return "event";
    case "novo_seguidor":
      return "person_add";
    case "comentario_foto":
    case "comentario_atividade":
    case "resposta_comentario":
      return "chat_bubble";
    case "curtida_comentario":
      return "favorite";
    case "vinculo_mochilinha":
      return "favorite";
    case "convite_motoclube":
      return "shield";
    case "role_motoclube":
      return "two_wheeler";
    case "evento_motoclube":
      return "flag";
    case "clube_aviso":
      return "campaign";
    case "clube_solicitacao":
    case "clube_solicitacao_aprovada":
      return "how_to_reg";
    case "pedido_evento":
      return "how_to_reg";
    case "resposta_evento":
      return "event_available";
    case "relampago_marcado":
    case "relampago_perto":
    case "relampago_cheguei":
      return "bolt";
    case "sos":
      return "sos";
    case "sos_resposta":
      return "directions_run";
    case "story_compartilhado":
      return "auto_stories";
    case "organizador":
      return "storefront";
    case "marketplace_aprovado":
    case "marketplace_recusado":
    case "marketplace_expirando":
    case "marketplace_analise_admin":
      return "storefront";
    default:
      return "notifications";
  }
};
