"use client";

import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import type { LinhaPiloto } from "@/types/seguir";
import type { RelacaoMochilinha } from "@/types/vinculo-mochilinha";
import { COPY_MOCHILINHA } from "../constants";
import { useBuscaPilotoMochilinha } from "../hooks/useBuscaPilotoMochilinha";
import { SeletorRelacao } from "./SeletorRelacao";
import styles from "../mochilinha.module.css";

type Props = {
  /** Devolve `true` quando o pedido foi aceito pela API. */
  onEnviar: (pilotoId: string, relacao: RelacaoMochilinha) => Promise<boolean>;
  ocupado?: boolean;
};

/** Busca de piloto (SPEC 053) + relação obrigatória → pedido de vínculo. */
export const EscolherPiloto = ({ onEnviar, ocupado }: Props) => {
  const busca = useBuscaPilotoMochilinha();
  const [escolhido, setEscolhido] = useState<LinhaPiloto | null>(null);
  const [relacao, setRelacao] = useState<RelacaoMochilinha | null>(null);

  const enviar = async () => {
    if (!escolhido || !relacao) return;
    const ok = await onEnviar(escolhido.uid, relacao);
    if (ok) {
      setEscolhido(null);
      setRelacao(null);
      busca.setTexto("");
    }
  };

  return (
    <div className={styles.secao}>
      <input
        type="search"
        className={styles.campoBusca}
        placeholder={COPY_MOCHILINHA.buscarPlaceholder}
        value={busca.texto}
        onChange={(e) => busca.setTexto(e.target.value)}
        disabled={ocupado}
        aria-label={COPY_MOCHILINHA.buscarPlaceholder}
      />
      {busca.fase === "curto" && !escolhido ? (
        <p className={styles.texto}>{COPY_MOCHILINHA.buscarDica}</p>
      ) : null}
      {busca.fase === "carregando" ? (
        <p className={styles.texto}>{COPY_MOCHILINHA.carregando}</p>
      ) : null}
      {busca.fase === "vazio" ? <p className={styles.texto}>{COPY_MOCHILINHA.buscarVazio}</p> : null}
      {busca.fase === "erro" ? (
        <p className={styles.texto} role="alert">
          {COPY_MOCHILINHA.erroAcao}
        </p>
      ) : null}
      {busca.itens.length > 0 ? (
        <ul className={styles.lista}>
          {busca.itens.map((pessoa) => {
            const ativo = escolhido?.uid === pessoa.uid;
            return (
              <li key={pessoa.uid}>
                <button
                  type="button"
                  className={`${styles.resultado} ${ativo ? styles.resultadoAtivo : ""}`}
                  aria-pressed={ativo}
                  onClick={() => setEscolhido(pessoa)}
                  disabled={ocupado}
                >
                  {pessoa.fotoUrl ? (
                    <Foto
                      src={pessoa.fotoUrl}
                      tamanho="mini"
                      alt=""
                      className={styles.avatar}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className={styles.avatarVazio} aria-hidden>
                      <span className="material-symbols-outlined">account_circle</span>
                    </span>
                  )}
                  <span className={styles.textos}>
                    <span className={styles.nome}>{pessoa.nome || pessoa.apelido}</span>
                    <span className={styles.detalhe}>
                      @{pessoa.apelido}
                      {pessoa.cidade ? ` · ${pessoa.cidade}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {escolhido ? (
        <>
          <h3 className={styles.tituloSecao}>{COPY_MOCHILINHA.relacaoTitulo}</h3>
          <SeletorRelacao valor={relacao} onChange={setRelacao} desabilitado={ocupado} />
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={() => void enviar()}
            disabled={ocupado || !relacao}
          >
            {COPY_MOCHILINHA.enviarPedido}
          </button>
        </>
      ) : null}
    </div>
  );
};
