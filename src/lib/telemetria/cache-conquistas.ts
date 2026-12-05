import { Preferences } from "@capacitor/preferences";
import { api } from "@/lib/api";
import type { ConquistaCatalogo } from "@/types/conquista";

const KEY_CATALOGO = "rolemoto.conquistas.catalogo";

const itemValido = (valor: unknown): valor is ConquistaCatalogo => {
  if (!valor || typeof valor !== "object") return false;
  const o = valor as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.nome === "string" &&
    Number.isFinite(o.lat) &&
    Number.isFinite(o.lng) &&
    Number.isFinite(o.raioMetros)
  );
};

/** Só o que o `GET /conquistas` devolve; nenhuma velocidade de ninguém. */
const limpar = (itens: unknown): ConquistaCatalogo[] =>
  (Array.isArray(itens) ? itens : []).filter(itemValido).flatMap((c): ConquistaCatalogo[] => {
    const base = { id: c.id, nome: c.nome, lat: c.lat, lng: c.lng, raioMetros: c.raioMetros };
    if (c.tipo !== "trecho") return [{ ...base, tipo: "pino" }];
    // Trecho sem B não serve: o aparelho não tem como medir (SPEC 077 §7).
    if (!Number.isFinite(c.latFim) || !Number.isFinite(c.lngFim)) return [];
    return [
      {
        ...base,
        tipo: "trecho",
        latFim: c.latFim,
        lngFim: c.lngFim,
        ...(Number.isFinite(c.duracaoMaxSegundos)
          ? { duracaoMaxSegundos: c.duracaoMaxSegundos }
          : {}),
      },
    ];
  });

/**
 * Baixa o catálogo ativo se houver rede. Falha mantém o cache anterior.
 * `true` se o cache foi renovado.
 */
export const atualizarCacheConquistas = async (): Promise<boolean> => {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  try {
    const { itens } = await api<{ itens: unknown }>("/conquistas?tipos=pino,trecho");
    await Preferences.set({ key: KEY_CATALOGO, value: JSON.stringify(limpar(itens)) });
    return true;
  } catch {
    /* sem rede ou sem sessão: a serra usa o que já está salvo */
    return false;
  }
};

export const lerCacheConquistas = async (): Promise<ConquistaCatalogo[]> => {
  try {
    const { value } = await Preferences.get({ key: KEY_CATALOGO });
    return value ? limpar(JSON.parse(value)) : [];
  } catch {
    return [];
  }
};
