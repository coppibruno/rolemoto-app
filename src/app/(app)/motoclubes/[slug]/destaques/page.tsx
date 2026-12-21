import { TelaDestaquesClube } from "../../components/TelaDestaquesClube";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const DestaquesPage = async ({ params }: Props) => {
  const { slug } = await params;
  return (
    <main>
      <TelaDestaquesClube slug={decodeURIComponent(slug ?? "").trim()} />
    </main>
  );
};

export default DestaquesPage;
