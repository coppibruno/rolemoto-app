import { TelaEditarEvento } from "./components/TelaEditarEvento";

type Props = {
  params: Promise<{ id: string }>;
};

const EditarEventoPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaEditarEvento id={id} />
    </main>
  );
};

export default EditarEventoPage;
