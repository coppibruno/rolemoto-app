"use client";

import Link from "next/link";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { paramsDesbravado } from "@/lib/compartilhar/params-conteudo";
import { useAuth } from "@/hooks/useAuth";
import { textoPercentualEstado, ufsDoPlacar, textoPlacar } from "@/lib/desbravado/desbravado";
import { useDesbravado } from "@/app/(app)/mapa/hooks/useDesbravado";
import { FaixaBandeiras } from "../../[uid]/components/FaixaBandeiras";
import { FaixaConquistas } from "../../[uid]/components/FaixaConquistas";
import { usePerfilPublico } from "../../[uid]/hooks/usePerfilPublico";
import styles from "../conquistas.module.css";


const BotaoGravar = ({ texto = "Gravar meu primeiro rolê" }: { texto?: string }) => (
  <Link href="/gravar-role" className={styles.botaoGravar}>
    {texto}
  </Link>
);

/** SPEC 093 AB10 — Conquistas: bandeiras, onde já rodei e conquistas. */
export const TelaConquistas = () => {
  const { usuario } = useAuth();
  const { perfil, carregando } = usePerfilPublico(usuario?.uid ?? "");
  const desbravado = useDesbravado(true);
  const compartilhar = useCompartilhar(
    desbravado.dados && desbravado.malha ? paramsDesbravado(desbravado.dados, desbravado.malha) : null,
  );

  const placar = desbravado.dados?.placar;

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <Link href="/perfil" className={styles.voltar} aria-label="Voltar ao perfil">
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </Link>
        <h1 className={styles.titulo}>Conquistas</h1>
      </header>

      <section className={styles.bloco} aria-label="Bandeiras">
        {carregando && !perfil ? (
          <p className={styles.aviso}>Carregando…</p>
        ) : (
          <FaixaBandeiras bandeiras={perfil?.bandeiras} proprio />
        )}
      </section>

      <section className={styles.bloco} aria-label="Onde já rodei">
        <h2 className={styles.rotulo}>Onde já rodei</h2>
        {desbravado.erro ? (
          <button type="button" className={styles.botaoSecundario} onClick={desbravado.recarregar}>
            Não foi possível carregar. Tentar de novo
          </button>
        ) : desbravado.carregando && !placar ? (
          <p className={styles.aviso}>Carregando o seu mapa…</p>
        ) : !placar || placar.totalTracados === 0 ? (
          <div className={styles.vazio}>
            <p>Grave seu primeiro rolê para começar a pintar o mapa.</p>
            <BotaoGravar />
          </div>
        ) : (
          <>
            <p className={styles.placarTexto}>{textoPlacar(placar)}</p>
            <ul className={styles.ufs}>
              {ufsDoPlacar(placar.porEstado).map((uf) => (
                <li key={uf}>
                  <strong>{textoPercentualEstado(placar.porEstado, placar.totaisEstado, uf)}</strong>
                  <span>{uf}</span>
                </li>
              ))}
            </ul>
            <div className={styles.acoesLinha}>
              <Link href="/mapa?rodei=1" className={styles.botaoPrimario}>
                Ver no mapa
              </Link>
              <button type="button" className={styles.botaoSecundario} onClick={compartilhar.abrir}>
                Compartilhar
              </button>
            </div>
          </>
        )}
      </section>

      <section className={styles.bloco} aria-label="Conquistas">
        {carregando && !perfil ? (
          <p className={styles.aviso}>Carregando…</p>
        ) : (
          <FaixaConquistas conquistas={perfil?.conquistas ?? []} proprio />
        )}
      </section>

      <FolhaCompartilhar controle={compartilhar} />
    </div>
  );
};
