import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO } from "@/lib/cookie-sessao";

/**
 * Raiz `/`: sem o cookie de sessão (visitante, Google), mostra a landing
 * pública renderizada no servidor; com ele, segue para o app (Início).
 * O endereço continua `/` nos dois casos.
 */
export const middleware = (req: NextRequest) => {
  if (req.cookies.get(COOKIE_SESSAO)?.value) return NextResponse.next();
  return NextResponse.rewrite(new URL("/bem-vindo", req.url));
};

export const config = {
  matcher: "/",
};
