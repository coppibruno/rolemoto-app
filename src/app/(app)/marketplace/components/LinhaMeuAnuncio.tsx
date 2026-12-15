import Link from "next/link";
import type { ReactNode } from "react";
import { formatarPreco } from "@/lib/marketplace/formato";
import { ROTULO_ESTADO, type Anuncio } from "@/types/marketplace";
import styles from "../marketplace.module.css";

export const LinhaMeuAnuncio = ({ anuncio, children }: { anuncio: Anuncio; children?: ReactNode }) => (
  <article className={styles.linhaAnuncio}>
    <Link href={`/marketplace/${anuncio.id}`} className={styles.linhaAnuncioTopo}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={anuncio.fotos[0]?.url ?? ""} alt="" className={styles.miniatura} />
      <span className={styles.linhaInfo}>
        <span className={styles.linhaTitulo}>{anuncio.titulo}</span>
        <span className={styles.preco}>{formatarPreco(anuncio.preco)}</span>
        <span className={styles.meta}>
          {ROTULO_ESTADO[anuncio.estado]}
          {anuncio.expiraEm && (anuncio.estado === "ativo" || anuncio.estado === "reservado")
            ? ` · expira ${new Date(anuncio.expiraEm).toLocaleDateString("pt-BR")}`
            : ""}
          {anuncio.qtdConversas ? ` · ${anuncio.qtdConversas} conversa(s)` : ""}
        </span>
      </span>
    </Link>
    {anuncio.estado === "recusado" && anuncio.motivoRecusa ? (
      <p className={styles.motivo}>Motivo: {anuncio.motivoRecusa}</p>
    ) : null}
    {children ? <div className={styles.acoesLinha}>{children}</div> : null}
  </article>
);
