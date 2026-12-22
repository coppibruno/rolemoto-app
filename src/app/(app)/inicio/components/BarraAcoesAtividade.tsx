import Link from "next/link";
import { IconeBalao } from "@/components/icones/IconeBalao";
import { ehHrefExterno, type CtaAtividade } from "../atividade-texto";
import styles from "../inicio.module.css";

type Props = {
  curtido: boolean;
  totalCurtidas: number;
  totalComentarios: number | null;
  podeComentar: boolean;
  podeCompartilhar: boolean;
  /** SPEC 078 — `false` mostra só a contagem (foto do clube para quem é de fora). */
  podeCurtir?: boolean;
  cta: CtaAtividade | null;
  onCurtir: () => void;
  /** Abre a lista de quem curtiu; sem ela o número fica colado no coração. */
  onVerCurtidas?: () => void;
  onComentar: () => void;
  onCompartilhar: () => void;
};

export const BarraAcoesAtividade = ({
  curtido,
  totalCurtidas,
  totalComentarios,
  podeComentar,
  podeCompartilhar,
  podeCurtir = true,
  cta,
  onCurtir,
  onVerCurtidas,
  onComentar,
  onCompartilhar,
}: Props) => {
  const contagemSeparada = podeCurtir && Boolean(onVerCurtidas) && totalCurtidas > 0;

  return (
    <>
      <div className={styles.barraAcoes}>
        {podeCurtir ? (
          <button
            type="button"
            className={`${styles.acao} ${styles.acaoCurtida} ${contagemSeparada ? styles.acaoComContagem : ""} ${curtido ? styles.acaoCurtidaAtiva : ""}`}
            aria-label={curtido ? "Descurtir" : "Curtir"}
            aria-pressed={curtido}
            onClick={onCurtir}
          >
            <span className="material-symbols-outlined" aria-hidden>
              favorite
            </span>
            {totalCurtidas > 0 && !onVerCurtidas ? totalCurtidas : null}
          </button>
        ) : (
          <span className={styles.acao} aria-label={`${totalCurtidas} curtidas · só membros do clube`}>
            <span className="material-symbols-outlined" aria-hidden>
              favorite
            </span>
            {totalCurtidas > 0 ? totalCurtidas : null}
          </span>
        )}
        {contagemSeparada ? (
          <button
            type="button"
            className={`${styles.acao} ${styles.contagemCurtidas}`}
            aria-label={`Ver quem curtiu (${totalCurtidas})`}
            onClick={onVerCurtidas}
          >
            {totalCurtidas}
          </button>
        ) : null}
        {podeComentar ? (
          <button
            type="button"
            className={styles.acao}
            aria-label="Comentar"
            onClick={onComentar}
          >
            <IconeBalao />
            {totalComentarios && totalComentarios > 0 ? totalComentarios : null}
          </button>
        ) : null}
        {podeCompartilhar ? (
          <button
            type="button"
            className={styles.acao}
            aria-label="Compartilhar"
            onClick={(e) => {
              e.stopPropagation();
              onCompartilhar();
            }}
          >
            <span className="material-symbols-outlined" aria-hidden>
              send
            </span>
          </button>
        ) : null}
        {cta ? (
          ehHrefExterno(cta.href) ? (
            <a
              href={cta.href}
              className={styles.ctaChip}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              {cta.rotulo}
            </a>
          ) : (
            <Link href={cta.href} className={styles.ctaChip} onClick={(e) => e.stopPropagation()}>
              {cta.rotulo}
            </Link>
          )
        ) : null}
      </div>
      {podeComentar && totalComentarios != null && totalComentarios > 0 ? (
        <button type="button" className={styles.verComentarios} onClick={onComentar}>
          {totalComentarios === 1 ? "Ver 1 comentário" : `Ver os ${totalComentarios} comentários`}
        </button>
      ) : null}
    </>
  );
};
