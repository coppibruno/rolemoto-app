"use client";

import { useState } from "react";
import { FolhaComentarios } from "@/app/(app)/inicio/components/FolhaComentarios";
import { MenuModeracao } from "@/app/(app)/moderacao/components/MenuModeracao";
import { FolhaCurtidas } from "@/components/curtidas/FolhaCurtidas";
import { idAtividadeFoto } from "@/types/atividade";
import { fotosDoPost } from "@/types/post-foto";
import { usePostFoto } from "../hooks/usePostFoto";
import { AcoesPost } from "./AcoesPost";
import { AutorPost } from "./AutorPost";
import { ChipMarcaPost } from "./ChipMarcaPost";
import { FotoComToqueDuplo } from "./FotoComToqueDuplo";
import styles from "../post-foto.module.css";

type Props = {
  postId: string;
  abrirComentarios: boolean;
  onApagado: (postId: string) => void;
};

export const ConteudoPostFoto = ({ postId, abrirComentarios, onApagado }: Props) => {
  const detalhe = usePostFoto(postId, onApagado);
  const post = detalhe.post;
  /** Imagem do carrossel na tela: é ela que vai para o story. */
  const [indiceFoto, setIndiceFoto] = useState(0);
  const [curtidasAberta, setCurtidasAberta] = useState(false);
  const [comentariosAberta, setComentariosAberta] = useState(abrirComentarios);

  if (detalhe.naoEncontrado) return <p className={styles.estado}>Esta foto não existe mais.</p>;
  if (detalhe.erro) {
    return (
      <div className={styles.estado}>
        <p>Não foi possível abrir a foto.</p>
        <button type="button" className={styles.secundario} onClick={() => void detalhe.recarregar()}>
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!post) return <div className={styles.itemEsqueleto} aria-busy="true" />;

  const podeInteragir = post.podeInteragir !== false;

  return (
    <>
      <div className={styles.cabecalhoItem}>
        <AutorPost autor={post.autor} createdAt={post.createdAt} />
        {!detalhe.meu ? (
          <MenuModeracao
            contexto="post"
            alvoId={post.id}
            autorUid={post.autor.uid}
            autorApelido={post.autor.apelido}
          />
        ) : null}
      </div>
      <FotoComToqueDuplo
        fotos={fotosDoPost(post)}
        legenda={post.legenda}
        onCurtirDuplo={() => void detalhe.curtirSo()}
        podeCurtir={podeInteragir}
        onIndice={setIndiceFoto}
      />
      <div className={styles.corpo}>
        {post.marca ? <ChipMarcaPost marca={post.marca} /> : null}
        {post.legenda ? <p className={styles.legenda}>{post.legenda}</p> : null}
        <AcoesPost
          encaminhado={post.encaminhadoPorMim}
          meu={detalhe.meu || post.podeApagar === true}
          podeInteragir={podeInteragir}
          ocupado={detalhe.ocupado}
          erro={detalhe.erroAcao}
          curtido={post.curtidoPorMim}
          totalCurtidas={post.totalCurtidas}
          totalComentarios={post.totalComentarios}
          onCurtir={() => void detalhe.alternarCurtida()}
          onVerCurtidas={() => setCurtidasAberta(true)}
          onComentar={() => setComentariosAberta(true)}
          onEncaminhar={() => void detalhe.encaminhar(indiceFoto)}
          onApagar={() => void detalhe.apagar()}
        />
      </div>
      {curtidasAberta ? (
        <FolhaCurtidas
          atividadeId={idAtividadeFoto(post.id)}
          onFechar={() => setCurtidasAberta(false)}
        />
      ) : null}
      {comentariosAberta ? (
        <FolhaComentarios
          item={{ id: idAtividadeFoto(post.id), tipo: "foto", podeInteragir }}
          onFechar={() => setComentariosAberta(false)}
          onTotalMudou={(_, delta) => detalhe.mudarTotal(delta)}
        />
      ) : null}
    </>
  );
};
