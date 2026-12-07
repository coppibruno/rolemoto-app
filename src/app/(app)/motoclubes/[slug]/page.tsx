import { TelaClube } from "../components/TelaClube";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const ClubePage = async ({ params }: Props) => {
  const { slug } = await params;
  return (
    <main>
      <TelaClube slug={decodeURIComponent(slug ?? "").trim()} />
    </main>
  );
};

export default ClubePage;
