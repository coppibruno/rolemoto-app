"use client";

import { useEffect, useState } from "react";
import {
  buscarCidades,
  cidadeDaPosicao,
  posicaoAtual,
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
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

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
    setBuscandoGps(true);
    setAviso(null);
    const p = await posicaoAtual();
    const cidade = p ? await cidadeDaPosicao(p.lat, p.lng) : null;
    setBuscandoGps(false);
    if (!cidade) {
      setAviso("Não foi possível achar sua cidade pelo GPS. Digite o nome da cidade.");
      return;
    }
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
    <div className={styles.secao}>
      <button
        type="button"
        className={styles.botaoSecundario}
        onClick={() => void usarGps()}
        disabled={buscandoGps}
      >
        <span className="material-symbols-outlined" aria-hidden>my_location</span>
        {buscandoGps ? "Buscando sua cidade…" : "Usar minha localização"}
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
      {aviso ? <p className={styles.erroTexto}>{aviso}</p> : null}
    </div>
  );
};
