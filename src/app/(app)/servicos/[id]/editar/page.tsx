import { TelaEditarNegocio } from "../../../locais/[id]/editar/TelaEditarNegocio";

type Props = {
  params: Promise<{ id: string }>;
};

const EditarServicoPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaEditarNegocio id={id} tipo="servico" />
    </main>
  );
};

export default EditarServicoPage;
