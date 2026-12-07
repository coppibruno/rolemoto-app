import styles from "./carrossel-fotos.module.css";

/** Ícone de "várias fotos" no canto da miniatura (grade do perfil e do clube). */
export const SeloCarrossel = ({ total }: { total: number | undefined }) =>
  total && total > 1 ? (
    <span className={styles.seloGrade} aria-label={`${total} fotos`} role="img">
      <span className="material-symbols-outlined" aria-hidden>
        filter_none
      </span>
    </span>
  ) : null;
