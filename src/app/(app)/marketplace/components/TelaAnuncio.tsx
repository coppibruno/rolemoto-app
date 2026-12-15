"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SheetDenuncia } from "@/app/(app)/moderacao/components/SheetDenuncia";
import { CarrosselFotos } from "@/app/(app)/components/CarrosselFotos";
import { ApiError } from "@/lib/api";
import { compartilharArquivo } from "@/lib/compartilhar";
import { imagemNativaDisponivel } from "@/lib/compartilhar-imagem-nativo";
import { desdeQuando, formatarKm, formatarPreco } from "@/lib/marketplace/formato";
import { origemConvite } from "@/lib/origem-convite";
import {
  AVISO_SEGURANCA,
  CHIPS_INTERESSE,
  ROTULO_CONDICAO,
  ROTULO_DOCUMENTACAO,
  ROTULO_ESTADO,
  ROTULO_MOTIVO_FILA,
  TEXTO_INTERESSE_PADRAO,
  type DetalheAnuncio,
  type EstadoAnuncio,
} from "@/types/marketplace";
import { useAuth } from "@/hooks/useAuth";
import { nomeCategoria, useCategorias } from "../hooks/useCategorias";
import { marketplaceService } from "../services/marketplace.service";
import { AvisoNaoLiberado } from "./AvisoNaoLiberado";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import { FolhaVendido } from "./FolhaVendido";
import styles from "../marketplace.module.css";

type Props = { anuncioId: string };

