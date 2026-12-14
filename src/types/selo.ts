import type { CategoriaLocal } from "./local";

export type SeloPublico = {
  localId: string;
  nome: string;
  categoria: CategoriaLocal;
  /** Carimbo do passaporte Rota Biker: número do monumento. */
  rotaBikerNumero?: number;
};
