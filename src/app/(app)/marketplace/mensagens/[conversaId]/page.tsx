import { TelaChatMarketplace } from "../../components/TelaChatMarketplace";

type Props = { params: Promise<{ conversaId: string }> };

const ChatMarketplacePage = async ({ params }: Props) => {
  const { conversaId } = await params;
  return (
    <main>
      <TelaChatMarketplace conversaId={decodeURIComponent(conversaId ?? "").trim()} />
    </main>
  );
};

export default ChatMarketplacePage;
