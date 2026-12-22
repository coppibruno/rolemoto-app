"use client";

import { useEffect, useState } from "react";
import { AlbumCard } from "@/app/(app)/feed/components/AlbumCard";
import type { ItemFoto } from "@/app/(app)/feed/services/fotos.service";
import { albunsPerfilService } from "../services/albuns.service";
import { frasePassouAberturas } from "../services/albuns-frase";
import styles from "../fotos-perfil.module.css";

type Props = {
  uid: string;
  /** No próprio perfil mostra o contador de aberturas (só o autor vê). */
  propria?: boolean;
};

/** SPEC 091 AP14 — aba Álbuns do fotógrafo: capa do evento ou do rolê, sem upload novo. */
export const ListaAlbunsAutor = ({ uid, propria = false }: Props) => {
  const [itens, setItens] = useState<ItemFoto[] | null>(null);
  const [erro, setErro] = useState(false);
  const [semana, setSemana] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    albunsPerfilService
      .doAutor(uid)
      .then((r) => ativo && setItens(r.itens))
      .catch(() => ativo && setErro(true));
    if (propria) {
      albunsPerfilService
        .minhasAberturas()
        .then((r) => ativo && setSemana(r.semana))
        .catch(() => undefined);
    }
    return () => {
      ativo = false;
    };
  }, [uid, propria]);

  if (erro) return <p className={styles.estado}>Não foi possível carregar os álbuns.</p>;
  if (!itens) return <p className={styles.estado}>Carregando álbuns…</p>;

  return (
    <div className={styles.listaAlbuns}>
      {propria && semana !== null ? (
        <p className={styles.contadorAberturas} role="status">
          {frasePassouAberturas(semana)}
        </p>
      ) : null}
      {itens.length === 0 ? (
        <p className={styles.estado}>Nenhum álbum publicado ainda.</p>
      ) : (
        itens.map((item) => <AlbumCard key={item.albumId} item={item} />)
      )}
    </div>
  );
};
