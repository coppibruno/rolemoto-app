"use client";

import Link from "next/link";
import { FormularioCriarEvento } from "@/app/(app)/criar-evento/components/FormularioCriarEvento";
import styles from "@/app/(app)/criar-evento/criar-evento.module.css";
import { useDetalheEvento } from "../../hooks/useDetalheEvento";
import { EstadoCarregandoEvento, EstadoVazioEvento } from "../../components/EstadoDetalheEvento";

export const TelaEditarEvento = ({ id }: { id: string }) => {
  const { evento, carregando, erro } = useDetalheEvento(id);

  if (carregando) return <EstadoCarregandoEvento />;
  if (erro || !evento) return <EstadoVazioEvento mensagem={erro} />;

  const pode = evento.possoGerenciar === true && !evento.serieId;

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoInner}>
          <div className={styles.cabecalhoEsquerda}>
            <Link
              href={`/eventos/${encodeURIComponent(id)}`}
              className={styles.botaoVoltar}
              aria-label="Voltar para o evento"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </Link>
            <h1 className={styles.tituloPagina}>Editar evento</h1>
          </div>
        </div>
      </header>
      {pode ? (
        <FormularioCriarEvento eventoInicial={evento} />
      ) : (
        <EstadoVazioEvento mensagem="Você não pode editar este evento." />
      )}
    </div>
  );
};
