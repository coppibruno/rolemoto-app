import { TelaRoleAoVivo } from "./components/TelaRoleAoVivo";

type Props = { params: Promise<{ id: string }> };

const RoleAoVivoPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaRoleAoVivo roleId={id} />
    </main>
  );
};

export default RoleAoVivoPage;
