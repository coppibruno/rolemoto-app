"use client";

import Link from "next/link";
import { useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { formatarKm, formatarPreco, precoParaCentavos } from "@/lib/marketplace/formato";
import {
  MAX_FOTOS_ANUNCIO,
  PROIBIDOS,
  ROTULO_CONDICAO,
  ROTULO_DOCUMENTACAO,
  type Condicao,
} from "@/types/marketplace";
import { nomeCategoria, useCategorias } from "../hooks/useCategorias";
import { PASSOS, useFormAnuncio } from "../hooks/useFormAnuncio";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import { CampoCidade } from "./CampoCidade";
import { CamposMoto } from "./CamposMoto";
import styles from "../marketplace.module.css";

type Props = { anuncioId?: string };

/** SPEC 084 — `/marketplace/novo` e `/marketplace/[id]/editar`: formulário em 5 passos. */
export const TelaFormAnuncio = ({ anuncioId }: Props) => {
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const categorias = useCategorias(liberado);
  const f = useFormAnuncio(anuncioId ?? null);
  const inputFotos = useRef<HTMLInputElement>(null);
  const inputCamera = useRef<HTMLInputElement>(null);
  const { form, mudar } = f;
  const categoria = categorias.find((c) => c.id === form.categoria);
  const motos = form.categoria === "motos";
  const edicao = Boolean(anuncioId);
  const titulo = edicao ? "Editar anúncio" : "Anunciar um item";

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!liberado) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo={titulo} hrefVoltar="/marketplace" />
        <AvisoNaoLiberado />
      </div>
    );
  }

  if (f.concluido) {
    const noAr = f.concluido.estado === "ativo" || f.concluido.estado === "reservado";
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo={titulo} hrefVoltar="/marketplace" />
        <div className={styles.sucesso}>
          <span className="material-symbols-outlined" aria-hidden>
            {noAr ? "check_circle" : "hourglass_top"}
          </span>
          <h2 className={styles.secaoTitulo}>{noAr ? "Anúncio atualizado" : "Em análise"}</h2>
          <p className={styles.aviso}>
            {noAr
              ? "As mudanças já estão no ar."
              : "Avisamos quando estiver no ar. Costuma levar só alguns minutos."}
          </p>
          <div className={styles.linhaBotoes} style={{ width: "100%" }}>
            <Link href="/marketplace/meus-anuncios" className={styles.botaoSecundario}>
              Meus anúncios
            </Link>
            <Link href={`/marketplace/${f.concluido.id}`} className={styles.botaoPrimario}>
              Ver anúncio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (f.carregando) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo={titulo} hrefVoltar="/marketplace" />
        <p className={styles.aviso}>Carregando…</p>
      </div>
    );
  }

  const ultimo = f.passo === PASSOS.length - 1;
  const preco = precoParaCentavos(form.preco);

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace
        titulo={titulo}
        hrefVoltar="/marketplace"
        acoes={<span className={styles.meta}>{f.passo + 1}/{PASSOS.length}</span>}
      />
      <div className={styles.passos} aria-hidden>
        {PASSOS.map((p, i) => (
          <span key={p} className={`${styles.passo} ${i <= f.passo ? styles.passoFeito : ""}`} />
        ))}
      </div>
      <h2 className={styles.secaoTitulo}>{PASSOS[f.passo]}</h2>

      {f.estadoOriginal === "recusado" && f.passo === 0 ? (
        <div className={styles.avisoCaixa}>
          <span className="material-symbols-outlined" aria-hidden>info</span>
          <span>Corrija o que foi apontado e publique de novo. O anúncio volta para análise.</span>
        </div>
      ) : null}

      {f.passo === 0 ? (
        <div className={styles.secao}>
          <div className={styles.listaEscolha} role="radiogroup" aria-label="Categoria">
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={form.categoria === c.id}
                className={`${styles.escolha} ${form.categoria === c.id ? styles.escolhaAtiva : ""}`}
                onClick={() => mudar({ categoria: c.id, subcategoria: "", tamanho: "" })}
              >
                <span className="material-symbols-outlined" aria-hidden>{c.icone}</span>
                {c.nome}
              </button>
            ))}
          </div>
          {categoria ? (
            <>
              <span className={styles.rotulo}>Subcategoria</span>
              <div className={`${styles.chips} ${styles.chipsQuebra}`}>
                {categoria.subcategorias.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`${styles.chip} ${form.subcategoria === s.id ? styles.chipAtivo : ""}`}
                    aria-pressed={form.subcategoria === s.id}
                    onClick={() => mudar({ subcategoria: s.id })}
                  >
                    {s.nome}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {f.passo === 1 ? (
        <div className={styles.secao}>
          <p className={styles.ajuda}>
            De 1 a {MAX_FOTOS_ANUNCIO} fotos. A primeira é a capa; use as setas para mudar a ordem.
          </p>
          <div className={styles.fotos}>
            {form.fotos.map((foto, i) => (
              <div key={foto.chave} className={styles.fotoItem}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={foto.previa} alt={`Foto ${i + 1}`} />
                {i === 0 ? <span className={styles.capaSelo}>Capa</span> : null}
                <div className={styles.fotoAcoes}>
                  <button
                    type="button"
                    aria-label={`Mover foto ${i + 1} para a esquerda`}
                    disabled={i === 0}
                    onClick={() => f.moverFoto(i, -1)}
                  >
                    <span className="material-symbols-outlined" aria-hidden>chevron_left</span>
                  </button>
                  <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => f.removerFoto(i)}>
                    <span className="material-symbols-outlined" aria-hidden>delete</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover foto ${i + 1} para a direita`}
                    disabled={i === form.fotos.length - 1}
                    onClick={() => f.moverFoto(i, 1)}
                  >
                    <span className="material-symbols-outlined" aria-hidden>chevron_right</span>
                  </button>
                </div>
              </div>
            ))}
            {form.fotos.length < MAX_FOTOS_ANUNCIO ? (
              <>
                <button type="button" className={styles.fotoAdicionar} onClick={() => inputCamera.current?.click()}>
                  <span className="material-symbols-outlined" aria-hidden>photo_camera</span>
                  Câmera
                </button>
                <button type="button" className={styles.fotoAdicionar} onClick={() => inputFotos.current?.click()}>
                  <span className="material-symbols-outlined" aria-hidden>photo_library</span>
                  Galeria
                </button>
              </>
            ) : null}
          </div>
          {/* O seletor de fotos do Android não oferece câmera: entrada própria com `capture`. */}
          <input
            ref={inputCamera}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              if (e.target.files) void f.adicionarFotos(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={inputFotos}
            type="file"
            accept="image/*"
            multiple
            hidden
            data-testid="input-fotos"
            onChange={(e) => {
              if (e.target.files) void f.adicionarFotos(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      ) : null}

      {f.passo === 2 ? (
        <div className={styles.secao}>
          {motos ? (
            <CamposMoto form={form} mudar={mudar} />
          ) : (
            <>
              <label className={styles.rotulo}>
                Título
                <input
                  className={styles.campo}
                  value={form.titulo}
                  maxLength={80}
                  placeholder="Ex.: Capacete LS2 Rapid tamanho 58"
                  onChange={(e) => mudar({ titulo: e.target.value })}
                />
              </label>
              <label className={styles.rotulo}>
                Condição
                <select
                  className={styles.campo}
                  value={form.condicao}
                  onChange={(e) => mudar({ condicao: e.target.value as Condicao })}
                >
                  <option value="">Escolha</option>
                  {(Object.keys(ROTULO_CONDICAO) as Condicao[]).map((c) => (
                    <option key={c} value={c}>{ROTULO_CONDICAO[c]}</option>
                  ))}
                </select>
              </label>
              {categoria && categoria.tamanhos.length > 0 ? (
                <label className={styles.rotulo}>
                  Tamanho (opcional)
                  <select
                    className={styles.campo}
                    value={form.tamanho}
                    onChange={(e) => mudar({ tamanho: e.target.value })}
                  >
                    <option value="">Não informar</option>
                    {categoria.tamanhos.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className={styles.rotulo}>
                Marca do item (opcional)
                <input
                  className={styles.campo}
                  value={form.marcaItem}
                  maxLength={40}
                  placeholder="Ex.: LS2, Alpinestars, Givi"
                  onChange={(e) => mudar({ marcaItem: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
      ) : null}

      {f.passo === 3 ? (
        <div className={styles.secao}>
          <label className={styles.rotulo}>
            Preço (R$)
            <input
              className={styles.campo}
              inputMode="decimal"
              value={form.preco}
              placeholder="Ex.: 1.500"
              onChange={(e) => mudar({ preco: e.target.value })}
            />
            {preco ? <span className={styles.meta}>{formatarPreco(preco)}</span> : null}
          </label>
          <label className={styles.opcao}>
            Preço negociável
            <input type="checkbox" checked={form.negociavel} onChange={(e) => mudar({ negociavel: e.target.checked })} />
          </label>
          <label className={styles.opcao}>
            Aceito troca
            <input type="checkbox" checked={form.aceitaTroca} onChange={(e) => mudar({ aceitaTroca: e.target.checked })} />
          </label>
          <label className={styles.opcao}>
            Envio para todo o Brasil
            <input type="checkbox" checked={form.enviaBrasil} onChange={(e) => mudar({ enviaBrasil: e.target.checked })} />
          </label>
          <label className={styles.rotulo}>
            Descrição (opcional)
            <textarea
              className={styles.campo}
              value={form.descricao}
              maxLength={2000}
              placeholder="Estado, tempo de uso, o que acompanha… Sem telefone nem link: combine pelo chat."
              onChange={(e) => mudar({ descricao: e.target.value })}
            />
          </label>
          <span className={styles.rotulo}>Cidade</span>
          <CampoCidade valor={form.local} onChange={(local) => mudar({ local })} />
        </div>
      ) : null}

      {ultimo ? (
        <div className={styles.secao}>
          <div className={styles.revisao}>
            {form.fotos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.fotos[0].previa} alt="Capa" className={styles.miniatura} />
            ) : null}
            <span className={styles.preco}>{preco ? formatarPreco(preco) : "Sem preço"}</span>
            <strong>
              {motos
                ? `${form.marcaNome} ${form.modeloNome} ${form.ano} ${form.complementoTitulo}`.trim()
                : form.titulo}
            </strong>
            <span className={styles.meta}>
              {nomeCategoria(categorias, form.categoria, form.subcategoria)} · {form.fotos.length} foto(s)
            </span>
            {motos ? (
              <span className={styles.meta}>
                {form.km ? formatarKm(Number(form.km)) : ""}
                {form.documentacao ? ` · Documentação ${ROTULO_DOCUMENTACAO[form.documentacao].toLowerCase()}` : ""}
              </span>
            ) : form.condicao ? (
              <span className={styles.meta}>{ROTULO_CONDICAO[form.condicao]}</span>
            ) : null}
            {form.local ? <span className={styles.meta}>{form.local.cidade}/{form.local.uf}</span> : null}
          </div>
          <div className={styles.avisoCaixa}>
            <span className="material-symbols-outlined" aria-hidden>gavel</span>
            <div>
              <strong>Não é permitido anunciar:</strong>
              <ul className={styles.termo}>
                {PROIBIDOS.map((p) => <li key={p}>{p}</li>)}
              </ul>
              Telefone, WhatsApp e links no texto não são aceitos: as conversas acontecem no chat do app.
            </div>
          </div>
          <label className={styles.opcao}>
            Li e aceito o termo de anúncio
            <input
              type="checkbox"
              checked={form.aceiteTermo}
              onChange={(e) => mudar({ aceiteTermo: e.target.checked })}
            />
          </label>
        </div>
      ) : null}

      {f.erro ? <p className={styles.erroTexto} role="alert">{f.erro}</p> : null}
      {f.progresso ? <p className={styles.aviso} aria-live="polite">{f.progresso}</p> : null}

      <div className={styles.rodapeFixo}>
        {f.passo > 0 ? (
          <button type="button" className={styles.botaoSecundario} onClick={f.voltar} disabled={f.enviando}>
            Voltar
          </button>
        ) : null}
        {ultimo ? (
          <button
            type="button"
            className={styles.botaoPrimario}
            onClick={() => void f.publicar(categoria)}
            disabled={f.enviando}
          >
            {f.enviando ? "Publicando…" : edicao ? "Salvar" : "Publicar"}
          </button>
        ) : (
          <button type="button" className={styles.botaoPrimario} onClick={() => f.avancar(categoria)}>
            Continuar
          </button>
        )}
      </div>
    </div>
  );
};
