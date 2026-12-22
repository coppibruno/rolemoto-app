"use client";

import Link from "next/link";
import type { ServicoItem } from "@/types/local";
import { ServicoCard } from "../../servicos/components/ServicoCard";
import type { PontoFeed, RaioKm } from "../types";
import { EstadoCarregando } from "./EstadoCarregando";
import { EstadoVazio } from "./EstadoVazio";
import styles from "../feed.module.css";

type Props = {
  itens: ServicoItem[];
  carregando: boolean;
  erro: string | null;
  semPonto: boolean;
  ponto: PontoFeed | null;
  raioKm: RaioKm;
  /** SPEC 091 AP3: admin ou quem tem `criarServico` vê "Criar serviço". */
  podeCriar?: boolean;
  onTentarDeNovo: () => void;
};

/** SPEC 076 / SPEC 091 AP3 — "Criar serviço" no topo para admin e quem tem a permissão. */
export const ListaServicos = ({
  itens,
  carregando,
  erro,
  semPonto,
  raioKm,
  podeCriar = false,
  onTentarDeNovo,
}: Props) => {
  const mostrarVazio = !semPonto && !carregando && !erro && itens.length === 0;

  return (
    <section
      id="painel-servicos"
      role="tabpanel"
      aria-labelledby="tab-servicos"
      className={styles.lista}
      aria-busy={carregando}
    >
      {podeCriar ? (
        <div className={styles.fotosTopo}>
          <Link href="/criar-servico" className={styles.botaoPublicarAlbum}>
            <span className="material-symbols-outlined" aria-hidden>
              add_business
            </span>
            Criar serviço
          </Link>
        </div>
      ) : null}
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
      {mostrarVazio ? (
        <EstadoVazio aba="servicos" raioKm={raioKm} />
      ) : null}
      {!erro
        ? itens.map((servico) => <ServicoCard key={servico.id} servico={servico} />)
        : null}
    </section>
  );
};
