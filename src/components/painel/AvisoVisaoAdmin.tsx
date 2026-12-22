import styles from "./painel.module.css";

type Props = {
  liberado: boolean;
  /** Quem recebe o painel: "dono" ou "organizador". */
  quem: string;
  comoDono: boolean;
  onTrocar: () => void;
};

/** Admin sempre vê o painel completo; aqui ele confere o que o dono está vendo. */
export const AvisoVisaoAdmin = ({ liberado, quem, comoDono, onTrocar }: Props) => (
  <section className={styles.visaoAdmin} aria-label="Visão de admin">
    <p>
      {comoDono ? `Esta é a tela do ${quem}: ` : `Você vê tudo por ser admin. O ${quem} vê: `}
      <strong>{liberado ? "painel completo" : "só o básico"}</strong>.
    </p>
    <button type="button" className={styles.botaoVisao} onClick={onTrocar} aria-pressed={comoDono}>
      <span className="material-symbols-outlined" aria-hidden>
        {comoDono ? "undo" : "visibility"}
      </span>
      {comoDono ? "Voltar à visão de admin" : `Ver como o ${quem}`}
    </button>
  </section>
);
