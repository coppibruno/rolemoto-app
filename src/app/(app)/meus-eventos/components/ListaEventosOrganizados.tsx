import Link from "next/link";
import { formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import type { ItemEventoOrganizado } from "@/types/evento-organizado";
import styles from "../meus-eventos.module.css";

type Props = {
  titulo: string;
  itens: ItemEventoOrganizado[];
};

/** Reusado pela pílula "Organizo" da Agenda (SPEC 091 AP9/AP12). */
export const ListaEventosOrganizados = ({ titulo, itens }: Props) => {
  if (itens.length === 0) return null;
  return (
    <section className={styles.secao} aria-label={titulo}>
      <h2 className={styles.secaoTitulo}>{titulo}</h2>
      <ul className={styles.lista}>
        {itens.map((item) => {
          const id = encodeURIComponent(item.id);
          return (
            <li key={item.id} className={styles.cartao}>
              <Link href={`/eventos/${id}`} className={styles.cartaoTopo}>
                <span className={styles.nomeLinha}>
                  <span className={styles.nome}>{item.titulo}</span>
                  {item.cancelada ? <span className={styles.seloCancelado}>Cancelado</span> : null}
                  {item.semanal ? <span className={styles.seloSemanal}>Toda semana</span> : null}
                </span>
                <span className={styles.meta}>
                  {formatarPeriodoEvento(item.dataHoraAbertura, item.dataHoraEncerramento)}
                </span>
                <span className={styles.meta}>
                  {item.inscritos} {item.inscritos === 1 ? "inscrito" : "inscritos"}
                </span>
              </Link>
              <Link href={`/eventos/${id}/painel`} className={styles.painel}>
                <span className="material-symbols-outlined" aria-hidden>
                  bar_chart
                </span>
                Ver painel
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
