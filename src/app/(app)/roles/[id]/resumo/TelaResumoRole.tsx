"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { CabecalhoTelemetria } from "@/components/telemetria/CabecalhoTelemetria";
import styles from "@/components/telemetria/telemetria.module.css";
import {
  formatarDistancia,
  formatarDuracao,
} from "@/lib/telemetria/formatar-telemetria";
import type { ParticipantesLista } from "@/types/participante";
import type { Localizacao, StatusRole } from "@/types/role";

type Resumo = {
  role: {
    id: string;
    titulo: string;
    status: StatusRole;
    dataHoraSaida: string;
    inicio: string;
    fim: string | null;
    localSaida: Localizacao;
    destinoFinal: Localizacao;
    criadorId: string;
    localizacaoAoVivo: boolean;
  };
  participantes: ParticipantesLista;
  gravacoes: {
    id: string;
    usuarioId: string;
    apelido: string;
    distanciaKm: number;
    tempoSegundos: number;
    velocidadeMaxKmh: number;
    publica: boolean;
    minha: boolean;
  }[];
};

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

const ponto = (p: Localizacao) => p.nome || p.endereco;

/** SPEC 076 — o que ficou do rolê: quem foi, quanto rodou e o traçado de cada gravação. */
export const TelaResumoRole = ({ roleId }: { roleId: string }) => {
  const [dados, setDados] = useState<Resumo | null>(null);
  const [erro, setErro] = useState(false);
  const meuUid = useAuth().firebaseUser?.uid;
  const voltar = "/meus-roles";

  useEffect(() => {
    let cancelado = false;
    api<Resumo>(`/roles/${encodeURIComponent(roleId)}/resumo`)
      .then((r) => !cancelado && setDados(r))
      .catch(() => !cancelado && setErro(true));
    return () => {
      cancelado = true;
    };
  }, [roleId]);

  const duracaoS =
    dados?.role.fim
      ? Math.max(0, (Date.parse(dados.role.fim) - Date.parse(dados.role.inicio)) / 1000)
      : null;
  const totalKm = dados?.gravacoes.reduce((s, g) => s + g.distanciaKm, 0) ?? 0;

  return (
    <div className={styles.tela}>
      <CabecalhoTelemetria titulo="Resumo do rolê" hrefVoltar={voltar} />
      <div className={styles.conteudo}>
        {!dados && !erro ? <p className={styles.statusHint}>Carregando…</p> : null}
        {erro ? (
          <p className={styles.erro} role="alert">
            Não foi possível carregar o resumo.
          </p>
        ) : null}
        {dados ? (
          <>
            <section className={styles.card}>
              <strong>{dados.role.titulo}</strong>
              <p className={styles.statusHint}>
                {dataHora(dados.role.inicio)}
                {dados.role.fim ? ` → ${dataHora(dados.role.fim)}` : ""}
                {duracaoS !== null ? ` · ${formatarDuracao(duracaoS)}` : ""}
              </p>
              <p className={styles.statusHint}>
                {ponto(dados.role.localSaida)} → {ponto(dados.role.destinoFinal)}
              </p>
              {dados.role.status !== "encerrado" ? (
                <p className={styles.statusHint}>Este rolê ainda não terminou.</p>
              ) : null}
            </section>

            {dados.role.status === "encerrado" && dados.role.criadorId !== meuUid ? (
              <Link href={`/roles/${encodeURIComponent(roleId)}/feedback`} className={styles.card}>
                <strong>Avaliar o rolê</strong>
                <p className={styles.statusHint}>Conte como foi para a turma.</p>
              </Link>
            ) : null}

            <section className={styles.card}>
              <strong>Quem foi ({dados.participantes.total})</strong>
              {dados.participantes.itens.length === 0 ? (
                <p className={styles.statusHint}>Ninguém além do líder.</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
                  {dados.participantes.itens.map((p) => (
                    <li key={p.uid} className={styles.statusHint}>
                      @{p.apelido} · {p.moto}
                      {p.uid === dados.role.criadorId ? " · líder" : ""}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.card}>
              <strong>Telemetria do rolê ({dados.gravacoes.length})</strong>
              {dados.gravacoes.length > 0 ? (
                <p className={styles.statusHint}>{formatarDistancia(totalKm)} somados</p>
              ) : (
                <p className={styles.statusHint}>
                  {dados.role.localizacaoAoVivo
                    ? "Nenhuma gravação salva ainda. Ela aparece aqui quando quem compartilhou a localização encerra e salva a gravação."
                    : "Ninguém gravou este rolê."}
                </p>
              )}
            </section>

            {dados.gravacoes.map((g) => (
              <Link
                key={g.id}
                href={`/telemetria/${encodeURIComponent(g.id)}`}
                className={styles.card}
              >
                <strong>{g.minha ? "Você" : g.apelido ? `@${g.apelido}` : "Piloto"}</strong>
                <p className={styles.statusHint}>
                  {formatarDistancia(g.distanciaKm)} · {formatarDuracao(g.tempoSegundos)} · máx.{" "}
                  {Math.round(g.velocidadeMaxKmh)} km/h
                  {g.publica ? "" : " · só você vê"}
                </p>
                <p className={styles.statusHint}>Ver telemetria e mapa →</p>
              </Link>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
};
