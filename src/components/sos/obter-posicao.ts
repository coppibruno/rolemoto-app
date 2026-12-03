import { TIMEOUT_POSICAO_MS } from "./constants";

export type PosicaoAtual = { lat: number; lng: number; precisaoM: number };

/**
 * `getCurrentPosition` no envio. Falha ou demora = `null`: o servidor tenta a última
 * presença do comboio (SPEC 072) e, sem nada, o alerta vai "sem localização".
 */
export const obterPosicaoAtual = (): Promise<PosicaoAtual | null> =>
  new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    let terminou = false;
    const fim = (valor: PosicaoAtual | null) => {
      if (terminou) return;
      terminou = true;
      resolve(valor);
    };
    const id = window.setTimeout(() => fim(null), TIMEOUT_POSICAO_MS + 1000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(id);
        fim({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precisaoM: Math.round(pos.coords.accuracy),
        });
      },
      () => {
        window.clearTimeout(id);
        fim(null);
      },
      { enableHighAccuracy: true, timeout: TIMEOUT_POSICAO_MS, maximumAge: 30 * 1000 },
    );
  });
