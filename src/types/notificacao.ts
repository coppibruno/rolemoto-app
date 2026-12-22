export type TipoNotificacaoInbox =
  | "pedido_vaga"
  | "entrada_role"
  | "aceite_vaga"
  | "lembrete_role"
  | "lembrete_evento"
  | "cancelamento_role"
  | "evento_alterado"
  | "role_ao_vivo"
  | "comboio_afastado"
  | "novo_seguidor"
  | "convite_evento"
  | "album_evento"
  | "comentario_foto"
  | "resposta_comentario"
  | "curtida_comentario"
  | "comentario_atividade"
  | "vinculo_mochilinha"
  | "convite_motoclube"
  | "role_motoclube"
  | "evento_motoclube"
  | "pedido_evento"
  | "resposta_evento"
  | "sos"
  | "sos_resposta"
  | "organizador"
  | "story_compartilhado"
  | "relampago_marcado"
  | "relampago_perto"
  | "relampago_cheguei"
  | "marketplace_aprovado"
  | "marketplace_recusado"
  | "marketplace_expirando"
  | "marketplace_analise_admin"
  | "clube_aviso"
  | "clube_solicitacao"
  | "clube_solicitacao_aprovada";

export type AtorNotificacao = {
  uid: string;
  nome: string;
  fotoUrl: string;
};

export type NotificacaoInboxItem = {
  id: string;
  tipo: TipoNotificacaoInbox;
  title: string;
  body: string;
  url: string;
  lida: boolean;
  createdAt: string;
  ator: AtorNotificacao | null;
};

export type PaginaNotificacoes = {
  itens: NotificacaoInboxItem[];
  nextCursor: string | null;
};

export type NaoLidasNotificacoes = {
  total: number;
};
