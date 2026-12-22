"use client";

import { useEffect, useRef, useState } from "react";
import { MSG_GPS_NEGADO, MSG_GPS_TIMEOUT, mensagemErroGps, obterPosicao } from "@/lib/gps/gps";
import {
  buscarCidades,
  cidadeDaPosicao,
  type CidadeAnuncio,
} from "@/lib/marketplace/localizacao";
import styles from "../marketplace.module.css";

type Props = {
  valor: CidadeAnuncio | null;
  onChange: (valor: CidadeAnuncio | null) => void;
};

/** GPS → cidade, ou cidade digitada. O anúncio guarda só cidade/UF e coordenada arredondada. */
export const CampoCidade = ({ valor, onChange }: Props) => {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<CidadeAnuncio[]>([]);
  const [etapa, setEtapa] = useState<"gps" | "cidade" | null>(null);
  const blocoRef = useRef<HTMLDivElement>(null);
  // Já achou o ponto e só faltou a internet: a nova tentativa não espera o GPS de novo.
  const pontoRef = useRef<{ lat: number; lng: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // O aviso caía atrás do banner "Ao vivo": parecia que o toque não tinha feito nada.
  useEffect(() => {
    if (aviso) blocoRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [aviso]);

  useEffect(() => {
    if (termo.trim().length < 3) {
      setSugestoes([]);
      return;
    }
    const id = window.setTimeout(() => {
      void buscarCidades(termo).then(setSugestoes);
    }, 400);
    return () => window.clearTimeout(id);
  }, [termo]);

  const usarGps = async () => {
    setAviso(null);
    if (!pontoRef.current) {
      setEtapa("gps");
      try {
        const { coords } = await obterPosicao();
        pontoRef.current = { lat: coords.latitude, lng: coords.longitude };
      } catch (erro) {
        const motivo = mensagemErroGps(erro);
        setEtapa(null);
        setAviso(
          motivo === MSG_GPS_NEGADO
            ? "Autorize a localização ou digite a cidade."
            : motivo === MSG_GPS_TIMEOUT
              ? "O GPS demorou para responder. Tente de novo ou digite a cidade."
              : "Não deu para usar o GPS. Tente de novo ou digite a cidade.",
        );
        return;
      }
    }
    setEtapa("cidade");
    const cidade = await cidadeDaPosicao(pontoRef.current.lat, pontoRef.current.lng);
    setEtapa(null);
    if (!cidade) {
      setAviso("Achamos sua posição, mas não a cidade. Confira a internet e tente de novo, ou digite a cidade.");
      return;
    }
    pontoRef.current = null;
    onChange(cidade);
  };

  if (valor) {
    return (
      <div className={styles.avisoCaixa}>
        <span className="material-symbols-outlined" aria-hidden>location_on</span>
        <span style={{ flex: 1 }}>
          <strong>{valor.cidade}/{valor.uf}</strong>
          <br />
          Só a cidade aparece no anúncio, nunca o endereço.
        </span>
        <button type="button" className={styles.botaoTexto} onClick={() => onChange(null)}>
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div className={styles.secao} ref={blocoRef}>
      {aviso ? <p className={styles.erroTexto} role="alert">{aviso}</p> : null}
      <button
        type="button"
        className={styles.botaoSecundario}
        onClick={() => void usarGps()}
        disabled={etapa !== null}
      >
        <span className="material-symbols-outlined" aria-hidden>my_location</span>
        {etapa === "gps"
          ? "Achando você…"
          : etapa === "cidade"
            ? "Buscando sua cidade…"
            : aviso
              ? "Tentar de novo"
              : "Usar minha localização"}
      </button>
      <label className={styles.rotulo}>
        Ou digite a cidade
        <input
          className={styles.campo}
          value={termo}
          placeholder="Ex.: Joinville"
          onChange={(e) => setTermo(e.target.value)}
        />
      </label>
      {sugestoes.length > 0 ? (
        <div className={styles.sugestoes} role="listbox" aria-label="Cidades">
          {sugestoes.map((c) => (
            <button
              key={`${c.cidade}-${c.uf}`}
              type="button"
              role="option"
              aria-selected={false}
              className={styles.sugestao}
              onClick={() => {
                onChange(c);
                setTermo("");
              }}
            >
              {c.cidade}/{c.uf}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};
