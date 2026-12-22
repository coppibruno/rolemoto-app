import { IconeBalao } from "@/components/icones/IconeBalao";
import styles from "../post-foto.module.css";

type Props = {
  encaminhado: boolean;
  meu: boolean;
  ocupado: boolean;
  erro: string | null;
  curtido: boolean;
  totalCurtidas: number;
  totalComentarios: number;
  onCurtir: () => void;
  /** Abre a lista de quem curtiu (só quem pode interagir). */
  onVerCurtidas?: () => void;
  onComentar: () => void;
  onEncaminhar: () => void;
  onApagar: () => void;
  /** SPEC 078 — foto do clube vista por quem não é membro: sem curtir/comentar/story. */
  podeInteragir?: boolean;
};

export const AcoesPost = ({
  encaminhado,
  meu,
  ocupado,
  erro,
  curtido,
  totalCurtidas,
  totalComentarios,
  onCurtir,
  onVerCurtidas,
  onComentar,
  onEncaminhar,
  onApagar,
  podeInteragir = true,
}: Props) => (
  <div className={styles.acoes}>
    <div className={styles.linhaIcones}>
      {podeInteragir ? (
        <>
          <button
            type="button"
            className={`${styles.iconeAcao} ${curtido ? styles.curtido : ""}`}
            onClick={onCurtir}
            disabled={ocupado}
            aria-pressed={curtido}
            aria-label={curtido ? "Descurtir" : "Curtir"}
          >
            <span className="material-symbols-outlined" aria-hidden>
              favorite
            </span>
          </button>
          <button
            type="button"
            className={styles.iconeAcao}
            onClick={onComentar}
            aria-label="Comentar"
          >
            <IconeBalao />
          </button>
          <button
            type="button"
            className={styles.iconeAcao}
            onClick={onEncaminhar}
            disabled={encaminhado || ocupado}
            aria-label={encaminhado ? "Já no seu story" : "Enviar para o story"}
          >
            <span className="material-symbols-outlined" aria-hidden>
              {encaminhado ? "check_circle" : "send"}
            </span>
          </button>
        </>
      ) : (
        <p className={styles.totalCurtidas}>
          Só membros do clube curtem e comentam.
        </p>
      )}
      {meu ? (
        <button
          type="button"
          className={`${styles.iconeAcao} ${styles.iconePerigo}`}
          onClick={onApagar}
          disabled={ocupado}
          aria-label="Apagar publicação"
        >
          <span className="material-symbols-outlined" aria-hidden>
            delete
          </span>
        </button>
      ) : null}
    </div>
    {totalCurtidas > 0 ? (
      podeInteragir && onVerCurtidas ? (
        <button
          type="button"
          className={`${styles.totalCurtidas} ${styles.totalCurtidasBotao}`}
          onClick={onVerCurtidas}
        >
          {totalCurtidas} {totalCurtidas === 1 ? "curtida" : "curtidas"}
        </button>
      ) : (
        <p className={styles.totalCurtidas}>
          {totalCurtidas} {totalCurtidas === 1 ? "curtida" : "curtidas"}
        </p>
      )
    ) : null}
    {totalComentarios > 0 ? (
      <button type="button" className={styles.verComentarios} onClick={onComentar}>
        {totalComentarios === 1 ? "Ver 1 comentário" : `Ver os ${totalComentarios} comentários`}
      </button>
    ) : null}
    {erro ? (
      <p className={styles.erro} role="alert">
        {erro}
      </p>
    ) : null}
  </div>
);
