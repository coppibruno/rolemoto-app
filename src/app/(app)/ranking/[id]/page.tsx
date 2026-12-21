import { TelaPlacar } from "../components/TelaPlacar";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ clube?: string | string[] }>;
};

const PlacarPage = async ({ params, searchParams }: Props) => {
  const { id } = await params;
  const { clube } = await searchParams;
  const clubeId = typeof clube === "string" ? clube.trim() : "";
  return (
    <main>
      <TelaPlacar
        conquistaId={typeof id === "string" ? id.trim() : ""}
        clubeId={clubeId || undefined}
      />
    </main>
  );
};

export default PlacarPage;
