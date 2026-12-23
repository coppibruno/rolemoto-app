"use client";

import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { rotuloData, type ItemPerto } from "@/app/(app)/inicio/perto-de-voce";
import styles from "./card-evento-destaque.module.css";

type Props = {
  item: ItemPerto;
};

const textoCupom = (item: ItemPerto): string | null => {
  if (item.cupom) return `🎁 Cupom no local: ${item.cupom.titulo}`;
  if (item.ofertaLocal) return `Cupom no local: ${item.ofertaLocal.titulo}`;
  return null;
};

/** Card grande do evento impulsionado, no topo do Início e do Explorar (SPEC 089). */
export const CardEventoDestaque = ({ item }: Props) => {
  const [semFoto, setSemFoto] = useState(!item.fotoUrl);
  const data = rotuloData(item.inicioIso);
  const cupom = textoCupom(item);
  const km =
    item.distanciaKm === null ? null : item.distanciaKm < 1 ? "menos de 1 km" : `${item.distanciaKm} km`;

  return (
    <Link href={item.href} className={styles.card}>
      <span className={styles.capa}>
        {semFoto ? (
          <span className={`material-symbols-outlined ${styles.capaVazia}`} aria-hidden>
            two_wheeler
          </span>
        ) : (
          <Foto src={item.fotoUrl} tamanho="media" alt="" className={styles.foto} onError={() => setSemFoto(true)} />
        )}
        <span className={styles.selo}>Destaque</span>
      </span>
      <span className={styles.info}>
        <span className={styles.nome}>{item.titulo}</span>
        <span className={styles.onde}>
          {item.horarioOculto
            ? "🔒 Exclusivo"
            : `${data.legenda} · ${data.hora} · ${item.onde}${km ? ` · ${km}` : ""}`}
        </span>
        {cupom ? (
          <span className={styles.cupom}>{cupom}</span>
        ) : null}
      </span>
    </Link>
  );
};
