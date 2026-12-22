/** SPEC 092 AM5 — mensagens separadas para cada falha do GPS. */
export const MSG_GPS_TIMEOUT = "Demorou para achar o sinal. Tente de novo.";
export const MSG_GPS_NEGADO = "Autorize a localização";
export const MSG_GPS_OUTRO = "Não deu para usar o GPS. Busque o endereço.";

/** Opções do `getCurrentPosition`: aceita uma posição de até 2 min e espera até 20 s. */
export const OPCOES_GPS = {
  enableHighAccuracy: false,
  timeout: 20_000,
  maximumAge: 120_000,
} as const;

export const mensagemErroGps = (erro: unknown): string => {
  const code = (erro as { code?: number } | null)?.code;
  if (code === 3) return MSG_GPS_TIMEOUT;
  if (code === 1) return MSG_GPS_NEGADO;
  return MSG_GPS_OUTRO;
};

const lerUmaVez = (opcoes: PositionOptions): Promise<GeolocationPosition> =>
  new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("indisponivel"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, opcoes);
  });

/**
 * Posição para preencher um campo (cidade, endereço). Se a primeira leitura falhar por sinal
 * (não por permissão), tenta mais uma vez pelo GPS preciso antes de incomodar a pessoa.
 */
export const obterPosicao = async (): Promise<GeolocationPosition> => {
  try {
    return await lerUmaVez({ ...OPCOES_GPS });
  } catch (erro) {
    const code = (erro as { code?: number } | null)?.code;
    if (code !== 2 && code !== 3) throw erro;
    return lerUmaVez({ ...OPCOES_GPS, enableHighAccuracy: true });
  }
};
