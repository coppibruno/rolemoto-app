import type { OrganizadorPublico } from "@/types/organizador";
import styles from "./organizador.module.css";

type Props = {
  organizador: OrganizadorPublico | null | undefined;
};

/** SPEC 080 — tag do organizador aprovado no perfil. */
export const TagOrganizador = ({ organizador }: Props) => {
  if (!organizador) return null;
  return (
    <>
      <span className={styles.tag} title={organizador.empresa}>
        <span className="material-symbols-outlined" aria-hidden>
          storefront
        </span>
        Organizador · {organizador.empresa}
      </span>
      {organizador.fotografo ? (
        <span className={styles.tag}>
          <span className="material-symbols-outlined" aria-hidden>
            photo_camera
          </span>
          Fotógrafo
        </span>
      ) : null}
    </>
  );
};
