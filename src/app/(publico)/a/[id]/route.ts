import { NextResponse, type NextRequest } from "next/server";
import { functionsApiUrl } from "@/lib/firebase";

/**
 * SPEC 091 AP14 — `/a/<albumId>`: soma 1 abertura do álbum (robôs que se identificam não
 * somam, a API decide pelo User-Agent original) e redireciona para o link externo.
 * Álbum desconhecido volta para a lista de fotos.
 */
export const GET = async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const { id } = await params;
  const destinoErro = new URL("/feed?aba=fotos", req.url);
  try {
    const resposta = await fetch(
      `${functionsApiUrl}/publico/albuns/${encodeURIComponent(id)}/abrir`,
      {
        method: "POST",
        headers: { "x-ua-original": req.headers.get("user-agent") ?? "" },
        cache: "no-store",
      },
    );
    if (!resposta.ok) return NextResponse.redirect(destinoErro, 302);
    const { url } = (await resposta.json()) as { url?: string };
    if (!url || !/^https:\/\//i.test(url)) return NextResponse.redirect(destinoErro, 302);
    const redirecionar = NextResponse.redirect(url, 302);
    redirecionar.headers.set("X-Robots-Tag", "noindex");
    return redirecionar;
  } catch {
    return NextResponse.redirect(destinoErro, 302);
  }
};
