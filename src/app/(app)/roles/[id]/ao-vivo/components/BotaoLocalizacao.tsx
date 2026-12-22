"use client";

import { useEmAndamento } from "@/app/(app)/components/em-andamento/EmAndamentoProvider";
import { useCompartilhamentoAoVivo } from "@/app/(app)/components/em-andamento/CompartilhamentoAoVivoProvider";
import type { RoleAoVivo } from "@/types/role";
import styles from "../ao-vivo.module.css";

type Props = {
  dados: RoleAoVivo;
};

/**
 * Botão principal da central (no corpo da tela: flutuando, cobria "Finalizar rolê"): liga ou desliga a localização do rolê sem passar
 * pela tela de telemetria. Espelha o estado do banner global (`compartilhando`).
 */
export const BotaoLocalizacao = ({ dados }: Props) => {
  const { role } = useEmAndamento();
  const { compartilhar, parar, parando, iniciando } = useCompartilhamentoAoVivo();

  const disponivel =
    dados.status === "ao_vivo" &&
    dados.role.localizacaoAoVivo &&
    dados.flags.comboio &&
    role?.id === dados.role.id;
  if (!disponivel || !role) return null;

  const ligado = role.compartilhando;
  return (
    <button
      type="button"
      className={`${styles.botaoLocalizacao} ${ligado ? styles.botaoLocalizacaoLigado : ""}`}
      onClick={() => void (ligado ? parar() : compartilhar())}
      disabled={parando || iniciando}
    >
      <span className="material-symbols-outlined" aria-hidden>
        {ligado ? "location_off" : "my_location"}
      </span>
      {iniciando ? "Iniciando…" : ligado ? "Parar localização" : "Iniciar localização"}
    </button>
  );
};
