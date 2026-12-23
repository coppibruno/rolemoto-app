import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { formatarDistancia, formatarPreco } from "@/lib/marketplace/formato";
import type { Anuncio } from "@/types/marketplace";
import { TarjaEstado } from "./TarjaEstado";
import styles from "../marketplace.module.css";

/** Card da grade: capa, preço, título, cidade · distância e tarja (Reservado). */
export const CardAnuncio = ({ anuncio }: { anuncio: Anuncio }) => {
  const distancia = anuncio.enviaBrasil && (anuncio.distanciaKm ?? 0) > 300
    ? "Envia para o Brasil"
    : formatarDistancia(anuncio.distanciaKm);
  return (
    <Link href={`/marketplace/${anuncio.id}`} className={styles.card}>
      <div className={styles.capa}>
        {anuncio.fotos[0] ? (
          <Foto src={anuncio.fotos[0].url} tamanho="media" alt="" loading="lazy" />
        ) : null}
        <TarjaEstado estado={anuncio.estado} />
      </div>
      <div className={styles.cardCorpo}>
        <span className={styles.preco}>{formatarPreco(anuncio.preco)}</span>
        <span className={styles.cardTitulo}>{anuncio.titulo}</span>
        <span className={styles.meta}>
          {anuncio.cidade}/{anuncio.uf}
          {distancia ? ` · ${distancia}` : ""}
        </span>
      </div>
    </Link>
  );
};
