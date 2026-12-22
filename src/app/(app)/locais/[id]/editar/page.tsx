import { TelaEditarNegocio } from "./TelaEditarNegocio";

type Props = {
  params: Promise<{ id: string }>;
};

const EditarLocalPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaEditarNegocio id={id} tipo="local" />
    </main>
  );
};

export default EditarLocalPage;
