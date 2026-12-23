import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import type { BrasaoMotoclube as Brasao } from "@/types/motoclube";
import { urlClube } from "@/lib/motoclube";
import styles from "./motoclube.module.css";

type Props = {
  motoclube: Brasao | null | undefined;
  /** `link` leva à página do clube; dentro de outro link use `false`. */
  link?: boolean;
  tamanho?: "p" | "m" | "g";
};

/**
 * SPEC 078 — brasão pequeno ao lado do nome (busca, `/pilotos`, seguidores,
 * participantes, autor no feed e stories). Não vai em comentários nem mensagens.
 */
export const BrasaoMotoclube = ({ motoclube, link = false, tamanho = "p" }: Props) => {
  if (!motoclube?.brasaoUrl) return null;
  const img = (
    <Foto
      src={motoclube.brasaoUrl}
      tamanho="mini"
      alt={motoclube.sigla}
      title={motoclube.sigla}
      className={`${styles.brasao} ${styles[`brasao_${tamanho}`]}`}
      referrerPolicy="no-referrer"
    />
  );
  if (!link) return img;
  return (
    <Link href={urlClube(motoclube.slug)} className={styles.brasaoLink} aria-label={`Motoclube ${motoclube.sigla}`}>
      {img}
    </Link>
  );
};
