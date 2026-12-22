"use client";

import Link from "next/link";
import type { LocalFeedItem } from "@/types/local";
import type { PontoFeed, RaioKm } from "../types";
import { EstadoCarregando } from "./EstadoCarregando";
import { EstadoVazio } from "./EstadoVazio";
import { FaixaStories } from "./FaixaStories";
import { LocalCard } from "./LocalCard";
import styles from "../feed.module.css";

type Props = {
  itens: LocalFeedItem[];
  carregando: boolean;
  erro: string | null;
  semPonto: boolean;
  ponto: PontoFeed | null;
  raioKm: RaioKm;
  /** SPEC 091 AP3: admin ou quem tem `criarLocal` vê "Criar local". */
  podeCriar?: boolean;
  onTentarDeNovo: () => void;
};

export const ListaLocais = ({
  itens,
  carregando,
  erro,
  semPonto,
  ponto,
  raioKm,
  podeCriar = false,
  onTentarDeNovo,
}: Props) => {
  const mostrarVazio = !semPonto && !carregando && !erro && itens.length === 0;

  return (
    <section
      id="painel-locais"
      role="tabpanel"
      aria-labelledby="tab-locais"
      className={styles.lista}
      aria-busy={carregando}
    >
      {podeCriar ? (
        <div className={styles.fotosTopo}>
          <Link href="/criar-local" className={styles.botaoPublicarAlbum}>
            <span className="material-symbols-outlined" aria-hidden>
              add_business
            </span>
            Criar local
          </Link>
        </div>
      ) : null}
      <FaixaStories aba="locais" ponto={ponto} raioKm={raioKm} />
      {erro ? (
        <div className={styles.erro} role="alert">
          <span className="material-symbols-outlined">wifi_off</span>
          <p className={styles.erroTitulo}>{erro}</p>
          <button type="button" className={styles.botaoTentar} onClick={onTentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      ) : null}

      {carregando && itens.length === 0 ? <EstadoCarregando /> : null}
      {mostrarVazio ? <EstadoVazio aba="locais" raioKm={raioKm} /> : null}
      {!erro
        ? itens.map((local) => <LocalCard key={local.id} local={local} />)
        : null}
    </section>
  );
};
