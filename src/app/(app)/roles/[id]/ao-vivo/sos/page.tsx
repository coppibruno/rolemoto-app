import { TelaEnviarSos } from "./components/TelaEnviarSos";

type Props = { params: Promise<{ id: string }> };

const EnviarSosPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaEnviarSos roleId={id} />
    </main>
  );
};

export default EnviarSosPage;
