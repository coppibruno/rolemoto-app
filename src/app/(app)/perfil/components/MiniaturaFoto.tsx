import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { hrefPost, type ItemGradePost } from "@/types/post-foto";
import { formatarDataMeta } from "../formatar-data-historico";
import { SeloCarrossel } from "@/app/(app)/components/SeloCarrossel";
import styles from "../fotos-perfil.module.css";

type Props = {
  autorUid: string;
  item: ItemGradePost;
};

export const MiniaturaFoto = ({ autorUid, item }: Props) => (
  <li>
    <Link
      href={hrefPost(autorUid, item.id)}
      className={styles.miniatura}
      aria-label={`Foto de ${formatarDataMeta(item.createdAt)}`}
    >
      <Foto src={item.fotoUrl} tamanho="mini" alt="" loading="lazy" decoding="async" />
      <SeloCarrossel total={item.totalFotos} />
    </Link>
  </li>
);
