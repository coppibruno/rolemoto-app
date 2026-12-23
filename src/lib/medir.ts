import * as Sentry from "@sentry/nextjs";

/** SPEC 095 PF10 — tempos que a pessoa sente. */
export type Medida =
  | "abertura"
  | "troca_tela"
  | "previa_compartilhar"
  | "finalizar_passeio"
  /** PF9 (1): etapas de "Onde já rodei": mapa, trajetos, desenho, envio. */
  | "onde_ja_rodei";

const MAX_MS = 10 * 60 * 1000;

/**
 * Caminho sem nada que identifique alguém: o valor de cada parâmetro da rota
 * (id, apelido, slug) vira `:nome`.
 */
export const telaSemIds = (
  pathname: string,
  params: Record<string, string | string[] | undefined> | null,
): string => {
  const nomes = new Map<string, string>();
  for (const [nome, valor] of Object.entries(params ?? {})) {
    for (const v of Array.isArray(valor) ? valor : [valor]) if (v) nomes.set(v, nome);
  }
  const partes = pathname.split("/").map((parte) => {
    const nome = nomes.get(parte);
    return nome ? `:${nome}` : parte;
  });
  return partes.join("/") || "/";
};

/**
 * Registra uma duração. `detalhe` é só rótulo fixo (tela sem id, tipo de
 * imagem): nunca localização, nome, e-mail ou conteúdo. Também sai em
 * `performance.measure`, para ler no mesmo roteiro com o celular na USB.
 */
export const medir = (medida: Medida, ms: number, detalhe = ""): void => {
  if (!Number.isFinite(ms) || ms < 0 || ms > MAX_MS) return;
  try {
    performance.measure(`rolemoto.${medida}${detalhe ? `:${detalhe}` : ""}`, {
      start: Math.max(0, performance.now() - ms),
      duration: ms,
    });
    Sentry.metrics.distribution(`rolemoto.${medida}`, Math.round(ms), {
      unit: "millisecond",
      ...(detalhe ? { attributes: { detalhe } } : {}),
    });
  } catch {
    /* medir nunca atrapalha o uso */
  }
};

/** Mede uma promessa e devolve o mesmo resultado. Falha não conta. */
export const medindo = async <T>(medida: Medida, detalhe: string, promessa: Promise<T>): Promise<T> => {
  const inicio = performance.now();
  const valor = await promessa;
  medir(medida, performance.now() - inicio, detalhe);
  return valor;
};
