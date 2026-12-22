import {pontoEstaNoSul, ERRO_LOCALIZACAO_FORA_DO_SUL} from "./regiao-sul";
import type {DadosEnderecoPedido, TipoPedidoDono} from "../types/pedido-dono";
import {TIPOS_PEDIDO_DONO} from "../types/pedido-dono";
import type {PermissaoOrganizador} from "../types/organizador";

/** Regras puras do pedido de dono (SPEC 091 AP6/AP7). */

export const ERRO_TIPO_PEDIDO = "Tipo de pedido inválido";
export const ERRO_JA_TEM_DONO = "Este item já tem dono";
export const ERRO_PEDIDO_PENDENTE = "Você já tem um pedido em análise para este item";
export const ERRO_PEDIDO_SEM_PERMISSAO =
  "Peça a permissão em Publicar no app antes de pedir este item";
export const ERRO_EVENTO_NAO_ADOTAVEL = "Só evento vindo das sugestões pode ter dono por pedido";
export const ERRO_ENDERECO_INVALIDO = "Informe o novo endereço";

export const ehTipoPedidoDono = (valor: unknown): valor is TipoPedidoDono =>
  typeof valor === "string" && (TIPOS_PEDIDO_DONO as readonly string[]).includes(valor);

/** Permissão que cada tipo de pedido exige (Q6). `endereco` exige ser o dono. */
export const permissaoDoPedido = (tipo: TipoPedidoDono): PermissaoOrganizador | null => {
  if (tipo === "local") return "criarLocal";
  if (tipo === "servico") return "criarServico";
  if (tipo === "evento") return "criarEvento";
  return null;
};

type Validado<T> = {ok: true; valor: T} | {ok: false; erro: string};

export const validarDadosEndereco = (bruto: unknown): Validado<DadosEnderecoPedido> => {
  if (!bruto || typeof bruto !== "object") return {ok: false, erro: ERRO_ENDERECO_INVALIDO};
  const o = bruto as Record<string, unknown>;
  const endereco = typeof o.endereco === "string" ? o.endereco.trim() : "";
  if (endereco.length < 3 || endereco.length > 300) {
    return {ok: false, erro: ERRO_ENDERECO_INVALIDO};
  }
  if (typeof o.lat !== "number" || typeof o.lng !== "number") {
    return {ok: false, erro: ERRO_ENDERECO_INVALIDO};
  }
  if (!pontoEstaNoSul(o.lat, o.lng)) {
    return {ok: false, erro: ERRO_LOCALIZACAO_FORA_DO_SUL};
  }
  return {ok: true, valor: {endereco, lat: o.lat, lng: o.lng}};
};

/** Evento pode ganhar dono por pedido: veio da fila de sugestões e ainda não tem. */
export const eventoAceitaPedidoDono = (e: {
  organizadorId: string | null;
  origemSugestao: unknown;
}): boolean => e.organizadorId === null && e.origemSugestao !== null;
