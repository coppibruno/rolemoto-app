import type {AgregadoCheckinUsuario, CheckinsPorCategoria} from "../types/checkin-local";
import type {CategoriaLocal} from "../types/local";
import {CATEGORIAS_LOCAL} from "../types/local";
import type {SeloPublico} from "../types/selo";

export const categoriasZeradas = (): CheckinsPorCategoria => {
  const base = {} as CheckinsPorCategoria;
  for (const categoria of CATEGORIAS_LOCAL) {
    base[categoria] = 0;
  }
  return base;
};

export const agregadoCheckinVazio = (): AgregadoCheckinUsuario => ({
  locaisVisitadosUnicos: 0,
  locaisVisitadosIds: [],
  checkinsPorCategoria: categoriasZeradas(),
  selos: [],
});

export const isSeloPublico = (valor: unknown): valor is SeloPublico => {
  if (!valor || typeof valor !== "object") {
    return false;
  }
  const bruto = valor as Record<string, unknown>;
  return (
    typeof bruto.localId === "string" &&
    bruto.localId.length > 0 &&
    typeof bruto.nome === "string" &&
    bruto.nome.trim().length > 0 &&
    typeof bruto.categoria === "string" &&
    (CATEGORIAS_LOCAL as string[]).includes(bruto.categoria)
  );
};

/** Número do monumento só vale se for inteiro positivo. */
export const numeroRotaBikerValido = (valor: unknown): number | null =>
  typeof valor === "number" && Number.isInteger(valor) && valor > 0 && valor < 1000 ?
    valor :
    null;

export const normalizarSelos = (valor: unknown): SeloPublico[] => {
  if (!Array.isArray(valor)) {
    return [];
  }
  return valor.filter(isSeloPublico).map((item) => {
    const numero = numeroRotaBikerValido((item as {rotaBikerNumero?: unknown}).rotaBikerNumero);
    return {
      localId: item.localId,
      nome: item.nome.trim(),
      categoria: item.categoria,
      ...(numero ? {rotaBikerNumero: numero} : {}),
    };
  });
};

export const paraSeloDoLocal = (
  localId: string,
  nome: string,
  categoria: CategoriaLocal,
  rotaBikerNumero?: number | null,
): SeloPublico => {
  const numero = numeroRotaBikerValido(rotaBikerNumero);
  return {
    localId,
    nome: nome.trim(),
    categoria,
    ...(numero ? {rotaBikerNumero: numero} : {}),
  };
};

export const aplicarCheckinUnico = (
  atual: AgregadoCheckinUsuario,
  localId: string,
  nome: string,
  categoria: CategoriaLocal,
  rotaBikerNumero?: number | null,
): AgregadoCheckinUsuario => {
  const selo = paraSeloDoLocal(localId, nome, categoria, rotaBikerNumero);
  const jaVisitou = atual.locaisVisitadosIds.includes(localId);
  const existente = atual.selos.find((item) => item.localId === localId);
  // Selo antigo de um ponto que depois virou Rota Biker ganha o número do carimbo.
  const virouCarimbo = Boolean(existente && selo.rotaBikerNumero && !existente.rotaBikerNumero);
  if (jaVisitou && existente && !virouCarimbo) {
    return atual;
  }

  const selos = [
    selo,
    ...atual.selos.filter((item) => item.localId !== localId),
  ];

  if (jaVisitou) {
    return {...atual, selos};
  }

  const checkinsPorCategoria = {
    ...atual.checkinsPorCategoria,
    [categoria]: (atual.checkinsPorCategoria[categoria] ?? 0) + 1,
  };
  const locaisVisitadosIds = [...atual.locaisVisitadosIds, localId];
  return {
    locaisVisitadosUnicos: locaisVisitadosIds.length,
    locaisVisitadosIds,
    checkinsPorCategoria,
    selos,
  };
};
