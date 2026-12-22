"use client";

import { useState } from "react";
import Link from "next/link";
import {
  formatarTempoTrecho,
  formatarVelocidadeConquista,
  hrefRanking,
  MAX_CONQUISTAS_VISIVEIS,
} from "@/lib/conquistas";
import type { ConquistaPerfil } from "@/types/conquista";
import styles from "../perfil-publico.module.css";

type Props = {
  conquistas: ConquistaPerfil[];
  /** No próprio perfil: botão "Ver conquistas" (tela /perfil/conquistas, SPEC 093 AB10) e chip que abre o placar (SPEC 058). */
  proprio?: boolean;
};

export const FaixaConquistas = ({ conquistas, proprio = false }: Props) => {
  const [expandido, setExpandido] = useState(false);
  if (conquistas.length === 0 && !proprio) return null;

  const visiveis = expandido ? conquistas : conquistas.slice(0, MAX_CONQUISTAS_VISIVEIS);
  const resto = conquistas.length - MAX_CONQUISTAS_VISIVEIS;

  return (
    <div className={styles.faixaSelos} aria-label="Conquistas do piloto">
      <div className={styles.topoConquistas}>
        {proprio ? (
          <Link href="/perfil/conquistas" className={styles.selosRotulo}>
            Conquistas
          </Link>
        ) : (
          <span className={styles.selosRotulo}>Conquistas</span>
        )}
        {proprio ? (
          <div className={styles.botoesConquistas}>
            <Link href="/perfil/conquistas" className={styles.botaoRanking}>
              <span className="material-symbols-outlined" aria-hidden>
                emoji_events
              </span>
              Ver conquistas
            </Link>
            <Link href="/ranking" className={styles.botaoRanking}>
              <span className="material-symbols-outlined" aria-hidden>
                leaderboard
              </span>
              Ranking
            </Link>
          </div>
        ) : null}
      </div>
      {conquistas.length === 0 && proprio ? (
        <div className={styles.vazio}>
          <p>Suas conquistas aparecem conforme você roda.</p>
          <Link href="/gravar-role" className={styles.botaoVazio}>
            Gravar meu primeiro rolê
          </Link>
        </div>
      ) : null}
      {visiveis.length > 0 ? (
        <ul className={styles.listaSelos}>
          {visiveis.map((conquista) => {
            const conteudo = (
              <>
                <span className="material-symbols-outlined" aria-hidden>
                  {conquista.tipo === "trecho" ? "flag" : "military_tech"}
                </span>
                <span className={styles.chipSeloNome}>{conquista.nome}</span>
                {conquista.tipo === "trecho" && typeof conquista.tempoSegundos === "number" ? (
                  <span className={styles.chipConquistaVelocidade}>
                    {formatarTempoTrecho(conquista.tempoSegundos)}
                  </span>
                ) : null}
                {conquista.tipo !== "trecho" && typeof conquista.velocidadeMaxKmh === "number" ? (
                  <span className={styles.chipConquistaVelocidade}>
                    {formatarVelocidadeConquista(conquista.velocidadeMaxKmh)}
                  </span>
                ) : null}
              </>
            );
            return (
              <li key={conquista.id} className={styles.itemConquista}>
                {proprio ? (
                  <Link
                    href={hrefRanking(conquista.id)}
                    className={`${styles.chipConquista} ${styles.chipConquistaLink}`}
                    title={conquista.nome}
                    aria-label={`Ranking de ${conquista.nome}`}
                  >
                    {conteudo}
                  </Link>
                ) : (
                  <span className={styles.chipConquista} title={conquista.nome}>
                    {conteudo}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {resto > 0 && !expandido ? (
        <button
          type="button"
          className={styles.botaoVerSelos}
          onClick={() => setExpandido(true)}
        >
          Ver todas
        </button>
      ) : null}
    </div>
  );
};
