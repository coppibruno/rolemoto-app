import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import {
  formatarMediaTrecho,
  formatarTempoTrecho,
  formatarVelocidadeConquista,
} from "@/lib/conquistas";
import type { ItemRanking } from "@/types/conquista";
import styles from "../ranking.module.css";

type Props = {
  item: ItemRanking;
  trecho?: boolean;
};

export const LinhaPlacar = ({ item, trecho = false }: Props) => {
  const semPassagem = item.posicao === null;

  return (
    <Link
      href={item.eu ? "/perfil" : `/perfil/${encodeURIComponent(item.uid)}`}
      className={item.eu ? `${styles.linhaPlacar} ${styles.linhaEu}` : styles.linhaPlacar}
    >
      {semPassagem ? null : <span className={styles.posicao}>{item.posicao}</span>}
      {item.fotoUrl ? (
        <Foto src={item.fotoUrl} tamanho="mini" alt="" className={styles.foto} referrerPolicy="no-referrer" />
      ) : (
        <span className={styles.fotoVazia} aria-hidden>
          <span className="material-symbols-outlined">person</span>
        </span>
      )}
      <span className={styles.textosLinha}>
        <span className={styles.apelido}>{item.apelido}</span>
        {item.eu ? <span className={styles.voce}>Você</span> : null}
        {semPassagem ? (
          <span className={styles.semPassagem}>
            {trecho ? "Você ainda não fez este trecho" : "Você ainda não passou aqui"}
          </span>
        ) : null}
      </span>
      {trecho && typeof item.tempoSegundos === "number" ? (
        <span className={styles.tempo}>
          <span className={styles.velocidade}>{formatarTempoTrecho(item.tempoSegundos)}</span>
          {typeof item.velocidadeMediaKmh === "number" ? (
            <span className={styles.media}>{formatarMediaTrecho(item.velocidadeMediaKmh)}</span>
          ) : null}
        </span>
      ) : null}
      {!trecho && typeof item.velocidadeMaxKmh === "number" ? (
        <span className={styles.velocidade}>
          {formatarVelocidadeConquista(item.velocidadeMaxKmh)}
        </span>
      ) : null}
    </Link>
  );
};
