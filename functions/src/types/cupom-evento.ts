/** Cupom do evento como o cliente vê (SPEC 089). */
export type CupomEventoCliente = {
  titulo: string;
  tipo: "preco" | "percentual" | "brinde";
  valor: number | null;
  /** Só para quem confirmou presença, a partir do dia do evento. */
  codigo: string | null;
  regra: string | null;
  valeDe: string;
  valeAte: string;
};

export type CupomEventoResumo = Pick<CupomEventoCliente, "titulo">;
