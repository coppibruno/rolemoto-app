/** Teto mensal de buscas no Places (Text Search). Ajustável por env. */
export const LIMITE_PADRAO_BUSCAS_MES = 4_000;

export type EstadoCotaBusca = {periodo: string; buscas: number};

export type ReservaBusca = {
  estado: EstadoCotaBusca;
  /** False quando o mês já está no teto: usa o Nominatim. */
  permitido: boolean;
  gravar: boolean;
};

export const limiteBuscasMes = (bruto: string | undefined): number => {
  const n = Number(bruto);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : LIMITE_PADRAO_BUSCAS_MES;
};

/** Mês diferente zera antes de incrementar. No teto não incrementa. */
export const aplicarReservaBusca = (
  atual: EstadoCotaBusca | null,
  periodoCorrente: string,
  limite: number,
): ReservaBusca => {
  const buscasAtuais =
    atual != null && atual.periodo === periodoCorrente ? atual.buscas : 0;
  if (buscasAtuais >= limite) {
    return {
      estado: {periodo: periodoCorrente, buscas: buscasAtuais},
      permitido: false,
      gravar: false,
    };
  }
  return {
    estado: {periodo: periodoCorrente, buscas: buscasAtuais + 1},
    permitido: true,
    gravar: true,
  };
};
