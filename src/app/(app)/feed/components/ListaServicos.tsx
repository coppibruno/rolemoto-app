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
  admin: boolean;
  onTentarDeNovo: () => void;
};

/** SPEC 076 CR1/CR2 — só o admin cadastra; usuário comum não tem CTA. */
export const ListaServicos = ({
  itens,
  carregando,
  erro,
  semPonto,
  raioKm,
  admin,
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
        <>
          <EstadoVazio aba="servicos" raioKm={raioKm} />
          {admin ? (
            <Link href="/criar-servico" className={styles.botaoTentar}>
              Cadastrar serviço
            </Link>
          ) : null}
        </>
      ) : null}
      {!erro
        ? itens.map((servico) => <ServicoCard key={servico.id} servico={servico} />)
        : null}
    </section>
  );
};
