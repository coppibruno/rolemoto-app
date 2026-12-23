import { api } from "@/lib/api";
import { avisarEntradaNoRole } from "@/lib/eventos-participacao";
import type { RoleDetalhe, UsuarioRole } from "@/types/role";

/** Pedidos em voo por rolê: a tela remontada reaproveita o que já saiu. */
const emVoo = new Map<string, Promise<UsuarioRole>>();

const solicitar = (roleId: string): Promise<UsuarioRole> => {
  const atual = emVoo.get(roleId);
  if (atual) return atual;
  const pedido = api<UsuarioRole>(`/roles/${roleId}/participacao`, { method: "POST" })
    .then((resposta) => {
      avisarEntradaNoRole();
      return resposta;
    })
    .finally(() => emVoo.delete(roleId));
  emVoo.set(roleId, pedido);
  return pedido;
};

/** Quanto tempo a tela seguinte ainda reconhece o pedido feito no toque. */
const VALIDADE_TOQUE_MS = 10_000;
const doToque = new Map<string, { pedido: Promise<UsuarioRole>; em: number }>();

export const participacaoService = {
  buscarDetalhe: (roleId: string) => api<RoleDetalhe>(`/roles/${roleId}`),

  solicitar,

  /**
   * Grava a entrada no próprio toque em Entrar/Pedir vaga. Antes ela só saía
   * depois de `/participar` carregar: quem mudava de tela rápido ficava de fora
   * do rolê sem saber. A falha é tratada por `/participar`, que tenta de novo.
   */
  entrarNoToque: (roleId: string): void => {
    const pedido = solicitar(roleId);
    pedido.catch(() => undefined);
    doToque.set(roleId, { pedido, em: Date.now() });
  },

  pedidoDoToque: (roleId: string): Promise<UsuarioRole> | null => {
    const toque = doToque.get(roleId);
    if (!toque) return null;
    if (Date.now() - toque.em <= VALIDADE_TOQUE_MS) return toque.pedido;
    doToque.delete(roleId);
    return null;
  },

  atualizarNotificar: (roleId: string, notificar: boolean) =>
    api<UsuarioRole>(`/roles/${roleId}/participacao`, {
      method: "PATCH",
      body: JSON.stringify({ notificar }),
    }),

  cancelar: (roleId: string) => {
    doToque.delete(roleId);
    return api<void>(`/roles/${roleId}/participacao`, { method: "DELETE" });
  },
};
