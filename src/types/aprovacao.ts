import type { Pilotagem } from "./user";
import type { AcessoRole, RitmoRole } from "./role";
import type { UsuarioRole } from "./usuario-role";
import type { TipoConta, VinculoPublico } from "./vinculo-mochilinha";

export type StatusAprovacao = "pendente" | "aceito";

export type UsuarioResumoSolicitacao = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  moto: string;
  pilotagem: Pilotagem;
  cidade: string;
  rolesRodados: number;
  /** SPEC 070. Ausente = piloto. */
  tipoConta?: TipoConta;
  /** SPEC 070 — vínculos `ativo`, para o selo curto. */
  vinculos?: VinculoPublico[];
};

export type RoleResumoSolicitacao = {
  id: string;
  titulo: string;
  ritmo: RitmoRole;
  dataHoraSaida: string;
  confirmados: number;
  acesso: AcessoRole;
};

export type SolicitacaoLider = {
  id: string;
  participacao: UsuarioRole;
  usuario: UsuarioResumoSolicitacao;
  role: RoleResumoSolicitacao;
  divergenciaRitmo: boolean;
};

export type ResumoAprovacoes = {
  pendentes: number;
  aceitos: number;
  rolesComPendentes: number;
  rolesComAceitos: number;
};

export type FilaAprovacoes = {
  resumo: ResumoAprovacoes;
  itens: SolicitacaoLider[];
};

export type DecisaoPiloto = "aceitar" | "recusar";
