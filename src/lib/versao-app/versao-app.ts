export type PlataformaLoja = "android" | "ios";

export type VersoesPlataforma = {
  /** Última versão publicada na loja. Suba só depois da loja aprovar. */
  ultima: string;
  /** Abaixo disto o app bloqueia até atualizar (versão que quebra algo importante). */
  minima: string;
};

/**
 * Versões dos apps nas lojas, comparadas com `App.getInfo().version`
 * (Android `versionName`, iOS `CFBundleShortVersionString`).
 */
export const VERSOES_APP: Record<PlataformaLoja, VersoesPlataforma> = {
  android: { ultima: "1.0.14", minima: "1.0.0" },
  ios: { ultima: "1.0.5", minima: "1.0.0" },
};

export const URL_PLAY_STORE =
  "https://play.google.com/store/apps/details?id=br.com.rolemoto.app";
export const URL_APP_STORE =
  process.env.NEXT_PUBLIC_URL_APP_STORE ??
  "https://apps.apple.com/br/app/rol%C3%AA-moto/id6823710414";

export const urlLoja = (plataforma: PlataformaLoja): string =>
  plataforma === "ios" ? URL_APP_STORE : URL_PLAY_STORE;

const partes = (versao: string): number[] | null => {
  const limpa = versao.trim().split(/[-+\s]/)[0];
  if (!/^\d+(\.\d+)*$/.test(limpa)) return null;
  return limpa.split(".").map(Number);
};

/** −1, 0 ou 1 como `a` comparado a `b` (`1.0` = `1.0.0`). `null` se inválida. */
export const compararVersoes = (a: string, b: string): number | null => {
  const pa = partes(a);
  const pb = partes(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
};

export type SituacaoVersao = "em_dia" | "desatualizada" | "obrigatoria";

/** Versão que não dá para ler nunca bloqueia: fica "em dia". */
export const situacaoVersao = (
  instalada: string,
  versoes: VersoesPlataforma,
): SituacaoVersao => {
  const contraMinima = compararVersoes(instalada, versoes.minima);
  if (contraMinima === null) return "em_dia";
  if (contraMinima < 0) return "obrigatoria";
  return (compararVersoes(instalada, versoes.ultima) ?? 0) < 0 ? "desatualizada" : "em_dia";
};
