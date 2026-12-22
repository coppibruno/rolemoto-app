"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import type { Liberacao } from "@/lib/liberacao.service";
import { hojeYmdSaoPaulo } from "@/app/(app)/criar-role/montar-iso-saida";
import styles from "./painel.module.css";

type Props = {
  rotulo: string;
  inicial: Liberacao | null;
  onSalvar: (dados: { ativo: boolean; ate?: string | null }) => Promise<Liberacao>;
};

const vigente = (l: Liberacao | null): boolean =>
  Boolean(l?.ativo && (!l.ate || Date.parse(l.ate) > Date.now()));

/** Dia de Brasília: o fim do dia gravado em UTC já é o dia seguinte. */
const ymdSaoPaulo = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

const fimDoDia = (ymd: string): string => new Date(`${ymd}T23:59:59-03:00`).toISOString();

/** Liga/desliga o painel completo (assinante) à mão, com validade opcional. Só admin. */
export const SwitchPainelCompleto = ({ rotulo, inicial, onSalvar }: Props) => {
  const [plano, setPlano] = useState<Liberacao | null>(inicial);
  const [ate, setAte] = useState(inicial?.ate ? ymdSaoPaulo(inicial.ate) : "");
  /** O que foi pedido e ainda não voltou do servidor: o interruptor responde já no toque. */
  const [pedido, setPedido] = useState<boolean | null>(null);
  const ocupado = pedido !== null;
  const [erro, setErro] = useState<string | null>(null);

  const hoje = hojeYmdSaoPaulo();

  const salvar = async (ativo: boolean, validade: string) => {
    setPedido(ativo);
    setErro(null);
    try {
      setPlano(await onSalvar({ ativo, ate: ativo && validade ? fimDoDia(validade) : null }));
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não deu para salvar.");
    } finally {
      setPedido(null);
    }
  };

  const ligado = vigente(plano);

  // Salva ao escolher: no Android o campo não perde o foco quando o calendário fecha.
  const mudarValidade = (valor: string) => {
    setAte(valor);
    if (ligado && (!valor || valor >= hoje)) void salvar(true, valor);
  };

  return (
    <div className={styles.liberacao}>
      <label className={styles.linhaCampo}>
        <span>{rotulo}</span>
        <input
          type="checkbox"
          role="switch"
          checked={pedido ?? ligado}
          disabled={ocupado}
          onChange={(e) => void salvar(e.target.checked, ate >= hoje ? ate : "")}
        />
      </label>
      <label className={styles.linhaCampo}>
        <span>Vale até (opcional)</span>
        <input type="date" value={ate} min={hoje} onChange={(e) => mudarValidade(e.target.value)} />
      </label>
      <p className={styles.estadoLiberacao} role="status">
        {ocupado
          ? "Salvando…"
          : ligado
            ? `Liberado ${plano?.ate ? `até ${new Date(plano.ate).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "sem prazo"}.`
            : "Só o básico."}
      </p>
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
};
