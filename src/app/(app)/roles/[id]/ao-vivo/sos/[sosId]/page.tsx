import { TelaAlertaSos } from "../components/TelaAlertaSos";

type Props = { params: Promise<{ id: string; sosId: string }> };

const AlertaSosPage = async ({ params }: Props) => {
  const { id, sosId } = await params;
  return (
    <main>
      <TelaAlertaSos roleId={id} sosId={sosId} />
    </main>
  );
};

export default AlertaSosPage;
