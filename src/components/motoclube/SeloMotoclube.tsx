import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import type { MotoclubeUsuario } from "@/types/motoclube";
import { rotuloPapel, urlClube } from "@/lib/motoclube";
import styles from "./motoclube.module.css";

type Props = {
  motoclube: MotoclubeUsuario;
};

/** SPEC 078 — selo grande no perfil: brasão, nome do clube e cargo (ou "Líder"). */
export const SeloMotoclube = ({ motoclube }: Props) => (
  <Link href={urlClube(motoclube.slug)} className={styles.selo} aria-label={`Membro do ${motoclube.nome}`}>
    {motoclube.brasaoUrl ? (
      <Foto src={motoclube.brasaoUrl} tamanho="mini" alt="" className={styles.seloBrasao} referrerPolicy="no-referrer" />
    ) : (
      <span className={`material-symbols-outlined ${styles.seloBrasaoVazio}`} aria-hidden>
        shield
      </span>
    )}
    <span className={styles.seloTextos}>
      <span className={styles.seloNome}>{motoclube.nome}</span>
      <span className={styles.seloPapel}>
        {motoclube.sigla} · {rotuloPapel(motoclube.papel, motoclube.cargo)}
      </span>
    </span>
    <span className={`material-symbols-outlined ${styles.seloSeta}`} aria-hidden>
      chevron_right
    </span>
  </Link>
);
