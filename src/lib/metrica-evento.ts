import { api } from "./api";
import { functionsApiUrl } from "./firebase";
import type { TipoMetricaEvento } from "@/types/painel-evento";

/**
 * SPEC 091 AP13 (Q26) — contagem do painel do organizador.
 * Logado: a API conta 1 por pessoa, tipo e dia. Sem login: o navegador manda no
 * máximo 1 por tipo e dia (identificador no localStorage); é aproximado e a
 * tela do painel avisa. Nunca atrapalha o fluxo: falha em silêncio.
 */

const CHAVE_ANONIMO = "rolemoto.metrica.anonimo";

const hoje = (): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const idAnonimo = (): string => {
  try {
    let id = localStorage.getItem(CHAVE_ANONIMO);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(CHAVE_ANONIMO, id);
    }
    return id;
  } catch {
    return "";
  }
};

export const registrarMetricaEvento = (
  eventoId: string,
  tipo: TipoMetricaEvento,
  logado: boolean,
): void => {
  if (typeof window === "undefined") return;
  if (logado) {
    void api(`/eventos/${encodeURIComponent(eventoId)}/metrica`, {
      method: "POST",
      body: JSON.stringify({ tipo }),
      keepalive: true,
    }).catch(() => undefined);
    return;
  }
  const marca = `rolemoto.metrica.${hoje()}.${eventoId}.${tipo}`;
  try {
    if (localStorage.getItem(marca)) return;
    localStorage.setItem(marca, "1");
  } catch {
    // sem localStorage: conta mesmo assim (aproximado)
  }
  void fetch(`${functionsApiUrl}/publico/eventos/${encodeURIComponent(eventoId)}/metrica`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tipo, anonimo: idAnonimo() }),
    keepalive: true,
  }).catch(() => undefined);
};
