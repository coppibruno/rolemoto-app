import { TelaComboio } from "./components/TelaComboio";

type Props = { params: Promise<{ id: string }> };

const ComboioPage = async ({ params }: Props) => {
  const { id } = await params;
  return (
    <main>
      <TelaComboio roleId={id} />
    </main>
  );
};

export default ComboioPage;
