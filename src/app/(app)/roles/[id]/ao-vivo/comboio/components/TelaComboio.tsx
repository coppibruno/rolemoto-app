"use client";

import Link from "next/link";
import { useState } from "react";
import { CabecalhoAoVivo } from "../../components/CabecalhoAoVivo";
import aoVivo from "../../ao-vivo.module.css";
import { COPY_COMBOIO } from "../constants";
import { foraDoComboio, textoAguardandoSinal } from "../formatar-comboio";
import { useComboio } from "../hooks/useComboio";
import { ItemComboioLinha } from "./ItemComboioLinha";
import { MapaComboio } from "./MapaComboio";
import styles from "../comboio.module.css";

type Props = { roleId: string };

type Aba = "mapa" | "fora";

export const TelaComboio = ({ roleId }: Props) => {
  const c = useComboio(roleId);
  const [aba, setAba] = useState<Aba>("mapa");
  const dados = c.dados;
  const agoraMs = Date.now() + c.desvioMs;
  const souLider = dados?.eu.souLider ?? false;
  const fora = dados ? foraDoComboio(dados.itens) : [];
  const listaVisivel = aba === "fora" && souLider ? fora : (dados?.itens ?? []);
  const aguardando = textoAguardandoSinal(dados?.aguardandoSinal ?? []);

  return (
    <div className={aoVivo.tela}>
      <CabecalhoAoVivo />
      <div className={aoVivo.corpo}>
        {c.carregando ? (
          <div className={aoVivo.skeleton} aria-busy="true" aria-live="polite" />
        ) : null}

        {c.erro && !c.carregando ? (
          <div className={aoVivo.estado} role="alert">
            <span className="material-symbols-outlined" aria-hidden>
              error
            </span>
            <p className={aoVivo.estadoTitulo}>{c.erro}</p>
            <button type="button" className={aoVivo.botaoEstado} onClick={c.recarregar}>
              Tentar de novo
            </button>
          </div>
        ) : null}

        {!c.carregando && !c.erro && dados && !c.aoVivo ? (
          <p className={styles.vazio}>{COPY_COMBOIO.naoAoVivo}</p>
        ) : null}

        {!c.carregando && !c.erro && dados && c.aoVivo ? (
          <>
            <label className={styles.interruptor}>
              <input
                type="checkbox"
                role="switch"
                className={styles.check}
                checked={c.compartilhando}
                disabled={c.alterando}
                onChange={() => void c.alternar()}
              />
              <span className={styles.textos}>
                <span className={styles.rotulo}>{COPY_COMBOIO.compartilhar}</span>
                <span className={styles.dica}>{COPY_COMBOIO.compartilharDica}</span>
              </span>
            </label>

            {c.compartilhando && c.canal === "web" ? (
              <p className={styles.aviso} role="note">
                <span className="material-symbols-outlined" aria-hidden>
                  info
                </span>
                {COPY_COMBOIO.avisoWeb}
              </p>
            ) : null}
            {c.compartilhando && c.canal === "app_tela_aberta" ? (
              <p className={styles.aviso} role="note">
                <span className="material-symbols-outlined" aria-hidden>
                  info
                </span>
                <span>
                  {COPY_COMBOIO.avisoAppSemGravar}{" "}
                  <Link href={`/gravar-role?roleId=${encodeURIComponent(roleId)}`}>
                    {COPY_COMBOIO.gravarEste}
                  </Link>
                </span>
              </p>
            ) : null}
            {c.semPermissao ? (
              <p className={aoVivo.erroAcao} role="alert">
                {COPY_COMBOIO.semPermissaoGps}
              </p>
            ) : null}
            {c.erroAcao ? (
              <p className={aoVivo.erroAcao} role="alert">
                {c.erroAcao}
              </p>
            ) : null}

            {souLider ? (
              <div className={styles.abas} role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === "mapa"}
                  className={`${styles.aba} ${aba === "mapa" ? styles.abaAtiva : ""}`}
                  onClick={() => setAba("mapa")}
                >
                  {COPY_COMBOIO.abaMapa}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={aba === "fora"}
                  className={`${styles.aba} ${aba === "fora" ? styles.abaAtiva : ""}`}
                  onClick={() => setAba("fora")}
                >
                  {COPY_COMBOIO.abaFora}
                  {fora.length > 0 ? <span className={styles.contador}>{fora.length}</span> : null}
                </button>
              </div>
            ) : null}

            {aba === "mapa" || !souLider ? (
              <MapaComboio itens={dados.itens} uid={c.uid} />
            ) : null}

            {aguardando && (c.compartilhando || souLider) ? (
              <p className={styles.aviso} role="status">
                <span className="material-symbols-outlined" aria-hidden>
                  satellite_alt
                </span>
                {aguardando}
              </p>
            ) : null}

            {!c.compartilhando && !souLider ? (
              <p className={styles.vazio}>{COPY_COMBOIO.ligueParaVer}</p>
            ) : listaVisivel.length === 0 ? (
              <p className={styles.vazio}>
                {aba === "fora" && souLider ? COPY_COMBOIO.foraVazio : COPY_COMBOIO.vazio}
              </p>
            ) : (
              <ul className={styles.lista} aria-live="polite">
                {listaVisivel.map((item) => (
                  <ItemComboioLinha
                    key={item.uid}
                    item={item}
                    agoraMs={agoraMs}
                    souEu={item.uid === c.uid}
                  />
                ))}
              </ul>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};
