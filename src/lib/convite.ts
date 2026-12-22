import { origemConvite } from "./origem-convite";

export type DadosConvite = {
  id: string;
  titulo: string;
  dataHoraSaida: string;
  localSaidaEndereco: string;
  localSaidaNome?: string;
  /** Rolê fechado: o texto não leva hora nem ponto de encontro. */
  saidaOculta?: boolean;
};

export const urlConvite = (id: string): string => `${origemConvite()}/r/${id}`;
