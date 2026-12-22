/** Subset de push que entra na caixa in-app (SPEC 068). Sem `mensagem` nem `story_local`. */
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
  | "comentario_atividade"
  | "resposta_comentario"
  | "curtida_comentario"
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

export type NotificacaoInbox = {
  id: string;
  usuarioId: string;
  tipo: TipoNotificacaoInbox;
  title: string;
  body: string;
  url: string;
  lida: boolean;
  atorUid: string | null;
  roleId: string;
  localId: string;
  eventoId: string;
  createdAt: string;
};

export type NotificacaoInboxCreate = {
  usuarioId: string;
  tipo: TipoNotificacaoInbox;
  title: string;
  body: string;
  url: string;
  atorUid: string | null;
  roleId: string;
  localId: string;
  eventoId: string;
};

export type NotificacaoInboxItem = {
  id: string;
  tipo: TipoNotificacaoInbox;
  title: string;
  body: string;
  url: string;
  lida: boolean;
  createdAt: string;
  ator: {uid: string; nome: string; fotoUrl: string} | null;
};

export type PaginaNotificacoes =
  | {
    ok: true;
    itens: NotificacaoInbox[];
    proximoCursor: string | null;
  }
  | {ok: false};

export const LIMITE_PAGINA_NOTIFICACOES = 30;
