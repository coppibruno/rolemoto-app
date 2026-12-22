"use client";

import { useMemo, useState } from "react";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { FolhaCurtidas } from "@/components/curtidas/FolhaCurtidas";
import type { ItemAtividade } from "@/types/atividade";
import { ehConteudo } from "@/types/atividade";
import {
  ctaDoItem,
  hrefAlvo,
  verboConteudo,
} from "../atividade-texto";
import { paramsCompartilharAtividade } from "../compartilhar-atividade";
import { useCurtidaAtividade } from "../hooks/useCurtidaAtividade";
import { BarraAcoesAtividade } from "./BarraAcoesAtividade";
import { CabecalhoCardAtividade } from "./CabecalhoCardAtividade";
import { CorpoAvaliacao } from "./CorpoAvaliacao";
import { CorpoEvento } from "./CorpoEvento";
import { CorpoFoto } from "./CorpoFoto";
import { CorpoRole } from "./CorpoRole";
import { CorpoTelemetria } from "./CorpoTelemetria";
import { FolhaCompartilharAtividade } from "./FolhaCompartilharAtividade";
import styles from "../inicio.module.css";

type Props = {
  item: ItemAtividade;
  tokenUid: string | undefined;
  onComentar: (item: ItemAtividade) => void;
  onCurtidaMudou: (id: string, curtido: boolean, total: number) => void;
};

export const CardConteudoAtividade = ({
  item,
  tokenUid,
  onComentar,
  onCurtidaMudou,
}: Props) => {
  const curtida = useCurtidaAtividade(
    item.id,
    { curtidoPorMim: item.curtidoPorMim, totalCurtidas: item.totalCurtidas },
    (estado) => onCurtidaMudou(item.id, estado.curtidoPorMim, estado.totalCurtidas),
  );
  const [indiceFoto, setIndiceFoto] = useState(0);
  const params = useMemo(() => paramsCompartilharAtividade(item, indiceFoto), [item, indiceFoto]);
  const compartilhar = useCompartilhar(params);
  const [curtidasAberta, setCurtidasAberta] = useState(false);

  if (!ehConteudo(item.tipo)) return null;

  const href = hrefAlvo(item);
  const cta =
    item.tipo === "role_criado" && item.autor.uid === tokenUid ? null : ctaDoItem(item);

  return (
    <article className={styles.card}>
      <CabecalhoCardAtividade
        autor={item.autor}
        verbo={verboConteudo(item)}
        createdAt={item.createdAt}
        tokenUid={tokenUid}
        atividadeId={item.id}
      />
      {item.alvo.tipo === "post" ? (
        <CorpoFoto
          alvo={item.alvo}
          hrefPost={href}
          onCurtirDuplo={() => void curtida.curtirSo()}
          podeCurtir={item.podeInteragir !== false}
          onIndice={setIndiceFoto}
        />
      ) : null}
      {item.alvo.tipo === "telemetria" ? (
        <CorpoTelemetria alvo={item.alvo} href={href} />
      ) : null}
      {item.alvo.tipo === "role" ? (
        <CorpoRole
          alvo={item.alvo}
          href={href}
          realizado={item.tipo === "role_realizado"}
        />
      ) : null}
      {item.alvo.tipo === "evento" ? <CorpoEvento alvo={item.alvo} href={href} /> : null}
      {item.alvo.tipo === "avaliacao" ? <CorpoAvaliacao alvo={item.alvo} /> : null}
      <BarraAcoesAtividade
        curtido={curtida.curtido}
        totalCurtidas={curtida.total}
        totalComentarios={item.totalComentarios}
        podeComentar={item.tipo !== "album_evento" && item.tipo !== "album_role" && item.podeInteragir !== false}
        podeCurtir={item.podeInteragir !== false}
        podeCompartilhar={Boolean(params)}
        cta={cta}
        onCurtir={() => void curtida.alternar()}
        onVerCurtidas={() => setCurtidasAberta(true)}
        onComentar={() => onComentar(item)}
        onCompartilhar={compartilhar.abrir}
      />
      <FolhaCompartilharAtividade
        item={item}
        tokenUid={tokenUid}
        indiceFoto={indiceFoto}
        controle={compartilhar}
      />
      {curtidasAberta ? (
        <FolhaCurtidas atividadeId={item.id} onFechar={() => setCurtidasAberta(false)} />
      ) : null}
      {curtida.toast ? (
        <div className={styles.toast} role="status">
          {curtida.toast}
        </div>
      ) : null}
    </article>
  );
};
