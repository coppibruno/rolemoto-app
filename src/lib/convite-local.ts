import type { CategoriaCatalogo, HorarioDiaLocal } from "@/types/local";
import { origemConvite } from "./origem-convite";

export type DadosConviteLocal = {
  id: string;
  nome: string;
  endereco: string;
  categoria: CategoriaCatalogo;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
};

export const urlConviteLocal = (id: string): string =>
  `${origemConvite()}/l/${id}`;
