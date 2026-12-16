import { api } from "@/lib/api";
import type { AlbumEventoPublico, EventoDetalhe, ImpulsionamentoEvento } from "@/types/evento";

export type PedidoEventoItem = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  moto: string;
  motoclube: { sigla: string; brasaoUrl: string } | null;
  pedidoEm: string;
};

export const eventoDetalheService = {
  pedidos: (id: string) =>
    api<{ itens: PedidoEventoItem[] }>(`/eventos/${encodeURIComponent(id)}/pedidos`),

  decidirPedido: (id: string, uid: string, decisao: "aceitar" | "recusar") =>
    api<{ decisao: string }>(
      `/eventos/${encodeURIComponent(id)}/pedidos/${encodeURIComponent(uid)}`,
      { method: "PATCH", body: JSON.stringify({ decisao }) },
    ),

  buscar: (id: string) =>
    api<EventoDetalhe>(`/eventos/${encodeURIComponent(id)}`),

  impulsionar: (id: string, dados: { inicio: string; fim: string }) =>
    api<{ impulsionamento: ImpulsionamentoEvento | null }>(
      `/eventos/${encodeURIComponent(id)}/impulsionamento`,
      { method: "PUT", body: JSON.stringify(dados) },
    ),

  encerrarDestaque: (id: string) =>
    api<void>(`/eventos/${encodeURIComponent(id)}/impulsionamento`, { method: "DELETE" }),

  excluir: (id: string) =>
    api<void>(`/eventos/${encodeURIComponent(id)}`, { method: "DELETE" }),

  ajustar: (
    id: string,
    dados: {
      titulo: string;
      informacoes: string;
      dataHoraAbertura: string;
      dataHoraEncerramento: string;
    },
  ) =>
    api<EventoDetalhe>(`/eventos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(dados),
    }),

  definirFotografo: (id: string, usuarioId: string) =>
    api<{ fotografoId: string }>(`/eventos/${encodeURIComponent(id)}/fotografo`, {
      method: "POST",
      body: JSON.stringify({ usuarioId }),
    }),

  removerFotografo: (id: string) =>
    api<void>(`/eventos/${encodeURIComponent(id)}/fotografo`, { method: "DELETE" }),

  adicionarAlbum: (id: string, url: string) =>
    api<{ album: AlbumEventoPublico; notificou: boolean }>(
      `/eventos/${encodeURIComponent(id)}/albuns`,
      {
        method: "POST",
        body: JSON.stringify({ url }),
      },
    ),

  removerAlbum: (id: string, albumId: string) =>
    api<void>(
      `/eventos/${encodeURIComponent(id)}/albuns/${encodeURIComponent(albumId)}`,
      { method: "DELETE" },
    ),
};
