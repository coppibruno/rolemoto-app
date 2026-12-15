import { TelaAnuncio } from "../components/TelaAnuncio";

type Props = { params: Promise<{ id: string }> };

const AnuncioPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaAnuncio anuncioId={decodeURIComponent(id ?? "").trim()} />
    </main>
  );
};

export default AnuncioPage;
