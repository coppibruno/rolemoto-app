type Janela = {
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
};

const TZ = "America/Sao_Paulo";

/**
 * SPEC 092 AM2 — mesma regra do servidor: com encerramento vale o encerramento;
 * sem ele, o evento vale até o fim do dia da abertura (23:59 em São Paulo).
 */
export const fimDoEventoMs = (evento: Janela): number => {
  if (evento.dataHoraEncerramento) {
    const fim = Date.parse(evento.dataHoraEncerramento);
    if (Number.isFinite(fim)) return fim;
  }
  const abertura = new Date(evento.dataHoraAbertura);
  if (!Number.isFinite(abertura.getTime())) return Number.NaN;
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(abertura);
  // Brasil sem horário de verão desde 2019: UTC-3 fixo.
  return Date.parse(`${ymd}T23:59:59.999-03:00`);
};

export const eventoEncerrado = (evento: Janela, agora: number = Date.now()): boolean => {
  const fim = fimDoEventoMs(evento);
  return Number.isFinite(fim) && fim < agora;
};
