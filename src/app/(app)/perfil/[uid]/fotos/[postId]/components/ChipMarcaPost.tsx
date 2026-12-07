import Link from "next/link";
import type { MarcaPost } from "@/types/post-foto";
import styles from "../post-foto.module.css";

type Props = {
  marca: MarcaPost;
};

const hrefMarca = (marca: MarcaPost): string => {
  if (marca.tipo === "local") return `/locais/${marca.id}`;
  if (marca.tipo === "evento") return `/eventos/${marca.id}`;
  return `/motoclubes/id/${marca.id}`;
};

const ICONE: Record<MarcaPost["tipo"], string> = {
  local: "location_on",
  evento: "event",
  motoclube: "shield",
};

export const ChipMarcaPost = ({ marca }: Props) => (
  <Link href={hrefMarca(marca)} className={styles.chip}>
    <span className="material-symbols-outlined" aria-hidden>
      {ICONE[marca.tipo]}
    </span>
    <span className={styles.chipNome}>@{marca.nome}</span>
  </Link>
);
