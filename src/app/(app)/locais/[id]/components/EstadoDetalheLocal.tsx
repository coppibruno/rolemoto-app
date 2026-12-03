import Link from "next/link";
import { CTA_VOLTAR_FEED, VAZIO_CORPO, VAZIO_TITULO } from "../constants";
import styles from "../local-detalhe.module.css";

export const EstadoCarregandoLocal = ({ texto = "Carregando local…" }: { texto?: string }) => (
  <main className={styles.tela} aria-busy="true">
    <div className={styles.estado}>
      <p className={styles.estadoTexto}>{texto}</p>
    </div>
  </main>
);

type Props = {
  mensagem?: string | null;
  titulo?: string;
  corpo?: string;
  hrefVoltar?: string;
  rotuloVoltar?: string;
};

export const EstadoVazioLocal = ({
  mensagem,
  titulo = VAZIO_TITULO,
  corpo = VAZIO_CORPO,
  hrefVoltar = "/explorar",
  rotuloVoltar = CTA_VOLTAR_FEED,
}: Props) => (
  <main className={styles.tela}>
    <div className={styles.estado}>
      <span className="material-symbols-outlined" aria-hidden>
        cloud_off
      </span>
      <h1 className={styles.estadoTitulo}>{titulo}</h1>
      <p className={styles.estadoTexto}>{mensagem ?? corpo}</p>
      <Link href={hrefVoltar} className={styles.linkFeed}>
        {rotuloVoltar}
      </Link>
    </div>
  </main>
);
