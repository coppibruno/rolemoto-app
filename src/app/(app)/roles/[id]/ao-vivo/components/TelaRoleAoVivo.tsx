"use client";

import { BotaoSos } from "@/components/sos/BotaoSos";
import { FaixaSos } from "@/components/sos/FaixaSos";
import { useSosAbertos } from "@/components/sos/useSosAbertos";
import { useEmAndamento } from "@/app/(app)/components/em-andamento/EmAndamentoProvider";
import { useCompartilhamentoAoVivo } from "@/app/(app)/components/em-andamento/CompartilhamentoAoVivoProvider";
import { CONFIRMAR_FINALIZAR } from "@/app/(app)/components/em-andamento/constants";
import { useRoleAoVivo } from "../hooks/useRoleAoVivo";
import { BotaoEncerrar } from "./BotaoEncerrar";
import { BotaoLocalizacao } from "./BotaoLocalizacao";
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
  const { recarregar: recarregarEmAndamento } = useEmAndamento();
  const {
    finalizar,
    finalizou,
    parando,
    liberarInicioDoRole,
    role: roleEmAndamento,
  } = useCompartilhamentoAoVivo();
  const minhaParticipacao = roleEmAndamento?.id === roleId;

  // Ao encerrar, fecha a localização e a gravação do líder e mostra o que gravou.
  const encerrar = async () => {
    const ok = await central.encerrar();
    if (!ok) return;
    if (minhaParticipacao) await finalizar();
    recarregarEmAndamento();
  };

  const finalizarParticipacao = () => {
    if (!dados || parando) return;
    const gravando = Boolean(roleEmAndamento?.compartilhando);
    if (!window.confirm(CONFIRMAR_FINALIZAR(dados.role.titulo, gravando))) return;
    void finalizar();
  };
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
            <BotaoLocalizacao dados={dados} />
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
                onClick={() =>
                  void (async () => {
                    if (!(await liberarInicioDoRole(dados.role.localizacaoAoVivo))) return;
                    await central.iniciar();
                  })()
                }
                disabled={central.iniciando}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  play_arrow
                </span>
                {central.iniciando ? "Iniciando…" : "Iniciar rolê"}
              </button>
            ) : null}
            {!dados.souLider && dados.status === "ao_vivo" && minhaParticipacao && !finalizou ? (
              <button
                type="button"
                className={styles.botaoEncerrar}
                onClick={finalizarParticipacao}
                disabled={parando}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  sports_score
                </span>
                {parando ? "Finalizando…" : "Finalizar meu rolê"}
              </button>
            ) : null}
            {dados.souLider && dados.status === "ao_vivo" ? (
              <BotaoEncerrar
                encerrando={central.encerrando}
                onEncerrar={() => void encerrar()}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};
