"use client";

import { useCallback, useEffect, useState } from "react";
import { ModalEconomiaBateria } from "@/app/(app)/gravar-role/components/ModalEconomiaBateria";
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
  // Economia de bateria corta o GPS com a tela apagada: o "sim" só vale sem ela.
  const [economia, setEconomia] = useState(false);

  const alterar = useCallback(
    async (ativo: boolean) => {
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
          if (adapter.isNative() && (await adapter.economiaAfetaGps?.())) {
            setEconomia(true);
            return;
          }
        }
        await roleAoVivoService.consentirLocalizacao(roleId, ativo);
        setEconomia(false);
        setConsentiu(ativo);
      } catch {
        setErro("Não foi possível salvar sua escolha. Tente de novo.");
      } finally {
        setOcupado(false);
      }
    },
    [ocupado, roleId],
  );

  // Voltou dos ajustes com o aviso aberto: confere de novo e, sem a economia,
  // grava o "sim" sem precisar tocar outra vez.
  useEffect(() => {
    if (!economia) return;
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void alterar(true);
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [alterar, economia]);

  const abrirAjustesEconomia = async () => {
    const adapter = await obterAdapterGps();
    await adapter.abrirAjustesEconomia().catch(() => undefined);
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
      {economia ? (
        <ModalEconomiaBateria
          corpo="Com a economia de bateria, o celular desliga o GPS quando a tela apaga. Assim sua posição some do mapa do comboio no meio do rolê."
          dica="Desative a economia e volte aqui: a gente confere sozinho e confirma o compartilhamento."
          onDesativar={() => void abrirAjustesEconomia()}
          onFechar={() => setEconomia(false)}
        />
      ) : null}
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
