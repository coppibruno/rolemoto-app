"use client";

import { Foto } from "@/components/fotos/Foto";
import { ComposerStory } from "@/app/(app)/stories/components/ComposerStory";
import { EntradaFotoStory } from "@/app/(app)/stories/components/EntradaFotoStory";
import { PlayerStories } from "@/app/(app)/components/PlayerStories";
import { useCarrosselStories } from "@/app/(app)/stories/hooks/useCarrosselStories";
import { nomeBolhaStory, rotuloBolhaStory, temAnelAceso } from "@/app/(app)/stories/pessoas-story";
import type { PessoaStory } from "@/types/story-local";
import styles from "./carrossel-stories.module.css";

const Bolha = ({
  pessoa,
  onAbrir,
}: {
  pessoa: PessoaStory;
  onAbrir: (pessoa: PessoaStory) => void;
}) => (
  <button
    type="button"
    className={styles.bolha}
    aria-label={rotuloBolhaStory(pessoa)}
    onClick={() => onAbrir(pessoa)}
  >
    <span className={`${styles.moldura} ${temAnelAceso(pessoa) ? styles.nova : ""}`}>
      {pessoa.fotoUrl ? (
        <Foto src={pessoa.fotoUrl} tamanho="mini" alt="" className={styles.foto} referrerPolicy="no-referrer" />
      ) : (
        <span className={styles.vazio} aria-hidden>
          <span className="material-symbols-outlined">person</span>
        </span>
      )}
    </span>
    <span className={styles.nome}>{nomeBolhaStory(pessoa)}</span>
  </button>
);

type Props = {
  /** Muda quando a tela pede para buscar os stories de novo (ex.: puxar para atualizar). */
  geracao?: number;
};

export const CarrosselStories = ({ geracao = 0 }: Props) => {
  const carrossel = useCarrosselStories(geracao);
  if (carrossel.carregando && !carrossel.eu) return null;

  return (
    <section aria-label="Stories">
      <ul className={styles.faixa}>
        {carrossel.eu ? (
          <li className={styles.item}>
            <Bolha pessoa={carrossel.eu} onAbrir={carrossel.abrir} />
            {/* Como no Instagram: o "+" sempre cria; a foto abre os stories já postados. */}
            <button
              type="button"
              className={styles.adicionar}
              aria-label="Adicionar story"
              onClick={carrossel.novaFoto}
            >
              <span className={styles.adicionarIcone}>
                <span className="material-symbols-outlined" aria-hidden>
                  add
                </span>
              </span>
            </button>
          </li>
        ) : null}
        {carrossel.outras.map((pessoa) => (
          <li key={pessoa.uid} className={styles.item}>
            <Bolha pessoa={pessoa} onAbrir={carrossel.abrir} />
          </li>
        ))}
      </ul>
      {carrossel.erro ? (
        <p className={styles.aviso}>
          Não foi possível abrir os stories.
          <button type="button" className={styles.tentar} onClick={carrossel.tentarDeNovo}>
            Tentar de novo
          </button>
        </p>
      ) : null}
      {carrossel.erroFoto ? <p className={styles.erroFoto} role="alert">{carrossel.erroFoto}</p> : null}
      <EntradaFotoStory captura={carrossel.captura} />
      {carrossel.arquivo ? (
        <ComposerStory
          arquivo={carrossel.arquivo}
          onDescartar={carrossel.descartar}
          onPublicada={carrossel.publicada}
        />
      ) : null}
      <PlayerStories
        aberto={carrossel.playerAberto}
        alvo={carrossel.alvoId ? { tipo: "usuario", id: carrossel.alvoId } : null}
        inicial={carrossel.inicial}
        destaqueId={carrossel.inicial?.id}
        comecarNoFim={carrossel.comecarNoFim}
        onTrocarPessoa={carrossel.trocarPessoa}
        onFechar={carrossel.fechar}
        onMudou={carrossel.recarregar}
      />
    </section>
  );
};
