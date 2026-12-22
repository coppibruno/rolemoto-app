"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import Link from "next/link";
import type { ItemAtividade } from "@/types/atividade";
import { FolhaCurtidas } from "@/components/curtidas/FolhaCurtidas";
import { useAuth } from "@/hooks/useAuth";
import { BrasaoMotoclube } from "@/components/motoclube/BrasaoMotoclube";
import {
  abrirHrefAtividade,
  ctaDoItem,
  dataDoAlvo,
  ehHrefExterno,
  hrefAlvo,
  hrefPerfil,
  nomesDoGrupo,
  tempoRelativo,
  tituloLinha,
  verboLinha,
} from "../atividade-texto";
import { useCurtidaAtividade } from "../hooks/useCurtidaAtividade";
import { AvatarAtividade } from "./AvatarAtividade";
import styles from "../inicio.module.css";

type Props = {
  item: ItemAtividade;
  onCurtidaMudou: (id: string, curtido: boolean, total: number) => void;
};

export const LinhaAtividade = ({ item, onCurtidaMudou }: Props) => {
  const [curtidasAberta, setCurtidasAberta] = useState(false);
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const tokenUid = firebaseUser?.uid;
  const curtida = useCurtidaAtividade(
    item.id,
    { curtidoPorMim: item.curtidoPorMim, totalCurtidas: item.totalCurtidas },
    (estado) => onCurtidaMudou(item.id, estado.curtidoPorMim, estado.totalCurtidas),
  );
  const { extra } = nomesDoGrupo(item);
  const abrirAlvo = () => abrirHrefAtividade(hrefAlvo(item), (rota) => router.push(rota));
  const cta = ctaDoItem(item);
  const dataAlvo = dataDoAlvo(item);
  const autores = [item.autor, ...item.outrosAutores].slice(0, 3);

  return (
    <div className={styles.linha}>
      <div className={styles.pilhaLinha}>
        {autores.map((a) => (
          <AvatarAtividade
            key={a.uid}
            uid={a.uid}
            apelido={a.apelido}
            fotoUrl={a.fotoUrl}
            href={hrefPerfil(a.uid, tokenUid)}
            tamanho={32}
          />
        ))}
      </div>
      {/* div (não button): os nomes são links para o perfil; o título é o botão da ficha. */}
      <div className={styles.linhaMeio} onClick={abrirAlvo}>
        <p className={styles.linhaTexto}>
          {[item.autor, ...item.outrosAutores].map((a, indice) => (
            <Fragment key={a.uid}>
              {indice > 0 ? ", " : null}
              <Link
                href={hrefPerfil(a.uid, tokenUid)}
                className={styles.nomePerfil}
                onClick={(e) => e.stopPropagation()}
              >
                <strong>{a.apelido}</strong>
              </Link>
            </Fragment>
          ))}
          {item.autor.motoclube && item.totalAutores === 1 ? (
            <>
              {" "}
              <BrasaoMotoclube motoclube={item.autor.motoclube} />
            </>
          ) : null}
          {extra} {verboLinha(item)}{" "}
          {item.alvo.tipo === "motoclube" ? (
            <>
              <BrasaoMotoclube motoclube={item.alvo} />{" "}
            </>
          ) : null}
          <button
            type="button"
            className={styles.tituloAlvo}
            onClick={(e) => {
              e.stopPropagation();
              abrirAlvo();
            }}
          >
            {tituloLinha(item)}
          </button>
        </p>
        <p className={styles.linhaMeta}>
          {tempoRelativo(item.createdAt)}
          {dataAlvo ? ` · ${dataAlvo}` : ""}
        </p>
      </div>
      <div className={styles.linhaDireita}>
        {item.podeCurtir ? (
          <button
            type="button"
            className={`${styles.acao} ${styles.acaoCurtida} ${curtida.curtido ? styles.acaoCurtidaAtiva : ""}`}
            aria-label={curtida.curtido ? "Descurtir" : "Curtir"}
            onClick={() => void curtida.alternar()}
          >
            <span className="material-symbols-outlined" aria-hidden>
              favorite
            </span>
          </button>
        ) : null}
        {item.podeCurtir && curtida.total > 0 ? (
          <button
            type="button"
            className={styles.acao}
            aria-label={`Ver quem curtiu (${curtida.total})`}
            onClick={() => setCurtidasAberta(true)}
          >
            {curtida.total}
          </button>
        ) : null}
        {cta ? (
          ehHrefExterno(cta.href) ? (
            <a
              href={cta.href}
              className={styles.ctaChip}
              target="_blank"
              rel="noopener noreferrer"
            >
              {cta.rotulo}
            </a>
          ) : (
            <Link href={cta.href} className={styles.ctaChip}>
              {cta.rotulo}
            </Link>
          )
        ) : null}
      </div>
      {curtidasAberta ? (
        <FolhaCurtidas atividadeId={item.id} onFechar={() => setCurtidasAberta(false)} />
      ) : null}
      {curtida.toast ? (
        <div className={styles.toast} role="status">
          {curtida.toast}
        </div>
      ) : null}
    </div>
  );
};
