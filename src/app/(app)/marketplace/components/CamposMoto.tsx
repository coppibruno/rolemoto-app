"use client";

import { useEffect, useState } from "react";
import { normalizarBusca } from "@/lib/marketplace/texto";
import {
  ROTULO_DOCUMENTACAO,
  type Documentacao,
  type MarcaMoto,
  type ModeloMoto,
} from "@/types/marketplace";
import { MARCA_OUTRA, type EstadoForm } from "../hooks/useFormAnuncio";
import { marketplaceService } from "../services/marketplace.service";
import styles from "../marketplace.module.css";

type Props = {
  form: EstadoForm;
  mudar: (parcial: Partial<EstadoForm>) => void;
};

/** Motos: marca (FIPE, topo fixo) → modelo com busca → ano, km, documentação… Sem preço FIPE. */
export const CamposMoto = ({ form, mudar }: Props) => {
  const [marcas, setMarcas] = useState<MarcaMoto[]>([]);
  const [modelos, setModelos] = useState<ModeloMoto[]>([]);
  const [buscaModelo, setBuscaModelo] = useState("");
  const [digitarModelo, setDigitarModelo] = useState(Boolean(form.modeloNome && !form.modeloId));
  const marcaOutra = form.marcaId === MARCA_OUTRA;

  useEffect(() => {
    marketplaceService.marcas().then((r) => setMarcas(r.marcas)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!form.marcaId || marcaOutra || digitarModelo) {
      setModelos([]);
      return;
    }
    const id = window.setTimeout(() => {
      marketplaceService
        .modelos(form.marcaId, normalizarBusca(buscaModelo))
        .then((r) => setModelos(r.modelos))
        .catch(() => setModelos([]));
    }, 250);
    return () => window.clearTimeout(id);
  }, [form.marcaId, buscaModelo, marcaOutra, digitarModelo]);

  const escolherMarca = (id: string) => {
    const marca = marcas.find((m) => m.id === id);
    mudar({
      marcaId: id,
      marcaNome: id === MARCA_OUTRA ? "" : marca?.nome ?? "",
      modeloId: "",
      modeloNome: "",
    });
    setBuscaModelo("");
    setDigitarModelo(id === MARCA_OUTRA);
  };

  const topo = marcas.filter((m) => m.ordem < 1000);
  const resto = marcas.filter((m) => m.ordem >= 1000);

  return (
    <>
      <label className={styles.rotulo}>
        Marca
        <select className={styles.campo} value={form.marcaId} onChange={(e) => escolherMarca(e.target.value)}>
          <option value="">Escolha a marca</option>
          {topo.length > 0 ? (
            <optgroup label="Mais vendidas">
              {topo.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </optgroup>
          ) : null}
          {resto.length > 0 ? (
            <optgroup label="Todas as marcas">
              {resto.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </optgroup>
          ) : null}
          <option value={MARCA_OUTRA}>Outra (digitar)</option>
        </select>
      </label>

      {marcaOutra ? (
        <label className={styles.rotulo}>
          Nome da marca
          <input
            className={styles.campo}
            value={form.marcaNome}
            maxLength={40}
            onChange={(e) => mudar({ marcaNome: e.target.value })}
          />
        </label>
      ) : null}

      {form.marcaId ? (
        digitarModelo ? (
          <label className={styles.rotulo}>
            Modelo
            <input
              className={styles.campo}
              value={form.modeloNome}
              maxLength={80}
              placeholder="Ex.: CG 160 Titan"
              onChange={(e) => mudar({ modeloNome: e.target.value, modeloId: "" })}
            />
            {!marcaOutra ? (
              <button type="button" className={styles.botaoTexto} onClick={() => setDigitarModelo(false)}>
                Escolher da lista
              </button>
            ) : null}
          </label>
        ) : form.modeloId ? (
          <div className={styles.avisoCaixa}>
            <span className="material-symbols-outlined" aria-hidden>two_wheeler</span>
            <strong style={{ flex: 1 }}>{form.modeloNome}</strong>
            <button
              type="button"
              className={styles.botaoTexto}
              onClick={() => mudar({ modeloId: "", modeloNome: "" })}
            >
              Trocar
            </button>
          </div>
        ) : (
          <div className={styles.secao}>
            <label className={styles.rotulo}>
              Modelo
              <input
                className={styles.campo}
                value={buscaModelo}
                placeholder="Busque o modelo (ex.: cg 160)"
                onChange={(e) => setBuscaModelo(e.target.value)}
              />
            </label>
            {modelos.length > 0 ? (
              <div className={styles.sugestoes} role="listbox" aria-label="Modelos">
                {modelos.slice(0, 12).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className={styles.sugestao}
                    onClick={() => mudar({ modeloId: m.id, modeloNome: m.nome })}
                  >
                    {m.nome}
                  </button>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className={styles.botaoTexto}
              onClick={() => {
                setDigitarModelo(true);
                mudar({ modeloNome: buscaModelo, modeloId: "" });
              }}
            >
              Não achei, quero digitar o modelo
            </button>
          </div>
        )
      ) : null}

      <div className={styles.duasColunas}>
        <label className={styles.rotulo}>
          Ano
          <input
            className={styles.campo}
            inputMode="numeric"
            value={form.ano}
            placeholder="2022"
            onChange={(e) => mudar({ ano: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
        </label>
        <label className={styles.rotulo}>
          Quilometragem
          <input
            className={styles.campo}
            inputMode="numeric"
            value={form.km}
            placeholder="12000"
            onChange={(e) => mudar({ km: e.target.value.replace(/\D/g, "").slice(0, 7) })}
          />
        </label>
      </div>

      <label className={styles.rotulo}>
        Documentação
        <select
          className={styles.campo}
          value={form.documentacao}
          onChange={(e) => mudar({ documentacao: e.target.value as Documentacao })}
        >
          <option value="">Escolha</option>
          {(Object.keys(ROTULO_DOCUMENTACAO) as Documentacao[]).map((d) => (
            <option key={d} value={d}>{ROTULO_DOCUMENTACAO[d]}</option>
          ))}
        </select>
      </label>

      <div className={styles.duasColunas}>
        <label className={styles.rotulo}>
          Cilindrada (cc, opcional)
          <input
            className={styles.campo}
            inputMode="numeric"
            value={form.cilindrada}
            onChange={(e) => mudar({ cilindrada: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
        </label>
        <label className={styles.rotulo}>
          Cor (opcional)
          <input
            className={styles.campo}
            value={form.cor}
            maxLength={30}
            onChange={(e) => mudar({ cor: e.target.value })}
          />
        </label>
      </div>

      <label className={styles.opcao}>
        Único dono
        <input type="checkbox" checked={form.unicoDono} onChange={(e) => mudar({ unicoDono: e.target.checked })} />
      </label>
      <label className={styles.opcao}>
        Revisões na concessionária
        <input
          type="checkbox"
          checked={form.revisoesConcessionaria}
          onChange={(e) => mudar({ revisoesConcessionaria: e.target.checked })}
        />
      </label>

      <label className={styles.rotulo}>
        Complemento do título (opcional)
        <input
          className={styles.campo}
          value={form.complementoTitulo}
          maxLength={30}
          placeholder="Ex.: impecável, com baú"
          onChange={(e) => mudar({ complementoTitulo: e.target.value })}
        />
      </label>
    </>
  );
};
