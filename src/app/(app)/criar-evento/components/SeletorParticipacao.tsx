"use client";

import type { ParticipacaoEvento } from "@/types/evento";
import styles from "../criar-evento.module.css";

type Opcao = {
  valor: ParticipacaoEvento;
  label: string;
  subtitulo: string;
  icone: string;
};

const ABERTO: Opcao = {
  valor: "aberto",
  label: "Aberto",
  subtitulo: "Qualquer piloto entra",
  icone: "public",
};

/** Sem clube: aberto ou fechado (cada pedido passa por quem criou). */
const SEM_CLUBE: Opcao[] = [
  ABERTO,
  { valor: "fechado", label: "Fechado", subtitulo: "Você aprova cada pedido", icone: "lock" },
];

/** Com clube: aberto, só membros, ou membros + pedidos de fora (o líder aprova). */
const COM_CLUBE: Opcao[] = [
  ABERTO,
  { valor: "so_membros", label: "Só membros", subtitulo: "Só quem é do clube", icone: "shield" },
  {
    valor: "membros_e_pedidos",
    label: "Membros + pedidos",
    subtitulo: "De fora pede ao líder",
    icone: "how_to_reg",
  },
];

export const opcoesParticipacao = (comClube: boolean): ParticipacaoEvento[] =>
  (comClube ? COM_CLUBE : SEM_CLUBE).map((o) => o.valor);

type Props = {
  comClube: boolean;
  /** Clube sem líder: ninguém aprovaria os pedidos, então "Membros + pedidos" sai. */
  clubeSemLider?: boolean;
  valor: ParticipacaoEvento;
  onChange: (valor: ParticipacaoEvento) => void;
  desabilitado?: boolean;
};

export const SeletorParticipacao = ({
  comClube,
  clubeSemLider,
  valor,
  onChange,
  desabilitado,
}: Props) => {
  const opcoes = comClube ? COM_CLUBE : SEM_CLUBE;

  return (
    <div className={styles.campo}>
      <span className={styles.label} id="participacao-evento-label">
        Quem pode participar
      </span>
      <div
        className={`${styles.gradeAcesso} ${opcoes.length === 3 ? styles.gradeTres : ""}`}
        role="radiogroup"
        aria-labelledby="participacao-evento-label"
      >
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === valor;
          const bloqueada = opcao.valor === "membros_e_pedidos" && clubeSemLider === true;
          return (
            <button
              key={opcao.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              className={`${styles.cardAcesso} ${ativo ? styles.cardAcessoAtivo : ""}`}
              onClick={() => onChange(opcao.valor)}
              disabled={desabilitado || bloqueada}
            >
              <span className="material-symbols-outlined" aria-hidden>
                {opcao.icone}
              </span>
              <span className={styles.cardAcessoLabel}>{opcao.label}</span>
              <span className={styles.cardAcessoSub}>
                {bloqueada ? "Clube sem líder" : opcao.subtitulo}
              </span>
            </button>
          );
        })}
      </div>
      {valor !== "aberto" ? (
        <p className={styles.apoioParticipacao}>
          <span className="material-symbols-outlined" aria-hidden>
            visibility_off
          </span>
          Quem ainda não entrou vê só o dia: horário, local e recados ficam escondidos. Sem ingresso.
        </p>
      ) : null}
    </div>
  );
};
