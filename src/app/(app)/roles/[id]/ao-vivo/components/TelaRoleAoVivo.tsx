"use client";

import { BotaoSos } from "@/components/sos/BotaoSos";
import { FaixaSos } from "@/components/sos/FaixaSos";
import { useSosAbertos } from "@/components/sos/useSosAbertos";
import { useRoleAoVivo } from "../hooks/useRoleAoVivo";
import { BotaoEncerrar } from "./BotaoEncerrar";
import { CabecalhoAoVivo } from "./CabecalhoAoVivo";
import { ListaAtalhos } from "./ListaAtalhos";
import { PainelStatus } from "./PainelStatus";
import styles from "../ao-vivo.module.css";

type Props = {
  roleId: string;
};

export const TelaRoleAoVivo = ({ roleId }: Props) => {
  const central = useRoleAoVivo(roleId);
  const { dados } = central;
  // SPEC 073 — botão e faixa só com rolê ao vivo e `config/sos.ativo`.
  const sosDisponivel = Boolean(dados && dados.status === "ao_vivo" && dados.flags.sos);
  const { abertos: sosAbertos } = useSosAbertos(roleId, sosDisponivel);

  return (
    <div className={styles.tela}>
      <CabecalhoAoVivo />
      <div className={styles.corpo}>
        {central.carregando ? (
          <div className={styles.skeleton} aria-busy="true" aria-live="polite" />
        ) : null}

        {central.erro && !central.carregando ? (
          <div className={styles.estado} role="alert">
            <span className="material-symbols-outlined" aria-hidden>
              error
            </span>
            <p className={styles.estadoTitulo}>{central.erro}</p>
            <button type="button" className={styles.botaoEstado} onClick={central.recarregar}>
              Tentar de novo
            </button>
            <button type="button" className={styles.botaoEstado} onClick={central.voltar}>
              Voltar aos meus rolês
            </button>
          </div>
        ) : null}

        {!central.carregando && !central.erro && dados ? (
          <>
            <FaixaSos abertos={sosAbertos} />
            <PainelStatus dados={dados} desvioMs={central.desvioMs} />
            {sosDisponivel ? <BotaoSos roleId={roleId} /> : null}
            <ListaAtalhos dados={dados} />
            {central.erroAcao ? (
              <p className={styles.erroAcao} role="alert">
                {central.erroAcao}
              </p>
            ) : null}
            {dados.souLider && dados.status === "agendado" ? (
              <button
                type="button"
                className={styles.botaoIniciar}
                onClick={() => void central.iniciar()}
                disabled={central.iniciando}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  play_arrow
                </span>
                {central.iniciando ? "Iniciando…" : "Iniciar rolê"}
              </button>
            ) : null}
            {dados.souLider && dados.status === "ao_vivo" ? (
              <BotaoEncerrar
                encerrando={central.encerrando}
                onEncerrar={() => void central.encerrar()}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};
