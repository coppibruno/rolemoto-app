"use client";

import { useEffect, useState } from "react";
import { useFocoModal } from "@/hooks/useFocoModal";
import { rotuloRaio } from "@/lib/marketplace/formato";
import {
  FILTROS_VAZIOS,
  RAIOS_VITRINE,
  ROTULO_CONDICAO,
  type Categoria,
  type Condicao,
  type FiltrosVitrine,
  type MarcaMoto,
  type ModeloMoto,
} from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";
import styles from "../marketplace.module.css";

type Props = {
  filtros: FiltrosVitrine;
  categorias: Categoria[];
  semLocalizacao: boolean;
  onAplicar: (f: FiltrosVitrine) => void;
  onFechar: () => void;
};

export const SheetFiltros = ({ filtros, categorias, semLocalizacao, onAplicar, onFechar }: Props) => {
  const folhaRef = useFocoModal(onFechar);
  const [f, setF] = useState(filtros);
  const [marcas, setMarcas] = useState<MarcaMoto[]>([]);
  const [modelos, setModelos] = useState<ModeloMoto[]>([]);
  const categoria = categorias.find((c) => c.id === f.categoria);
  const motos = f.categoria === "motos";

  useEffect(() => {
    if (!motos || marcas.length > 0) return;
    marketplaceService.marcas().then((r) => setMarcas(r.marcas)).catch(() => undefined);
  }, [motos, marcas.length]);

  useEffect(() => {
    if (!motos || !f.marcaId) {
      setModelos([]);
      return;
    }
    marketplaceService.modelos(f.marcaId, "").then((r) => setModelos(r.modelos)).catch(() => undefined);
  }, [motos, f.marcaId]);

  const mudar = (parcial: Partial<FiltrosVitrine>) => setF((atual) => ({ ...atual, ...parcial }));

  return (
    <div className={styles.folhaFundo} onClick={onFechar}>
      <div
        className={styles.folha}
        ref={folhaRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-filtros"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-filtros" className={styles.folhaTitulo}>
          Filtros
          <button type="button" className={styles.botaoRedondo} aria-label="Fechar" onClick={onFechar}>
            <span className="material-symbols-outlined" aria-hidden>close</span>
          </button>
        </h2>

        <span className={styles.rotulo}>Distância{semLocalizacao ? " (ative a localização)" : ""}</span>
        <div className={`${styles.chips} ${styles.chipsQuebra}`}>
          {RAIOS_VITRINE.map((r) => (
            <button
              key={r}
              type="button"
              className={`${styles.chip} ${f.raioKm === r ? styles.chipAtivo : ""}`}
              aria-pressed={f.raioKm === r}
              onClick={() => mudar({ raioKm: r })}
            >
              {rotuloRaio(r)}
            </button>
          ))}
        </div>

        {categoria ? (
          <label className={styles.rotulo}>
            Subcategoria
            <select
              className={styles.campo}
              value={f.subcategoria}
              onChange={(e) => mudar({ subcategoria: e.target.value })}
            >
              <option value="">Todas</option>
              {categoria.subcategorias.map((s) => (
                <option key={s.id} value={s.id}>{s.nome}</option>
              ))}
            </select>
          </label>
        ) : null}

        <div className={styles.duasColunas}>
          <label className={styles.rotulo}>
            Preço mínimo (R$)
            <input
              className={styles.campo}
              inputMode="decimal"
              value={f.precoMin}
              onChange={(e) => mudar({ precoMin: e.target.value })}
            />
          </label>
          <label className={styles.rotulo}>
            Preço máximo (R$)
            <input
              className={styles.campo}
              inputMode="decimal"
              value={f.precoMax}
              onChange={(e) => mudar({ precoMax: e.target.value })}
            />
          </label>
        </div>

        {motos ? (
          <>
            <div className={styles.duasColunas}>
              <label className={styles.rotulo}>
                Marca
                <select
                  className={styles.campo}
                  value={f.marcaId}
                  onChange={(e) => mudar({ marcaId: e.target.value, modeloId: "" })}
                >
                  <option value="">Todas</option>
                  {marcas.map((m) => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
              </label>
              <label className={styles.rotulo}>
                Modelo
                <select
                  className={styles.campo}
                  value={f.modeloId}
                  disabled={!f.marcaId}
                  onChange={(e) => mudar({ modeloId: e.target.value })}
                >
                  <option value="">Todos</option>
                  {modelos.map((m) => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className={styles.duasColunas}>
              <label className={styles.rotulo}>
                Ano mínimo
                <input
                  className={styles.campo}
                  inputMode="numeric"
                  value={f.anoMin}
                  onChange={(e) => mudar({ anoMin: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                />
              </label>
              <label className={styles.rotulo}>
                Ano máximo
                <input
                  className={styles.campo}
                  inputMode="numeric"
                  value={f.anoMax}
                  onChange={(e) => mudar({ anoMax: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                />
              </label>
            </div>
            <label className={styles.rotulo}>
              Km máximo
              <input
                className={styles.campo}
                inputMode="numeric"
                value={f.kmMax}
                onChange={(e) => mudar({ kmMax: e.target.value })}
              />
            </label>
          </>
        ) : (
          <label className={styles.rotulo}>
            Condição
            <select
              className={styles.campo}
              value={f.condicao}
              onChange={(e) => mudar({ condicao: e.target.value as Condicao | "" })}
            >
              <option value="">Qualquer</option>
              {(Object.keys(ROTULO_CONDICAO) as Condicao[]).map((c) => (
                <option key={c} value={c}>{ROTULO_CONDICAO[c]}</option>
              ))}
            </select>
          </label>
        )}

        <label className={styles.opcao}>
          Só quem aceita troca
          <input
            type="checkbox"
            checked={f.aceitaTroca}
            onChange={(e) => mudar({ aceitaTroca: e.target.checked })}
          />
        </label>

        <div className={styles.linhaBotoes}>
          <button
            type="button"
            className={styles.botaoSecundario}
            onClick={() => setF({ ...FILTROS_VAZIOS, q: f.q, categoria: f.categoria, ordem: f.ordem })}
          >
            Limpar
          </button>
          <button type="button" className={styles.botaoPrimario} onClick={() => onAplicar(f)}>
            Ver anúncios
          </button>
        </div>
      </div>
    </div>
  );
};
