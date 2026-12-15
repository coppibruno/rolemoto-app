import { TelaFormAnuncio } from "../../components/TelaFormAnuncio";

type Props = { params: Promise<{ id: string }> };

const EditarAnuncioPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaFormAnuncio anuncioId={decodeURIComponent(id ?? "").trim()} />
    </main>
  );
};

export default EditarAnuncioPage;
