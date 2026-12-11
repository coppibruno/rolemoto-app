import { api } from "@/lib/api";
import type { Afiliado, AfiliadoConta } from "@/types/afiliado";

export const afiliadosService = {
  listar: async (): Promise<Afiliado[]> =>
    (await api<{ itens: Afiliado[] }>("/afiliados")).itens ?? [],

  contas: async (codigo: string): Promise<AfiliadoConta[]> =>
    (await api<{ itens: AfiliadoConta[] }>(`/afiliados/${encodeURIComponent(codigo)}/contas`))
      .itens ?? [],

  criar: (codigo: string, nome: string) =>
    api<Afiliado>("/afiliados", {
      method: "POST",
      body: JSON.stringify({ codigo, nome }),
    }),
};
