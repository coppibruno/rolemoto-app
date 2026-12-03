export type UsuarioRole = {
  id: string;
  usuarioId: string;
  roleId: string;
  criadorId: string;
  aceito: boolean;
  notificar: boolean;
  /** SPEC 076 */
  compartilharLocalizacao?: boolean;
  compartilharLocalizacaoEm?: string | null;
  createdAt: string;
  updatedAt: string;
  aceitoEm: string | null;
  recusadoEm: string | null;
};
