"use client";

import { useState } from "react";
import { ModalConfirmar } from "@/components/confirmar/ModalConfirmar";
import { useAuth } from "@/hooks/useAuth";
import {
  descartarGravacaoPendente,
  salvarGravacaoNaConta,
  verificarGravacaoPendente,
} from "../../gravar-role/services/gravacao-pendente-logout";
import styles from "../perfil.module.css";

type Props = {
  desabilitado?: boolean;
};

export const BotaoSair = ({ desabilitado }: Props) => {
  const { logout } = useAuth();
  const [saindo, setSaindo] = useState(false);
  const [perguntando, setPerguntando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const sairDeVez = async () => {
    setSaindo(true);
    try {
      await logout();
    } finally {
      setSaindo(false);
    }
  };

  // SPEC 091 AP1: com gravação pendente, pergunta antes de sair.
  const aoTocar = async () => {
    setErro(null);
    setSaindo(true);
    const pendente = await verificarGravacaoPendente();
    setSaindo(false);
    if (pendente) {
      setPerguntando(true);
      return;
    }
    await sairDeVez();
  };

  const salvarESair = async () => {
    setSaindo(true);
    const ok = await salvarGravacaoNaConta();
    if (!ok) {
      setSaindo(false);
      setPerguntando(false);
      setErro("Não deu para salvar agora. Confira a internet e tente de novo.");
      return;
    }
    setPerguntando(false);
    await sairDeVez();
  };

  const descartarESair = async () => {
    setSaindo(true);
    await descartarGravacaoPendente().catch(() => undefined);
    setPerguntando(false);
    await sairDeVez();
  };

  return (
    <>
      <button
        type="button"
        className={styles.botaoSair}
        onClick={() => void aoTocar()}
        disabled={desabilitado || saindo}
      >
        <span className="material-symbols-outlined">logout</span>
        Sair da conta
      </button>
      {erro ? (
        <p role="alert" className={styles.erroSair}>
          {erro}
        </p>
      ) : null}
      {perguntando ? (
        <ModalConfirmar
          titulo="Você tem uma gravação"
          corpo="Salvar na sua conta ou descartar? Se sair sem decidir, ela continuaria neste celular."
          onFechar={() => setPerguntando(false)}
          acoes={[
            { rotulo: "Salvar na conta", principal: true, onClick: () => void salvarESair() },
            { rotulo: "Descartar", perigo: true, onClick: () => void descartarESair() },
            { rotulo: "Cancelar", onClick: () => setPerguntando(false) },
          ]}
        />
      ) : null}
    </>
  );
};
