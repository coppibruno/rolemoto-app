import type { BrasaoMotoclube } from "./motoclube";
/** Resumo de piloto para pilha de avatares / lista completa. */
export type ParticipanteResumo = {
  uid: string;
  apelido: string;
  fotoUrl: string;
  iniciais: string;
  moto: string;
  /** SPEC 078 */
  motoclube?: BrasaoMotoclube | null;
};

export type ParticipantesBloco = {
  total: number;
  destaques: ParticipanteResumo[];
};

export type ParticipantesLista = {
  total: number;
  itens: ParticipanteResumo[];
};

export type TipoAlvoParticipantes = "role" | "evento";
