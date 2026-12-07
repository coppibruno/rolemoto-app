import { TelaConvidar } from "../../components/TelaConvidar";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  return (
    <main>
      <TelaConvidar slug={decodeURIComponent(slug ?? "").trim()} />
    </main>
  );
};

export default Page;
