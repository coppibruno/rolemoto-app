import { TelaTelemetriasDoRole } from "./components/TelaTelemetriasDoRole";

type Props = { params: Promise<{ id: string }> };

const TelemetriasDoRolePage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaTelemetriasDoRole roleId={id} />
    </main>
  );
};

export default TelemetriasDoRolePage;
