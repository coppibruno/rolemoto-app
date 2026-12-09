import { INTRO_SUBTITULO, INTRO_TITULO } from "../constants";
import styles from "../criar-evento.module.css";

type Props = {
  /** Sigla do clube quando quem publica é o líder (não admin). */
  clube?: string | null;
  /** SPEC 080 — organizador sem clube (não admin). */
  organizador?: boolean;
};

export const IntroPainelAdmin = ({ clube, organizador }: Props) => {
  return (
    <section className={styles.intro}>
      <div className={styles.introGlow} aria-hidden />
      <div className={styles.introBadges}>
        <span className={styles.badgeAdmin}>
          <span className="material-symbols-outlined" aria-hidden>
            {clube ? "shield" : "shield_person"}
          </span>
          {clube ? `Líder · ${clube}` : organizador ? "Organizador" : "Painel Admin"}
        </span>
        <span className={styles.badgeDestino}>Destino Fixo</span>
      </div>
      <h2 className={styles.introTitulo}>{INTRO_TITULO}</h2>
      <p className={styles.introSubtitulo}>{INTRO_SUBTITULO}</p>
    </section>
  );
};
