import { TelaPostFoto } from "./components/TelaPostFoto";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ uid: string; postId: string }>;
  searchParams: Promise<{ comentarios?: string }>;
};

const PostFotoPage = async ({ params, searchParams }: Props) => {
  const { uid, postId } = await params;
  const { comentarios } = await searchParams;

  return (
    <main>
      <TelaPostFoto
        autorUid={uid.trim()}
        postId={postId.trim()}
        abrirComentarios={comentarios === "1"}
      />
    </main>
  );
};

export default PostFotoPage;
