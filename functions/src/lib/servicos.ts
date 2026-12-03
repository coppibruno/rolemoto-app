import {haversineKm} from "./geo";
import {ERRO_LOCALIZACAO_FORA_DO_SUL, pontoEstaNoSul} from "./regiao-sul";
import {ehServico, isCategoriaServico} from "./tipo-local";
import type {CategoriaServico, Local} from "../types/local";

/**
 * SPEC 075 SV2 — leitura de `GET /servicos`, sem Firestore.
 * Sem lat/lng a lista vai por nome; com eles, por distância.
 */

export type QueryServicos = {
  categoria: CategoriaServico | null;
  q: string;
  origem: {lat: number; lng: number} | null;
  /** SPEC 076 — raio da aba Serviços do Explorar. Ausente = sem limite. */
  raioKm?: 25 | 50 | 100;
};

const LIMITE_BUSCA = 80;

const primeiro = (valor: unknown): string | undefined => {
  const bruto = Array.isArray(valor) ? valor[0] : valor;
  return typeof bruto === "string" ? bruto : undefined;
};

export const lerQueryServicos = (
  query: Record<string, unknown>,
): {ok: true; query: QueryServicos} | {ok: false; erro: string} => {
  const categoriaBruta = (primeiro(query.categoria) ?? "").trim();
  let categoria: CategoriaServico | null = null;
  if (categoriaBruta) {
    if (!isCategoriaServico(categoriaBruta)) {
      return {ok: false, erro: "categoria inválida"};
    }
    categoria = categoriaBruta;
  }

  const q = (primeiro(query.q) ?? "").trim().slice(0, LIMITE_BUSCA);

  const latTxt = (primeiro(query.lat) ?? "").trim();
  const lngTxt = (primeiro(query.lng) ?? "").trim();
  if (!latTxt && !lngTxt) {
    return {ok: true, query: {categoria, q, origem: null}};
  }
  const lat = Number(latTxt);
  const lng = Number(lngTxt);
  if (
    !latTxt || !lngTxt ||
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < -90 || lat > 90 || lng < -180 || lng > 180
  ) {
    return {ok: false, erro: "lat e lng são obrigatórios"};
  }
  const raio = Number((primeiro(query.raioKm) ?? "").trim());
  const raioKm = raio === 25 || raio === 50 || raio === 100 ? raio : undefined;
  return {ok: true, query: {categoria, q, origem: {lat, lng}, raioKm}};
};

const normalizar = (valor: string): string =>
  valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

export type ServicoComDistancia<T> = T & {distanciaKm: number | null};

/** Só `tipo = servico`; filtra categoria e texto e ordena. */
export const filtrarServicos = <T extends Local>(
  itens: T[],
  query: QueryServicos,
): ServicoComDistancia<T>[] => {
  const termo = normalizar(query.q);
  const saida: ServicoComDistancia<T>[] = [];
  for (const item of itens) {
    if (!ehServico(item)) {
      continue;
    }
    if (query.categoria && item.categoria !== query.categoria) {
      continue;
    }
    if (
      termo &&
      !normalizar(item.nome).includes(termo) &&
      !normalizar(item.endereco).includes(termo)
    ) {
      continue;
    }
    const distanciaKm = query.origem ?
      Math.round(haversineKm(query.origem.lat, query.origem.lng, item.lat, item.lng) * 10) / 10 :
      null;
    if (
      query.raioKm !== undefined &&
      distanciaKm !== null &&
      distanciaKm > query.raioKm
    ) {
      continue;
    }
    saida.push({...item, distanciaKm});
  }
  saida.sort((a, b) => {
    if (a.distanciaKm !== null && b.distanciaKm !== null && a.distanciaKm !== b.distanciaKm) {
      return a.distanciaKm - b.distanciaKm;
    }
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
  return saida;
};

export type SugestaoServicoBody = {
  nome: string;
  endereco: string;
  lat: number;
  lng: number;
  categoria: CategoriaServico;
  linkMaps: string;
  observacao: string;
};

const LIMITE_OBSERVACAO = 500;

const linkHttp = (valor: string): boolean => {
  if (valor.length > 500) {
    return false;
  }
  try {
    const url = new URL(valor);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

/** Body de `POST /servicos/sugestoes`. Horário e foto o admin completa na fila. */
export const validarSugestaoServico = (
  body: unknown,
  dentroDaRegiao: (lat: number, lng: number) => boolean = pontoEstaNoSul,
): {ok: true; dados: SugestaoServicoBody} | {ok: false; erro: string} => {
  if (!body || typeof body !== "object") {
    return {ok: false, erro: "nome é obrigatório"};
  }
  const bruto = body as Record<string, unknown>;
  const nome = typeof bruto.nome === "string" ? bruto.nome.trim() : "";
  if (nome.length < 3 || nome.length > 80) {
    return {ok: false, erro: "nome é obrigatório"};
  }
  const endereco = typeof bruto.endereco === "string" ? bruto.endereco.trim() : "";
  if (endereco.length < 3 || endereco.length > 300) {
    return {ok: false, erro: "endereco inválido"};
  }
  const {lat, lng} = bruto;
  if (
    typeof lat !== "number" || typeof lng !== "number" ||
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    lat < -90 || lat > 90 || lng < -180 || lng > 180
  ) {
    return {ok: false, erro: "local inválido"};
  }
  if (!dentroDaRegiao(lat, lng)) {
    return {ok: false, erro: ERRO_LOCALIZACAO_FORA_DO_SUL};
  }
  if (!isCategoriaServico(bruto.categoria)) {
    return {ok: false, erro: "categoria inválida"};
  }
  let linkMaps = "";
  if (bruto.linkMaps !== undefined && bruto.linkMaps !== null) {
    if (typeof bruto.linkMaps !== "string") {
      return {ok: false, erro: "linkMaps inválido"};
    }
    linkMaps = bruto.linkMaps.trim();
    if (linkMaps && !linkHttp(linkMaps)) {
      return {ok: false, erro: "linkMaps inválido"};
    }
  }
  let observacao = "";
  if (bruto.observacao !== undefined && bruto.observacao !== null) {
    if (typeof bruto.observacao !== "string") {
      return {ok: false, erro: "observacao inválida"};
    }
    observacao = bruto.observacao.trim();
    if (observacao.length > LIMITE_OBSERVACAO) {
      return {ok: false, erro: "observacao inválida"};
    }
  }
  return {
    ok: true,
    dados: {nome, endereco, lat, lng, categoria: bruto.categoria, linkMaps, observacao},
  };
};
