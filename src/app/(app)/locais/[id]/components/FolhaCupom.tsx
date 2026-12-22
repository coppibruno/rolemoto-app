"use client";

import { useFocoModal } from "@/hooks/useFocoModal";
import { diaQueLibera, textoLimiteUso } from "@/lib/oferta-local";
import type { CupomOferta, OfertaLocal } from "@/types/oferta-local";
import { CUPOM_INSTRUCAO } from "../constants";
import { ConfirmarUsoCupom } from "./ConfirmarUsoCupom";
import styles from "../ofertas.module.css";

type Props = {
  localId: string;
  oferta: Pick<OfertaLocal, "titulo" | "rotulo">;
  cupom: CupomOferta | null;
  erro: string | null;
  onFechar: () => void;
  onUsado?: () => void;
};

export const FolhaCupom = ({ localId, oferta, cupom, erro, onFechar, onUsado }: Props) => {
  const folhaRef = useFocoModal(onFechar);

  return (
    <div className={styles.overlay} onClick={onFechar}>
      <div
        ref={folhaRef}
        className={styles.folha}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-folha-cupom"
        onClick={(e) => e.stopPropagation()}
      >
        <span className={styles.grip} aria-hidden />
        <p className={styles.folhaInstrucao}>{cupom?.uso.esgotado ? "Cupom já usado" : CUPOM_INSTRUCAO}</p>
        <h2 id="titulo-folha-cupom" className={styles.folhaTitulo}>
          {oferta.titulo} · {oferta.rotulo}
        </h2>
        {cupom?.uso.esgotado ? (
          <div className={styles.usoFeito} role="status">
            <span className="material-symbols-outlined" aria-hidden>
              {cupom.uso.liberaEm ? "event_repeat" : "check_circle"}
            </span>
            <strong>
              {cupom.uso.liberaEm ? `Volta em ${diaQueLibera(cupom.uso.liberaEm)}` : "Era de uso único"}
            </strong>
            <span>O limite é de {textoLimiteUso(cupom.limiteUso)}.</span>
          </div>
        ) : cupom ? (
          <>
            <p className={styles.folhaCodigo} aria-label={`Código ${cupom.codigo}`}>
              {cupom.codigo}
            </p>
            <p className={styles.folhaPiloto}>{cupom.piloto.nome}</p>
            {cupom.piloto.moto ? <p className={styles.folhaMoto}>{cupom.piloto.moto}</p> : null}
            <p className={styles.folhaRegra}>{cupom.regra}</p>
            {cupom.tetoDia ? (
              <p className={styles.folhaTeto}>Até {cupom.tetoDia} por dia</p>
            ) : null}
            {cupom.limiteUso ? <p className={styles.folhaTeto}>{textoLimiteUso(cupom.limiteUso)}</p> : null}
            <ConfirmarUsoCupom localId={localId} cupom={cupom} onUsado={onUsado} />
          </>
        ) : erro ? (
          <p className={styles.erro} role="alert">
            {erro}
          </p>
        ) : (
          <p className={styles.folhaCarregando} role="status">
            Abrindo cupom…
          </p>
        )}
        <button
          type="button"
          className={styles.botaoSecundario}
          onClick={onFechar}
          data-foco-inicial
        >
          Fechar
        </button>
      </div>
    </div>
  );
};
