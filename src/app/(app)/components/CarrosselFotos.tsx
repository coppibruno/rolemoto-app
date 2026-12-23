"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Foto } from "@/components/fotos/Foto";
import styles from "./carrossel-fotos.module.css";

type Props = {
  fotos: string[];
  alt: string;
  /** Tamanho vem de fora (o trilho ocupa 100% da altura). */
  className?: string;
  ajuste?: "cover" | "contain";
  /** Imagem visível mudou (arrastando ou pelas setas). */
  onIndice?: (indice: number) => void;
  /** false para prévias locais (blob): carrega todas de uma vez. */
  preguicoso?: boolean;
  /** Topo da tela (anúncio, post aberto): a primeira foto baixa antes das outras. */
  prioridade?: boolean;
  /** Sobreposições (coração do toque duplo etc.). */
  children?: ReactNode;
};

/** Carrossel estilo Instagram: arrasta para o lado, pontos e contador "2/5". */
export const CarrosselFotos = ({
  fotos,
  alt,
  className,
  ajuste = "cover",
  onIndice,
  preguicoso = true,
  prioridade = false,
  children,
}: Props) => {
  const trilhoRef = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState(0);
  const total = fotos.length;

  useEffect(() => {
    onIndice?.(indice);
  }, [indice, onIndice]);

  // Fotos saíram (prévia do post): não deixa o contador apontar para além do fim.
  useEffect(() => {
    if (total > 0 && indice > total - 1) setIndice(total - 1);
  }, [total, indice]);

  const aoRolar = () => {
    const trilho = trilhoRef.current;
    if (!trilho || trilho.clientWidth === 0) return;
    const atual = Math.round(trilho.scrollLeft / trilho.clientWidth);
    setIndice(Math.min(total - 1, Math.max(0, atual)));
  };

  const irPara = (alvo: number) => {
    const trilho = trilhoRef.current;
    if (!trilho) return;
    trilho.scrollTo({ left: alvo * trilho.clientWidth, behavior: "smooth" });
  };

  const seta = (direcao: -1 | 1) => (evento: React.MouseEvent) => {
    // Não abre o post nem conta como toque duplo.
    evento.stopPropagation();
    irPara(indice + direcao);
  };

  return (
    <div className={`${styles.carrossel} ${className ?? ""}`}>
      <div
        ref={trilhoRef}
        className={styles.trilho}
        onScroll={aoRolar}
        aria-roledescription={total > 1 ? "carrossel" : undefined}
      >
        {fotos.map((url, i) => (
          <div
            key={`${url}-${i}`}
            className={styles.slide}
            aria-roledescription={total > 1 ? "slide" : undefined}
            aria-label={total > 1 ? `${i + 1} de ${total}` : undefined}
          >
            <Foto
              src={url}
              tamanho="media"
              alt={total > 1 ? `${alt} (${i + 1} de ${total})` : alt}
              className={ajuste === "contain" ? styles.contain : styles.cover}
              prioridade={prioridade && i === 0}
              loading={preguicoso ? undefined : "eager"}
              draggable={false}
            />
          </div>
        ))}
      </div>
      {total > 1 ? (
        <>
          <span className={styles.contador} aria-hidden>
            {indice + 1}/{total}
          </span>
          {indice > 0 ? (
            <button
              type="button"
              className={`${styles.seta} ${styles.setaAnterior}`}
              aria-label="Foto anterior"
              onClick={seta(-1)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                chevron_left
              </span>
            </button>
          ) : null}
          {indice < total - 1 ? (
            <button
              type="button"
              className={`${styles.seta} ${styles.setaProxima}`}
              aria-label="Próxima foto"
              onClick={seta(1)}
            >
              <span className="material-symbols-outlined" aria-hidden>
                chevron_right
              </span>
            </button>
          ) : null}
          <div className={styles.pontos} aria-hidden>
            {fotos.map((url, i) => (
              <span key={`${url}-${i}`} className={i === indice ? styles.pontoAtivo : styles.ponto} />
            ))}
          </div>
        </>
      ) : null}
      {children}
    </div>
  );
};
