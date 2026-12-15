import { api } from "@/lib/api";
import type {
  Anuncio,
  Categoria,
  ConversaMarketplace,
  DetalheAnuncio,
  EnvioAnuncio,
  EstadoAnuncio,
  ItemFilaAdmin,
  MarcaMoto,
  MensagemMarketplace,
  ModeloMoto,
  PaginaVitrine,
} from "@/types/marketplace";

const id = (valor: string) => encodeURIComponent(valor);
const json = (method: string, corpo?: unknown): RequestInit => ({
  method,
  ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
});

/** SPEC 084 — rotas `/marketplace/*`. */
export const marketplaceService = {
  categorias: () => api<{ categorias: Categoria[] }>("/marketplace/categorias"),
  marcas: () => api<{ marcas: MarcaMoto[] }>("/marketplace/marcas"),
  modelos: (marcaId: string, q: string) =>
    api<{ modelos: ModeloMoto[] }>(
      `/marketplace/marcas/${id(marcaId)}/modelos?q=${encodeURIComponent(q)}`,
    ),

  vitrine: (query: string) => api<PaginaVitrine>(`/marketplace/anuncios?${query}`),
  detalhe: (anuncioId: string) => api<DetalheAnuncio>(`/marketplace/anuncios/${id(anuncioId)}`),
  criar: (dados: EnvioAnuncio) =>
    api<{ anuncio: Anuncio }>("/marketplace/anuncios", json("POST", dados)),
  editar: (anuncioId: string, dados: EnvioAnuncio) =>
    api<{ anuncio: Anuncio }>(`/marketplace/anuncios/${id(anuncioId)}`, json("PATCH", dados)),
  mudarEstado: (anuncioId: string, estado: EstadoAnuncio, vendidoPara?: string) =>
    api<{ anuncio: Anuncio }>(
      `/marketplace/anuncios/${id(anuncioId)}/estado`,
      json("POST", { estado, ...(vendidoPara ? { vendidoPara } : {}) }),
    ),
  renovar: (anuncioId: string) =>
    api<{ anuncio: Anuncio }>(`/marketplace/anuncios/${id(anuncioId)}/renovar`, json("POST")),
  apagar: (anuncioId: string) =>
    api<void>(`/marketplace/anuncios/${id(anuncioId)}`, json("DELETE")),
  salvar: (anuncioId: string, salvo: boolean) =>
    api<{ salvo: boolean }>(
      `/marketplace/anuncios/${id(anuncioId)}/salvar`,
      json(salvo ? "POST" : "DELETE"),
    ),
  meusAnuncios: (estado?: EstadoAnuncio) =>
    api<{ anuncios: Anuncio[] }>(`/marketplace/meus-anuncios${estado ? `?estado=${estado}` : ""}`),
  salvos: () =>
    api<{ anuncios: Anuncio[]; foraDoAr: number }>("/marketplace/salvos"),

  interesse: (anuncioId: string, texto: string) =>
    api<{ conversaId: string; nova: boolean }>(
      `/marketplace/anuncios/${id(anuncioId)}/interesse`,
      json("POST", { texto }),
    ),
  conversas: (aba: "comprando" | "vendendo", cursor: string | null = null) =>
    api<{ conversas: ConversaMarketplace[]; proximoCursor: string | null }>(
      `/marketplace/conversas?aba=${aba}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),
  conversa: (conversaId: string) =>
    api<{ conversa: ConversaMarketplace }>(`/marketplace/conversas/${id(conversaId)}`),
  mensagens: (conversaId: string, opcoes: { cursor?: string | null; depois?: string | null } = {}) => {
    const p = new URLSearchParams();
    if (opcoes.cursor) p.set("cursor", opcoes.cursor);
    if (opcoes.depois) p.set("depois", opcoes.depois);
    const qs = p.toString();
    return api<{
      mensagens: MensagemMarketplace[];
      proximoCursor: string | null;
      anuncio: ConversaMarketplace["anuncio"];
    }>(`/marketplace/conversas/${id(conversaId)}/mensagens${qs ? `?${qs}` : ""}`);
  },
  enviar: (conversaId: string, conteudo: { texto?: string; foto?: { url: string; path: string } }) =>
    api<{ mensagem: MensagemMarketplace }>(
      `/marketplace/conversas/${id(conversaId)}/mensagens`,
      json("POST", conteudo),
    ),
  apagarConversa: (conversaId: string) =>
    api<void>(`/marketplace/conversas/${id(conversaId)}`, json("DELETE")),
  bloquear: (conversaId: string) =>
    api<{ bloqueada: boolean }>(`/marketplace/conversas/${id(conversaId)}/bloquear`, json("POST")),
  naoLidas: () => api<{ total: number }>("/marketplace/nao-lidas"),

  fila: () => api<{ itens: ItemFilaAdmin[] }>("/admin/marketplace/fila"),
  decidir: (
    anuncioId: string,
    decisao: "aprovar" | "recusar" | "manter" | "tirar_do_ar",
    motivo = "",
    categoria?: string,
  ) =>
    api<{ anuncio: Anuncio }>(
      `/admin/marketplace/${id(anuncioId)}/decisao`,
      json("POST", { decisao, motivo, ...(categoria ? { categoria } : {}) }),
    ),
};
