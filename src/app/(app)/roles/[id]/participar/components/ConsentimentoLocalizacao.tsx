"use client";

import { useState } from "react";
import { roleAoVivoService } from "@/lib/role-ao-vivo/role-ao-vivo.service";
import { obterAdapterGps } from "@/lib/telemetria/telemetria-gps.adapter";
import styles from "../confirmacao-role.module.css";

type Props = {
  roleId: string;
  /** Já consentiu antes (volta a abrir o detalhe). */
  inicial: boolean;
};

/**
 * SPEC 076 CR7 — pergunta ao entrar em rolê com localização em tempo real.
 * "Compartilhar quando começar" já pede a permissão, para não aparecer pedido
 * no meio da estrada.
 */
export const ConsentimentoLocalizacao = ({ roleId, inicial }: Props) => {
  const [consentiu, setConsentiu] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const alterar = async (ativo: boolean) => {
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    try {
      if (ativo) {
        const adapter = await obterAdapterGps();
        const ok = (await adapter.pedirPermissoes?.()) ?? true;
        if (!ok) {
          setErro("Sem a permissão de localização não dá para compartilhar. Libere nos ajustes.");
          return;
        }
      }
      await roleAoVivoService.consentirLocalizacao(roleId, ativo);
      setConsentiu(ativo);
    } catch {
      setErro("Não foi possível salvar sua escolha. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className={styles.consentimento} aria-labelledby="titulo-consentimento">
      <h3 id="titulo-consentimento" className={styles.consentimentoTitulo}>
        <span className="material-symbols-outlined" aria-hidden>
          share_location
        </span>
        Esse rolê tem localização em tempo real
      </h3>
      <p className={styles.consentimentoTexto}>
        Quando o rolê começar, o app grava sua rota e mostra sua posição para o grupo, para o
        líder saber se alguém ficou para trás. Para tudo quando o rolê acabar.
      </p>
      {erro ? <p className={styles.erroAcao}>{erro}</p> : null}
      <div className={styles.consentimentoAcoes}>
        <button
          type="button"
          className={consentiu ? styles.botaoSecundario : styles.botaoPrimario}
          onClick={() => void alterar(true)}
          disabled={ocupado || consentiu}
          aria-pressed={consentiu}
        >
          {consentiu ? "Vou compartilhar ✓" : "Compartilhar quando começar"}
        </button>
        <button
          type="button"
          className={styles.botaoSecundario}
          onClick={() => void alterar(false)}
          disabled={ocupado || !consentiu}
        >
          Agora não
        </button>
      </div>
    </section>
  );
};
