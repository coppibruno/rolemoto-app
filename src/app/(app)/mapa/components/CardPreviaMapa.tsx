"use client";

import Link from "next/link";
import { FaixaOferta } from "@/components/oferta-local/FaixaOferta";
import { SeloParceiro } from "@/components/oferta-local/SeloParceiro";
import { ICONE_TIPO, COR_TIPO, ROTULO_TIPO, distanciaKm, type CardMapa, type Coord, type PinoMapa } from "@/lib/mapa/tipos";
import { LABELS_CATEGORIA_LOCAL } from "../../feed/constants";
import { formatarKm, formatarQuando, statusAberto } from "../formatar";
import styles from "../mapa.module.css";

type Props = {
  pino: PinoMapa;
  card: CardMapa | null;
  erro: boolean;
  origem: Coord | null;
  onFechar: () => void;
  onTentarDeNovo: () => void;
  /** Rolê: a rota pelas ruas ainda está chegando. */
  tracando?: boolean;
};

export const destinoDoCard = (pino: Pick<PinoMapa, "tipo" | "id">): string => {
  switch (pino.tipo) {
    case "role":
      // Mesma tela de detalhe e compartilhar dos cards do Explorar. `/participar` é o fluxo de
      // ENTRAR: abri-lo já cria o pedido de vaga, então nunca é destino de "ver detalhes".
      return `/r/${pino.id}`;
    case "evento":
      return `/eventos/${pino.id}`;
    case "servico":
      return `/servicos/${pino.id}`;
    case "rotabiker":
      return `/locais/${pino.id}`;
    default:
      return `/locais/${pino.id}`;
  }
};

const Selo = ({ texto, vivo }: { texto: string; vivo?: boolean }) => (
  <span className={vivo ? styles.seloVivo : styles.selo}>{texto}</span>
);

const Linhas = ({ card, pino, origem }: { card: CardMapa; pino: PinoMapa; origem: Coord | null }) => {
  if (card.tipo === "role") {
    return (
      <>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>schedule</span>
          {formatarQuando(card.inicio, card.saidaOculta)}
        </p>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>route</span>
          {card.saidaOculta ? "Saída revelada aos confirmados" : card.saida.nome || card.saida.endereco}
          {" → "}
          {card.destino.nome}
        </p>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>straighten</span>
          {formatarKm(card.rotaKm)} de rota · {card.organizador}
          {card.motoclubeSigla ? ` · ${card.motoclubeSigla}` : ""} · {card.confirmados} confirmados
        </p>
      </>
    );
  }
  if (card.tipo === "evento") {
    return (
      <>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>schedule</span>
          {card.serieDia ? `${card.serieDia} · ` : ""}
          {formatarQuando(card.inicio)}
        </p>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>place</span>
          {card.local.nome}
        </p>
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>groups</span>
          {card.confirmados} confirmados · {card.gratis ? "Entrada franca" : "Ingresso"}
        </p>
      </>
    );
  }
  return (
    <>
      {card.tipo === "rotabiker" ? (
        <p className={styles.linha}>
          <span className="material-symbols-outlined" aria-hidden>flag</span>
          {card.rotaBikerNumero ? `Monumento Rota Biker nº ${card.rotaBikerNumero}` : "Parada Rota Biker"}
        </p>
      ) : null}
      <p className={styles.linha}>
        <span className="material-symbols-outlined" aria-hidden>category</span>
        {LABELS_CATEGORIA_LOCAL[card.categoria as keyof typeof LABELS_CATEGORIA_LOCAL] ?? card.categoria}
      </p>
      <p className={styles.linha}>
        <span className="material-symbols-outlined" aria-hidden>star</span>
        {card.totalAvaliacoes > 0 ?
          `${card.notaMedia.toFixed(1).replace(".", ",")} (${card.totalAvaliacoes})` :
          "Sem avaliações"}
        {" · "}
        {statusAberto(card)}
        {origem ? ` · ${formatarKm(distanciaKm(origem, pino))}` : ""}
      </p>
      {card.ofertaVigente ? <FaixaOferta oferta={card.ofertaVigente} /> : null}
    </>
  );
};

/** Card de prévia (Q7): abre embaixo no 1º toque; tocar nele leva ao detalhe. */
export const CardPreviaMapa = ({
  pino,
  card,
  erro,
  origem,
  onFechar,
  onTentarDeNovo,
  tracando,
}: Props) => {
  const cor = COR_TIPO[pino.tipo];
  return (
    <aside className={styles.card} aria-label={`Prévia: ${pino.titulo}`} data-card-mapa>
      <button type="button" className={styles.cardFechar} onClick={onFechar} aria-label="Fechar prévia">
        <span className="material-symbols-outlined" aria-hidden>close</span>
      </button>
      <Link href={destinoDoCard(pino)} className={styles.cardCorpo}>
        <div className={styles.cardTopo}>
          <span className={styles.cardTipo} style={{ color: cor }}>
            <span className="material-symbols-outlined" aria-hidden>{ICONE_TIPO[pino.tipo]}</span>
            {ROTULO_TIPO[pino.tipo].replace(/s$/, "")}
          </span>
          {pino.aoVivo ? <Selo texto="AO VIVO" vivo /> : null}
          {card && "participando" in card && card.participando ? <Selo texto="Participando" /> : null}
          {card && "ofertaVigente" in card && card.ofertaVigente ? <SeloParceiro /> : null}
        </div>
        <h2 className={styles.cardTitulo}>{pino.titulo}</h2>
        {card ? (
          <Linhas card={card} pino={pino} origem={origem} />
        ) : erro ? null : (
          <p className={styles.linha}>Carregando…</p>
        )}
        {tracando ? <p className={styles.linha}>Traçando a rota…</p> : null}
        <span className={styles.cardVer} style={{ color: cor }}>
          Ver detalhes
          <span className="material-symbols-outlined" aria-hidden>arrow_forward</span>
        </span>
      </Link>
      {erro ? (
        <button type="button" className={styles.cardRetry} onClick={onTentarDeNovo}>
          Não foi possível carregar os detalhes. Tentar de novo
        </button>
      ) : null}
    </aside>
  );
};
