import Link from "next/link";
import type { EventoDetalhe } from "@/types/evento";
import styles from "../evento-detalhe.module.css";

type Props = { evento: EventoDetalhe };

/**
 * SPEC 091 AP12 item 6 — quem gerencia o evento vê esta barra no topo e não
 * vê "Inscreva-se" (o criador não se inscreve no próprio evento).
 */
export const BarraVoceOrganiza = ({ evento }: Props) => {
  if (!evento.possoGerenciar) return null;
  const id = encodeURIComponent(evento.id);
  return (
    <nav className={styles.barraOrganiza} aria-label="Você organiza este evento">
      <span className={styles.barraOrganizaRotulo}>Você organiza</span>
      {!evento.serieId && !evento.cancelada ? (
        <Link href={`/eventos/${id}/editar`} className={styles.barraOrganizaLink}>
          <span className="material-symbols-outlined" aria-hidden>
            edit
          </span>
          Editar
        </Link>
      ) : null}
      <Link href={`/eventos/${id}/painel`} className={styles.barraOrganizaLink}>
        <span className="material-symbols-outlined" aria-hidden>
          bar_chart
        </span>
        Painel
      </Link>
      {!evento.cancelada ? (
        <Link href={`/eventos/${id}/convidar`} className={styles.barraOrganizaLink}>
          <span className="material-symbols-outlined" aria-hidden>
            person_add
          </span>
          Convidar
        </Link>
      ) : null}
    </nav>
  );
};
