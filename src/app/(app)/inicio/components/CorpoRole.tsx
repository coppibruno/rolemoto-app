"use client";

import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import type { AlvoRole } from "@/types/atividade";
import { BrasaoMotoclube } from "@/components/motoclube/BrasaoMotoclube";
import { dataHoraCurta } from "../atividade-texto";
import { CapaAtividade } from "./CapaAtividade";
import styles from "../inicio.module.css";

type Props = {
  alvo: AlvoRole;
  href: string;
  realizado?: boolean;
};

const classeBolinha = (ritmo: AlvoRole["ritmo"]) => {
  if (ritmo === "tranquila") return styles.bolinhaTranquila;
  if (ritmo === "moderada") return styles.bolinhaModerada;
  return styles.bolinhaAgressiva;
};

export const CorpoRole = ({ alvo, href, realizado = false }: Props) => (
  <>
    <Link href={href} className={styles.linkCorpo} aria-label={`Ver detalhes de ${alvo.titulo}`}>
      <CapaAtividade fotoUrl={alvo.fotoCapaUrl}>
        <span className={styles.seloRitmo}>
          <span className={`${styles.bolinha} ${classeBolinha(alvo.ritmo)}`} aria-hidden />
          {alvo.ritmo}
        </span>
        {realizado ? <span className={styles.seloRealizado}>Realizado</span> : null}
      </CapaAtividade>
      <div className={styles.blocoConteudo}>
        <h3 className={styles.tituloRole}>
          {alvo.motoclube ? (
            <>
              <BrasaoMotoclube motoclube={alvo.motoclube} tamanho="m" />{" "}
            </>
          ) : null}
          {alvo.titulo}
        </h3>
        <div className={styles.metasRole}>
          <p className={styles.metaRole}>
            {dataHoraCurta(alvo.dataHoraSaida, alvo.saidaOculta)} · {alvo.saidaNome}
          </p>
          <p className={styles.metaRole}>→ {alvo.destinoNome}</p>
        </div>
      </div>
    </Link>
    {realizado && alvo.participantes && alvo.participantes.length > 0 ? (
      <div className={styles.pilha}>
        <div className={styles.pilhaAvatares} aria-hidden>
          {alvo.participantes.slice(0, 5).map((p) =>
            p.fotoUrl ? (
              <Foto
                key={p.uid}
                src={p.fotoUrl}
                tamanho="mini"
                alt=""
                className={styles.avatar32}
                referrerPolicy="no-referrer"
              />
            ) : (
              <span key={p.uid} className={styles.avatar32} />
            ),
          )}
        </div>
        <span className={styles.pilhaTexto}>
          {alvo.confirmados} {alvo.confirmados === 1 ? "piloto" : "pilotos"}
        </span>
      </div>
    ) : null}
  </>
);
