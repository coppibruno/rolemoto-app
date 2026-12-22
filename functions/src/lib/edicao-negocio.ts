import type {LocalPublicacao} from "../types/local";

/**
 * SPEC 091 AP7 (Q30) — o que o dono pode mudar no próprio negócio.
 * Admin muda tudo. Dono: nome no máximo 1 vez por mês; endereço e coordenada
 * só por pedido ao admin.
 */

export const DIAS_ENTRE_MUDANCAS_DE_NOME = 30;
export const ERRO_NOME_RECENTE = "O nome só pode mudar uma vez por mês";
export const ERRO_ENDERECO_SO_POR_PEDIDO =
  "Endereço e localização só mudam por pedido à equipe";

const DIA_MS = 24 * 60 * 60 * 1000;
const TOLERANCIA_COORD = 1e-6;

export type ResultadoEdicao =
  | {ok: true; nomeMudou: boolean}
  | {ok: false; erro: string};

export const avaliarEdicaoDoDono = (
  atual: {nome: string; endereco: string; lat: number; lng: number; nomeAlteradoEm?: string | null},
  novo: Pick<LocalPublicacao, "nome" | "endereco" | "lat" | "lng">,
  ehAdmin: boolean,
  agora: Date,
): ResultadoEdicao => {
  const nomeMudou = novo.nome.trim() !== atual.nome.trim();
  if (ehAdmin) return {ok: true, nomeMudou};
  const moveu =
    novo.endereco.trim() !== atual.endereco.trim() ||
    Math.abs(novo.lat - atual.lat) > TOLERANCIA_COORD ||
    Math.abs(novo.lng - atual.lng) > TOLERANCIA_COORD;
  if (moveu) return {ok: false, erro: ERRO_ENDERECO_SO_POR_PEDIDO};
  if (nomeMudou && atual.nomeAlteradoEm) {
    const desde = agora.getTime() - Date.parse(atual.nomeAlteradoEm);
    if (Number.isFinite(desde) && desde < DIAS_ENTRE_MUDANCAS_DE_NOME * DIA_MS) {
      return {ok: false, erro: ERRO_NOME_RECENTE};
    }
  }
  return {ok: true, nomeMudou};
};
