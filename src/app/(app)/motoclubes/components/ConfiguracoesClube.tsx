"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { temPermissao } from "@/lib/organizador";
import type { TipoClube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import styles from "../motoclubes.module.css";

type Props = {
  slug: string;
  tipo: TipoClube;
  chatAberto: boolean;
  onMudou: () => void;
};

/** SPEC 086 — o líder troca o tipo do clube e abre ou fecha o chat. */
export const ConfiguracoesClube = ({ slug, tipo, chatAberto, onMudou }: Props) => {
  const { usuario, recarregarPerfil } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const podeMotoclube = temPermissao(usuario, "criarMotoclube");

  const salvar = async (dados: Record<string, unknown>) => {
    setOcupado(true);
    setErro(null);
    try {
      await motoclubeService.editar(slug, dados);
      await recarregarPerfil();
      onMudou();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível salvar.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className={styles.secao} aria-label="Configurações">
      <h2 className={styles.tituloSecao}>Configurações</h2>
      <div className={styles.campo}>
        <span className={styles.rotulo}>Chat do clube</span>
        <div className={styles.chips} role="tablist">
          {[
            { aberto: false, rotulo: "Só a diretoria escreve" },
            { aberto: true, rotulo: "Todos escrevem" },
          ].map((o) => (
            <button
              key={String(o.aberto)}
              type="button"
              role="tab"
              aria-selected={chatAberto === o.aberto}
              disabled={ocupado}
              className={`${styles.chip} ${chatAberto === o.aberto ? styles.chipAtivo : ""}`}
              onClick={() => chatAberto !== o.aberto && void salvar({ chatAberto: o.aberto })}
            >
              {o.rotulo}
            </button>
          ))}
        </div>
        <span className={styles.dica}>
          O líder e os admins sempre escrevem e enviam avisos, com o chat aberto ou fechado.
        </span>
      </div>
      <div className={styles.campo}>
        <span className={styles.rotulo}>Tipo</span>
        <div className={styles.chips} role="tablist">
          {(["motoclube", "grupo"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tipo === t}
              disabled={ocupado || (t === "motoclube" && !podeMotoclube && tipo !== "motoclube")}
              className={`${styles.chip} ${tipo === t ? styles.chipAtivo : ""}`}
              onClick={() => tipo !== t && void salvar({ tipo: t })}
            >
              {t === "motoclube" ? "Motoclube" : "Grupo"}
            </button>
          ))}
        </div>
        <span className={styles.dica}>
          {tipo === "grupo"
            ? "Grupo: a pessoa pede para entrar. Virar Motoclube recusa os pedidos pendentes."
            : "Motoclube: entrada só por convite. Virar Grupo libera pedidos de entrada."}
        </span>
      </div>
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
