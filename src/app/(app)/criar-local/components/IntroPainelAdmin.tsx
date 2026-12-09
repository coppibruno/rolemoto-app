import { useAuth } from "@/hooks/useAuth";
import { INTRO_SUBTITULO, INTRO_TITULO } from "../constants";
import styles from "../criar-local.module.css";

type Props = {
  titulo?: string;
  subtitulo?: string;
};

export const IntroPainelAdmin = ({
  titulo = INTRO_TITULO,
  subtitulo = INTRO_SUBTITULO,
}: Props) => {
  const admin = useAuth().usuario?.admin === true;
  return (
    <div className={styles.intro}>
      <span className={styles.badgeAdmin}>
        <span className={styles.pontoPulse} aria-hidden />
        {admin ? "Painel Admin" : "Organizador"}
      </span>
      <h2 className={styles.introTitulo}>{titulo}</h2>
      <p className={styles.introSubtitulo}>{subtitulo}</p>
    </div>
  );
};
