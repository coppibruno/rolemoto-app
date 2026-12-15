import { Suspense } from "react";
import { TelaChatClube } from "../../components/TelaChatClube";

type Props = { params: Promise<{ clubeId: string }> };

const ChatClubePage = async ({ params }: Props) => {
  const { clubeId } = await params;
  return (
    <main>
      <Suspense fallback={null}>
        <TelaChatClube clubeId={decodeURIComponent(clubeId ?? "").trim()} />
      </Suspense>
    </main>
  );
};

export default ChatClubePage;
