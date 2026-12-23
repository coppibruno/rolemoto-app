"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { dataRole } from "@/lib/motoclube";
import type { RoleDetalhe } from "@/types/role";
import type { RoleExclusivoPublico } from "@/types/role-publico";
import { COPY_LOCALIZACAO, COPY_LOCALIZACAO_SUB } from "../constants";
import styles from "@/app/(app)/motoclubes/motoclubes.module.css";

/**
 * SPEC 078 (MC18/MC20) — link de rolê `soMembros`. Membro logado vê o rolê e
 * entra; quem é de fora vê "Rolê exclusivo do {sigla}" com link para o clube.
 */
export const TelaRoleExclusivo = ({ resumo }: { resumo: RoleExclusivoPublico }) => {
  const { firebaseUser, loading } = useAuth();
  const [detalhe, setDetalhe] = useState<RoleDetalhe | null>(null);
  const [verificado, setVerificado] = useState(false);
  const clube = resumo.exclusivoMotoclube;

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) {
      setVerificado(true);
      return;
    }
    api<RoleDetalhe | RoleExclusivoPublico>(`/roles/${encodeURIComponent(resumo.id)}`)
      .then((r) => {
        if (!("exclusivoMotoclube" in r)) setDetalhe(r);
      })
      .catch(() => undefined)
      .finally(() => setVerificado(true));
  }, [firebaseUser, loading, resumo.id]);

  return (
    <div className={styles.tela} style={{ paddingTop: 24 }}>
      <section className={styles.hero}>
        <div className={styles.capa}>{resumo.fotoCapaUrl ? <Foto src={resumo.fotoCapaUrl} tamanho="media" alt="" /> : null}</div>
        <div className={styles.identidade}>
          {clube.brasaoUrl ? <Foto src={clube.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoGrande} /> : null}
          <span className={styles.chipExclusivo} style={{ alignSelf: "center" }}>
            <span className="material-symbols-outlined" aria-hidden>
              lock
            </span>
            Rolê exclusivo do {clube.sigla}
          </span>
          <h1 className={styles.nomeClube}>{detalhe ? detalhe.titulo : resumo.titulo}</h1>
          <span className={styles.roleData}>{dataRole(resumo.dataHoraSaida, resumo.saidaOculta)}</span>
        </div>
      </section>
      {!verificado ? <div className={styles.esqueleto} style={{ height: 80 }} /> : null}
      {verificado && detalhe ? (
        <>
          <p className={styles.texto}>
            {detalhe.localSaida.nome || detalhe.localSaida.endereco} →{" "}
            {detalhe.destinoFinal.nome || detalhe.destinoFinal.endereco}
          </p>
          {detalhe.descricao ? <p className={styles.texto}>{detalhe.descricao}</p> : null}
          {detalhe.localizacaoAoVivo && detalhe.status !== "encerrado" ? (
            <p className={styles.texto}>
              <strong>{COPY_LOCALIZACAO}.</strong> {COPY_LOCALIZACAO_SUB}
            </p>
          ) : null}
          <p className={styles.aviso}>
            {detalhe.participantes.confirmados + 1} pilotos confirmados · só membros do {clube.sigla}
          </p>
          <Link href={`/roles/${resumo.id}/participar`} className={styles.botaoPrimario}>
            Quero ir
          </Link>
        </>
      ) : null}
      {verificado && !detalhe ? (
        <>
          <p className={styles.aviso}>
            Este rolê é só para membros do {clube.sigla}. A entrada no clube é por convite do líder.
          </p>
          {clube.slug ? (
            <Link href={`/motoclubes/${clube.slug}`} className={styles.botaoSecundario}>
              Conhecer o {clube.sigla}
            </Link>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
