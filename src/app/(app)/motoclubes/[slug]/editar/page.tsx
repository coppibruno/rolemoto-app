import { TelaEditarClube } from "../../components/TelaEditarClube";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const Page = async ({ params }: Props) => {
  const { slug } = await params;
  return (
    <main>
      <TelaEditarClube slug={decodeURIComponent(slug ?? "").trim()} />
    </main>
  );
};

export default Page;
