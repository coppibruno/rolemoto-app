import { cache } from "react";
import { functionsApiUrl } from "@/lib/firebase";

export type AnuncioPublico =
  | { indisponivel: true }
  | {
      indisponivel: false;
      anuncio: {
        id: string;
        titulo: string;
        preco: number;
        estado: "ativo" | "reservado" | "vendido";
        categoria: string;
        cidade: string;
        uf: string;
        descricao: string;
        fotos: { url: string }[];
        negociavel: boolean;
        aceitaTroca: boolean;
        enviaBrasil: boolean;
        condicao: string | null;
        moto: { marcaNome: string; modeloNome: string; ano: number; km: number } | null;
      };
      vendedor: { nome: string; fotoUrl: string };
    };

/** SPEC 084 (E3) — dados mínimos do anúncio, sem uid nem contato do vendedor. */
export const obterAnuncioPublico = cache(async (id: string): Promise<AnuncioPublico> => {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return { indisponivel: true };
  try {
    const res = await fetch(`${functionsApiUrl}/publico/marketplace/${id}`, {
      next: { revalidate: 60, tags: [`anuncio-publico-${id}`] },
    });
    if (!res.ok) return { indisponivel: true };
    return (await res.json()) as AnuncioPublico;
  } catch {
    return { indisponivel: true };
  }
});
