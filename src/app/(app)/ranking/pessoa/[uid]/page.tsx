import { TelaPessoaRodou } from "../../components/TelaPessoaRodou";

type Props = { params: Promise<{ uid: string }> };

const PessoaPage = async ({ params }: Props) => {
  const { uid } = await params;
  return (
    <main>
      <TelaPessoaRodou uid={decodeURIComponent(uid ?? "").trim()} />
    </main>
  );
};

export default PessoaPage;
