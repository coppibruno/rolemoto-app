import { TelaResumoRole } from "./TelaResumoRole";

type Props = { params: Promise<{ id: string }> };

const ResumoRolePage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaResumoRole roleId={id} />
    </main>
  );
};

export default ResumoRolePage;
