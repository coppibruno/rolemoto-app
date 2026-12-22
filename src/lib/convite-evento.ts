import { origemConvite } from "./origem-convite";

export type DadosConviteEvento = {
  id: string;
  titulo: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  localNome?: string;
  localEndereco: string;
  /** Evento restrito: o texto e a arte não mostram hora nem lugar. */
  oculto?: boolean;
};

export const urlConviteEvento = (id: string): string =>
  `${origemConvite()}/e/${id}`;
