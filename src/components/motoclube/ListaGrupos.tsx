import Link from "next/link";
import type { MotoclubeUsuario } from "@/types/motoclube";
import { urlClube } from "@/lib/motoclube";
import styles from "./motoclube.module.css";

/** SPEC 086 — Grupos do perfil, em lista menor (o Motoclube segue em destaque). */
export const ListaGrupos = ({ grupos }: { grupos: MotoclubeUsuario[] }) => {
  if (grupos.length === 0) return null;
  return (
    <section aria-label="Grupos">
      <h3 className={styles.grupoTitulo}>Grupos</h3>
      <ul className={styles.grupos}>
        {grupos.map((g) => (
          <li key={g.id}>
            <Link href={urlClube(g.slug)} className={styles.grupoItem}>
              {g.brasaoUrl ? (
                <img src={g.brasaoUrl} alt="" className={styles.grupoBrasao} referrerPolicy="no-referrer" />
              ) : (
                <span className="material-symbols-outlined" aria-hidden>
                  groups
                </span>
              )}
              {g.nome}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
