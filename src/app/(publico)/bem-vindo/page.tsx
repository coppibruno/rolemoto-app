import type { Metadata } from "next";
import { TelaLanding } from "./components/TelaLanding";
import { DESCRICAO_PAGINA, TITULO_PAGINA, URL_SITE } from "./constants";

/**
 * Landing pública. Servida na raiz `/` para quem não tem sessão (ver
 * `src/middleware.ts`); o endereço canônico é a raiz, nunca `/bem-vindo`.
 */
export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  title: TITULO_PAGINA,
  description: DESCRICAO_PAGINA,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITULO_PAGINA,
    description: DESCRICAO_PAGINA,
    url: "/",
    siteName: "Rolê Moto",
    images: [{ url: "/landing/evento.webp", width: 540, height: 1090 }],
    locale: "pt_BR",
    type: "website",
  },
  robots: { index: true, follow: true },
};

const LandingPage = () => <TelaLanding />;

export default LandingPage;
