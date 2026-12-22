"use client";

import type { RoleAoVivo } from "@/types/role";
import { SeloAoVivo } from "@/components/roles/SeloAoVivo";
import { ROTULO_STATUS } from "../constants";
import {
  formatarDiaHora,
  formatarDuracao,
  formatarRelogio,
} from "../formatar-ao-vivo";
import { useRelogio } from "../hooks/useRelogio";
import styles from "../ao-vivo.module.css";

type Props = {
  dados: RoleAoVivo;
  desvioMs: number;
};

const linhaTempo = (dados: RoleAoVivo, agora: number): string => {
  const inicio = Date.parse(dados.role.inicioAoVivo);
  const fim = Date.parse(dados.role.fimAoVivo);
  if (dados.status === "agendado") {
    return `Começa em ${formatarDuracao(inicio - agora)} · saída ${formatarDiaHora(dados.role.dataHoraSaida)}`;
  }
  if (dados.status === "ao_vivo") {
    return `Termina em ${formatarDuracao(fim - agora)} · ${formatarDiaHora(dados.role.fimAoVivo)}`;
  }
  return `Encerrado ${formatarDiaHora(dados.role.encerradoEm ?? dados.role.fimAoVivo)}`;
};

export const PainelStatus = ({ dados, desvioMs }: Props) => {
  const agora = useRelogio(desvioMs);
  const classeStatus =
    dados.status === "ao_vivo"
      ? styles.painelAoVivo
      : dados.status === "encerrado"
        ? styles.painelEncerrado
        : "";

  return (
    <section className={`${styles.painel} ${classeStatus}`} aria-live="polite">
      <div className={styles.painelTopo}>
        {dados.status === "agendado" ? (
          <span className={styles.seloAgendado}>{ROTULO_STATUS.agendado}</span>
        ) : (
          <SeloAoVivo status={dados.status} />
        )}
        <time className={styles.relogio} aria-label="Hora atual">
          {formatarRelogio(agora)}
        </time>
      </div>
      <h2 className={styles.tituloRole}>{dados.role.titulo}</h2>
      <p className={styles.linhaTempo}>{linhaTempo(dados, agora)}</p>
      <p className={styles.rota}>
        <span className="material-symbols-outlined" role="img" aria-label="Saída">
          trip_origin
        </span>
        <span>{dados.role.localSaida.nome || dados.role.localSaida.endereco}</span>
      </p>
      <p className={styles.rota}>
        <span className="material-symbols-outlined" role="img" aria-label="Destino">
          flag
        </span>
        <span>{dados.role.destinoFinal.nome || dados.role.destinoFinal.endereco}</span>
      </p>
    </section>
  );
};
