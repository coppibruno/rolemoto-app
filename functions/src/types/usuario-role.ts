/** Vínculo usuário ↔ rolê (coleção `usersrole`). Datas em ISO. */
export interface UsuarioRole {
  id: string;
  usuarioId: string;
  roleId: string;
  criadorId: string;
  aceito: boolean;
  notificar: boolean;
  /** SPEC 076 — consentimento para gravar e compartilhar a posição quando o rolê começar. */
  compartilharLocalizacao: boolean;
  compartilharLocalizacaoEm: string | null;
  createdAt: string;
  updatedAt: string;
  aceitoEm: string | null;
  recusadoEm: string | null;
}

export type UsuarioRoleCreate = {
  usuarioId: string;
  roleId: string;
  criadorId: string;
  /** Rolê aberto nasce aceito, fora da fila. */
  aceito: boolean;
};

export type UsuarioRoleNotificar = {
  notificar: boolean;
};

export type UsuarioRoleDecisao = {
  decisao: "aceitar" | "recusar";
};
