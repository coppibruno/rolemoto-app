import { TelaDetalheLocal } from "@/app/(app)/locais/[id]/components/TelaDetalheLocal";

type Props = {
  params: Promise<{ id: string }>;
};

/** SPEC 075 SV7. Mesmo detalhe de local (galeria, horários, mapas, ofertas, avaliação). */
const ServicoDetalhePage = async ({ params }: Props) => {
  const { id } = await params;
  return <TelaDetalheLocal id={id} tipo="servico" />;
};

export default ServicoDetalhePage;
