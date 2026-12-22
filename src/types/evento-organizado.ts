import type { TipoEvento } from "./evento";

/** SPEC 091 AP12 — uma linha de "Meus eventos". */
export type ItemEventoOrganizado = {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  fotoCapaUrl: string;
  localNome: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  cancelada: boolean;
  inscritos: number;
  serieId: string | null;
  semanal: boolean;
};

export type EventosOrganizados = {
  proximos: ItemEventoOrganizado[];
  semanais: ItemEventoOrganizado[];
  passados: ItemEventoOrganizado[];
};
