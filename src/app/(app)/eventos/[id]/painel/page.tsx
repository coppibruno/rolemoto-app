import { TelaPainelEvento } from "./components/TelaPainelEvento";

type Props = {
  params: Promise<{ id: string }>;
};

const PainelEventoPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaPainelEvento id={id} />
    </main>
  );
};

export default PainelEventoPage;
