import type { Metadata } from "next";
import { formatarPreco } from "@/lib/marketplace/formato";
import { TelaAnuncioPublico } from "./TelaAnuncioPublico";
import { obterAnuncioPublico } from "./servico";

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { id } = await params;
  const dados = await obterAnuncioPublico(id);
  if (dados.indisponivel) {
    return { title: "Anúncio indisponível · Rolê Moto", robots: { index: false, follow: false } };
  }
  const { anuncio } = dados;
  const titulo = `${anuncio.titulo} · ${formatarPreco(anuncio.preco)}`;
  const descricao = `${anuncio.cidade}/${anuncio.uf} · Marketplace do Rolemoto`;
  return {
    title: `${titulo} · Rolê Moto`,
    description: descricao,
    openGraph: {
      title: titulo,
      description: descricao,
      url: `/m/${id}`,
      images: anuncio.fotos[0] ? [{ url: anuncio.fotos[0].url }] : undefined,
      locale: "pt_BR",
      type: "website",
    },
  };
};

const AnuncioPublicoPage = async ({ params }: Props) => {
  const { id } = await params;
  const dados = await obterAnuncioPublico(id);
  return (
    <main>
      <TelaAnuncioPublico id={id} dados={dados} />
    </main>
  );
};

export default AnuncioPublicoPage;