/** SPEC 084 — `/marketplace/[id]`. */
export const TelaAnuncio = ({ anuncioId }: Props) => {
  const router = useRouter();
  const { usuario, loading } = useAuth();
  const liberado = usuario?.marketplaceLiberado === true;
  const categorias = useCategorias(liberado);
  const [detalhe, setDetalhe] = useState<DetalheAnuncio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState(TEXTO_INTERESSE_PADRAO);
  const [enviando, setEnviando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [denunciando, setDenunciando] = useState(false);
  const [vendendo, setVendendo] = useState(false);
  const [compartilhando, setCompartilhando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setDetalhe(await marketplaceService.detalhe(anuncioId));
      setErro(null);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível carregar o anúncio.");
    }
  }, [anuncioId]);

  useEffect(() => {
    if (liberado) void carregar();
  }, [liberado, carregar]);

  if (loading) return <p className={styles.aviso}>Carregando…</p>;
  if (!liberado) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Anúncio" hrefVoltar="/marketplace" />
        <AvisoNaoLiberado />
      </div>
    );
  }

  if (erro || !detalhe) {
    return (
      <div className={styles.tela}>
        <CabecalhoMarketplace titulo="Anúncio" hrefVoltar="/marketplace" />
        {erro ? (
          <div className={styles.vazio}>
            <span className="material-symbols-outlined" aria-hidden>block</span>
            <p>{erro}</p>
            <Link href="/marketplace" className={styles.botaoSecundario}>Ver outros anúncios</Link>
          </div>
        ) : (
          <p className={styles.aviso}>Carregando…</p>
        )}
      </div>
    );
  }

  const { anuncio, vendedor, souVendedor } = detalhe;
  const disponivel = anuncio.estado === "ativo" || anuncio.estado === "reservado";

  const alternarSalvo = async () => {
    const proximo = !detalhe.salvo;
    setDetalhe({ ...detalhe, salvo: proximo });
    try {
      await marketplaceService.salvar(anuncio.id, proximo);
    } catch {
      setDetalhe({ ...detalhe, salvo: !proximo });
    }
  };

  const urlAnuncio = `${origemConvite()}/m/${anuncio.id}`;
  const textoCompartilhar = `${anuncio.titulo} por ${formatarPreco(anuncio.preco)} no Rolemoto\n${urlAnuncio}`;

  /** Menu nativo do celular (apps, copiar link…). Sem ele, abre o modal próprio. */
  const compartilhar = async () => {
    try {
      if (imagemNativaDisponivel() && anuncio.fotos[0]) {
        const resposta = await fetch(anuncio.fotos[0].url);
        const blob = await resposta.blob();
        const arquivo = new File([blob], `anuncio-${anuncio.id}.jpg`, { type: "image/jpeg" });
        const r = await compartilharArquivo(arquivo, textoCompartilhar);
        if (r === "compartilhado" || r === "cancelado") return;
      } else if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: anuncio.titulo, text: textoCompartilhar });
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    setCompartilhando(true);
  };

  const copiarLink = async () => {
    setCompartilhando(false);
    try {
      await navigator.clipboard.writeText(urlAnuncio);
      setAviso("Link copiado");
    } catch {
      setAviso("Não foi possível copiar o link");
    }
  };

  const abrirWhatsapp = () => {
    setCompartilhando(false);
    const wa = `https://wa.me/?text=${encodeURIComponent(textoCompartilhar)}`;
    if (!window.open(wa, "_blank", "noopener,noreferrer")) {
      window.location.assign(wa);
    }
  };

  const tenhoInteresse = async () => {
    if (enviando || !texto.trim()) return;
    setEnviando(true);
    setErroAcao(null);
    try {
      const r = await marketplaceService.interesse(anuncio.id, texto.trim());
      router.push(`/marketplace/mensagens/${r.conversaId}`);
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível enviar.");
      setEnviando(false);
    }
  };

  const acao = async (fn: () => Promise<unknown>, sucesso?: string) => {
    setErroAcao(null);
    try {
      await fn();
      if (sucesso) setAviso(sucesso);
      await carregar();
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível concluir.");
    }
  };

  const mudarEstado = (estado: EstadoAnuncio, vendidoPara?: string) =>
    acao(() => marketplaceService.mudarEstado(anuncio.id, estado, vendidoPara), `Anúncio ${ROTULO_ESTADO[estado].toLowerCase()}`);

  const apagar = async () => {
    if (!window.confirm("Apagar este anúncio e as fotos? Isso não pode ser desfeito.")) return;
    try {
      await marketplaceService.apagar(anuncio.id);
      router.replace("/marketplace/meus-anuncios");
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível apagar.");
    }
  };

  const campos: [string, string][] = [];
  campos.push(["Categoria", nomeCategoria(categorias, anuncio.categoria, anuncio.subcategoria)]);
  if (anuncio.moto) {
    campos.push(["Marca", anuncio.moto.marcaNome], ["Modelo", anuncio.moto.modeloNome]);
    campos.push(["Ano", String(anuncio.moto.ano)], ["Quilometragem", formatarKm(anuncio.moto.km)]);
    campos.push(["Documentação", ROTULO_DOCUMENTACAO[anuncio.moto.documentacao]]);
    if (anuncio.moto.cilindrada) campos.push(["Cilindrada", `${anuncio.moto.cilindrada} cc`]);
    if (anuncio.moto.cor) campos.push(["Cor", anuncio.moto.cor]);
    if (anuncio.moto.unicoDono) campos.push(["Único dono", "Sim"]);
    if (anuncio.moto.revisoesConcessionaria) campos.push(["Revisões", "Na concessionária"]);
  } else {
    if (anuncio.condicao) campos.push(["Condição", ROTULO_CONDICAO[anuncio.condicao]]);
    if (anuncio.tamanho) campos.push(["Tamanho", anuncio.tamanho]);
    if (anuncio.marcaItem) campos.push(["Marca", anuncio.marcaItem]);
  }
  campos.push(["Cidade", `${anuncio.cidade}/${anuncio.uf}`]);

  return (
    <div className={styles.tela}>
      <CabecalhoMarketplace
        titulo="Anúncio"
        hrefVoltar="/marketplace"
        acoes={
          <>
            {!souVendedor && disponivel ? (
              <button
                type="button"
                className={styles.botaoRedondo}
                aria-label={detalhe.salvo ? "Remover dos salvos" : "Salvar"}
                aria-pressed={detalhe.salvo}
                onClick={() => void alternarSalvo()}
              >
                <span
                  className="material-symbols-outlined"
                  aria-hidden
                  style={{
                    fontVariationSettings: detalhe.salvo ? "'FILL' 1" : undefined,
                    color: detalhe.salvo ? "var(--primary-container)" : undefined,
                  }}
                >
                  favorite
                </span>
              </button>
            ) : null}
            {disponivel ? (
              <button type="button" className={styles.botaoRedondo} aria-label="Compartilhar" onClick={() => void compartilhar()}>
                <span className="material-symbols-outlined" aria-hidden>share</span>
              </button>
            ) : null}
          </>
        }
      />

      {/* Mesmo carrossel do feed (pontos, contador e setas); a foto aparece inteira, sem corte. */}
      <CarrosselFotos
        fotos={anuncio.fotos.map((f) => f.url)}
        alt={anuncio.titulo}
        ajuste="contain"
        className={styles.fotoAnuncio}
      />

      <div className={styles.selos}>
        {anuncio.estado !== "ativo" ? (
          <span className={styles.seloInfo} style={{ background: "var(--secondary-container)", color: "#1c1917" }}>
            {ROTULO_ESTADO[anuncio.estado]}
          </span>
        ) : null}
        {anuncio.negociavel ? <span className={styles.seloInfo}>Negociável</span> : null}
        {anuncio.aceitaTroca ? <span className={styles.seloInfo}>Aceita troca</span> : null}
        {anuncio.enviaBrasil ? <span className={styles.seloInfo}>Envia para todo o Brasil</span> : null}
      </div>

      <p className={styles.precoGrande}>{formatarPreco(anuncio.preco)}</p>
      <h2 className={styles.tituloAnuncio}>{anuncio.titulo}</h2>

      {aviso ? <p className={styles.aviso} role="status">{aviso}</p> : null}

      {souVendedor ? (
        <section className={styles.secao} aria-label="Ações do vendedor">
          {anuncio.estado === "em_analise" ? (
            <div className={styles.avisoCaixa}>
              <span className="material-symbols-outlined" aria-hidden>hourglass_top</span>
              <span>Em análise. Avisamos quando estiver no ar.</span>
            </div>
          ) : null}
          {anuncio.estado === "recusado" && anuncio.motivoRecusa ? (
            <p className={styles.motivo}>Não aprovado: {anuncio.motivoRecusa}</p>
          ) : null}
          {anuncio.expiraEm && disponivel ? (
            <span className={styles.meta}>
              Expira em {new Date(anuncio.expiraEm).toLocaleDateString("pt-BR")} ·{" "}
              {anuncio.qtdConversas} conversa(s) · {anuncio.qtdSalvos} salvo(s)
            </span>
          ) : null}
          <div className={styles.acoesLinha}>
            {anuncio.estado !== "vendido" && anuncio.estado !== "expirado" ? (
              <Link href={`/marketplace/${anuncio.id}/editar`} className={styles.botaoSecundario}>
                {anuncio.estado === "recusado" ? "Editar e reenviar" : "Editar"}
              </Link>
            ) : null}
            {anuncio.estado === "ativo" ? (
              <button type="button" className={styles.botaoSecundario} onClick={() => void mudarEstado("reservado")}>
                Marcar reservado
              </button>
            ) : null}
            {anuncio.estado === "reservado" || anuncio.estado === "pausado" ? (
              <button type="button" className={styles.botaoSecundario} onClick={() => void mudarEstado("ativo")}>
                {anuncio.estado === "pausado" ? "Reativar" : "Tirar a reserva"}
              </button>
            ) : null}
            {["ativo", "reservado", "pausado"].includes(anuncio.estado) ? (
              <button type="button" className={styles.botaoPrimario} onClick={() => setVendendo(true)}>
                Marcar vendido
              </button>
            ) : null}
            {anuncio.estado === "ativo" || anuncio.estado === "reservado" ? (
              <button type="button" className={styles.botaoSecundario} onClick={() => void mudarEstado("pausado")}>
                Pausar
              </button>
            ) : null}
            {["ativo", "reservado", "expirado"].includes(anuncio.estado) ? (
              <button
                type="button"
                className={styles.botaoSecundario}
                onClick={() => void acao(() => marketplaceService.renovar(anuncio.id), "Anúncio renovado por 30 dias")}
              >
                Renovar
              </button>
            ) : null}
            <button type="button" className={styles.botaoPerigo} onClick={() => void apagar()}>
              Apagar
            </button>
          </div>
          {anuncio.qtdConversas > 0 ? (
            <Link href="/marketplace/mensagens?aba=vendendo" className={styles.botaoTexto}>
              Ver conversas deste anúncio
            </Link>
          ) : null}
        </section>
      ) : null}

      {erroAcao ? <p className={styles.erroTexto} role="alert">{erroAcao}</p> : null}

      {!souVendedor ? (
        detalhe.minhaConversaId ? (
          <Link href={`/marketplace/mensagens/${detalhe.minhaConversaId}`} className={`${styles.botaoPrimario} ${styles.largo}`}>
            <span className="material-symbols-outlined" aria-hidden>forum</span>
            Ver conversa
          </Link>
        ) : disponivel ? (
          <section className={styles.caixaInteresse} aria-labelledby="titulo-interesse">
            <h2 id="titulo-interesse">
              <span className="material-symbols-outlined" aria-hidden>chat</span>
              Mande uma mensagem ao vendedor
            </h2>
            <textarea
              className={styles.campo}
              style={{ minHeight: 64 }}
              value={texto}
              maxLength={1000}
              aria-label="Mensagem ao vendedor"
              onChange={(e) => setTexto(e.target.value)}
            />
            <div className={`${styles.chips} ${styles.chipsQuebra}`}>
              {CHIPS_INTERESSE.map((c) => (
                <button key={c} type="button" className={styles.chip} onClick={() => setTexto(c)}>
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.botaoPrimario}
              disabled={enviando || !texto.trim()}
              onClick={() => void tenhoInteresse()}
            >
              {enviando ? "Enviando…" : "Tenho interesse"}
            </button>
          </section>
        ) : (
          <div className={styles.avisoCaixa}>
            <span className="material-symbols-outlined" aria-hidden>info</span>
            <span>Este anúncio não está mais disponível para novas conversas.</span>
          </div>
        )
      ) : null}

      <dl className={styles.campos}>
        {campos.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt>{rotulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>

      {anuncio.descricao ? <p className={styles.descricao}>{anuncio.descricao}</p> : null}

      {vendedor ? (
        <Link href={`/perfil/${vendedor.uid}`} className={styles.vendedor}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={vendedor.fotoUrl || "/icons/icon-192.png"} alt="" className={styles.avatar} />
          <span className={styles.vendedorInfo}>
            <span className={styles.vendedorNome}>{vendedor.apelido || vendedor.nome}</span>
            <span className={styles.meta}>
              {[vendedor.cidade, `no Rolemoto desde ${desdeQuando(vendedor.desde)}`].filter(Boolean).join(" · ")}
            </span>
            <span className={styles.meta}>
              {vendedor.motoclube ? `${vendedor.motoclube.nome} · ` : ""}
              {vendedor.anunciosAtivos} anúncio(s) ativo(s)
            </span>
          </span>
          <span className="material-symbols-outlined" aria-hidden>chevron_right</span>
        </Link>
      ) : null}

      <div className={styles.avisoCaixa}>
        <span className="material-symbols-outlined" aria-hidden>shield</span>
        <span>{AVISO_SEGURANCA}</span>
      </div>

      {anuncio.moderacao ? (
        <div className={styles.avisoCaixa}>
          <span className="material-symbols-outlined" aria-hidden>admin_panel_settings</span>
          <span>
            Moderação ({anuncio.moderacao.origem}): {anuncio.moderacao.veredito}
            {anuncio.moderacao.motivo ? ` — ${anuncio.moderacao.motivo}` : ""}
            {anuncio.moderacao.pendenteAdmin && anuncio.moderacao.motivoFila
              ? ` · na fila (${ROTULO_MOTIVO_FILA[anuncio.moderacao.motivoFila]})`
              : ""}
          </span>
        </div>
      ) : null}

      {!souVendedor ? (
        <button type="button" className={styles.botaoTexto} onClick={() => setDenunciando(true)}>
          Denunciar anúncio
        </button>
      ) : null}

      {compartilhando ? (
        <div className={styles.folhaFundo} onClick={() => setCompartilhando(false)}>
          <div
            className={styles.folha}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-compartilhar"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="titulo-compartilhar" className={styles.folhaTitulo}>
              Compartilhar anúncio
              <button
                type="button"
                className={styles.botaoRedondo}
                aria-label="Fechar"
                onClick={() => setCompartilhando(false)}
              >
                <span className="material-symbols-outlined" aria-hidden>close</span>
              </button>
            </h2>
            <button type="button" className={styles.itemMenu} onClick={() => void copiarLink()}>
              <span className="material-symbols-outlined" aria-hidden>link</span>
              Copiar link
            </button>
            <button type="button" className={styles.itemMenu} onClick={abrirWhatsapp}>
              <span className="material-symbols-outlined" aria-hidden>chat</span>
              Enviar pelo WhatsApp
            </button>
          </div>
        </div>
      ) : null}

      {denunciando ? (
        <SheetDenuncia
          alvoTipo="marketplace_anuncio"
          alvoId={anuncio.id}
          onFechar={() => setDenunciando(false)}
          onEnviado={(mensagem) => {
            setDenunciando(false);
            setAviso(mensagem);
          }}
        />
      ) : null}

      {vendendo ? (
        <FolhaVendido
          interessados={detalhe.interessados}
          onFechar={() => setVendendo(false)}
          onConfirmar={(uid) => {
            setVendendo(false);
            void mudarEstado("vendido", uid ?? undefined);
          }}
        />
      ) : null}
    </div>
  );
};
