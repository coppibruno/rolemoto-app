import Link from "next/link";
import { CTA_BALCAO } from "../constants";
import styles from "../ofertas.module.css";

type Props = {
  localId: string;
  tipo?: "local" | "servico";
};

/** SPEC 091 AP7 — Balcão e "Editar" lado a lado para o dono. */
export const LinkBalcao = ({ localId, tipo = "local" }: Props) => (
  <>
    <Link href={`/locais/${localId}/balcao`} className={styles.linkBalcao}>
      <span className="material-symbols-outlined" aria-hidden>
        storefront
      </span>
      {CTA_BALCAO}
    </Link>
    <Link
      href={`/${tipo === "servico" ? "servicos" : "locais"}/${localId}/editar`}
      className={styles.linkBalcao}
    >
      <span className="material-symbols-outlined" aria-hidden>
        edit
      </span>
      Editar
    </Link>
  </>
);
