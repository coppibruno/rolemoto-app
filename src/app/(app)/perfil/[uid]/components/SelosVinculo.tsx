import Link from "next/link";
import { textoSeloVinculo } from "@/lib/mochilinha";
import type { VinculoPublico } from "@/types/vinculo-mochilinha";
import styles from "../perfil-publico.module.css";

type Props = {
  vinculos: VinculoPublico[];
};

/** SPEC 070 — "Esposa de @fulano · mochilinha" / "Piloto de @fulana". Só vínculo aceito. */
export const SelosVinculo = ({ vinculos }: Props) => (
  <ul className={styles.selosVinculo} aria-label="Vínculo de mochilinha">
    {vinculos.map((vinculo) => (
      <li key={`${vinculo.papel}-${vinculo.parceiro.uid}`}>
        <Link href={`/perfil/${vinculo.parceiro.uid}`} className={styles.seloVinculo}>
          <span className="material-symbols-outlined" aria-hidden>
            favorite
          </span>
          {textoSeloVinculo(vinculo)}
        </Link>
      </li>
    ))}
  </ul>
);
