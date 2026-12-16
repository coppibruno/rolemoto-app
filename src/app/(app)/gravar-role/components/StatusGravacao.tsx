import styles from "@/components/telemetria/telemetria.module.css";

type Props = {
  label: string;
  hint: string;
  gravando?: boolean;
  /** SPEC 088: ícone no lugar do GPS (pausado). */
  icone?: string;
};

export const StatusGravacao = ({ label, hint, gravando, icone = "my_location" }: Props) => {
  return (
    <div className={styles.statusEsquerda}>
      <div className={styles.iconeGps}>
        <span className="material-symbols-outlined">{icone}</span>
        {gravando ? <span className={styles.ping} aria-hidden /> : null}
      </div>
      <div className={styles.statusTextos}>
        <div className={styles.badgeStatus}>
          <span className={styles.pontoStatus} aria-hidden />
          {label}
        </div>
        <span className={styles.statusHint}>{hint}</span>
      </div>
    </div>
  );
};
