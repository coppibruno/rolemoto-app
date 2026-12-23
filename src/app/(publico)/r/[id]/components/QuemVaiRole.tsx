"use client";

import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { ModalParticipantes } from "@/components/participantes/ModalParticipantes";
import { useAuth } from "@/hooks/useAuth";
import type { TipoAlvoParticipantes } from "@/types/participante";
import type { CriadorPublico, ParticipanteDestaque } from "@/types/role-publico";
import { iniciaisDe } from "../constants";
import styles from "../convite-rota.module.css";

type Props = {
  criador: CriadorPublico;
  confirmados: number;
  destaques: ParticipanteDestaque[];
  /** Rótulo da contagem: "piloto confirmado" no rolê, "inscrito" no evento. Strings, não função: este componente é client e recebe props de um server component. */
  contaSingular?: string;
  contaPlural?: string;
  vazio?: string;
  papelCriador?: string;
  /** Logado, tocar nos confirmados abre a lista. */
  alvo?: { tipo: TipoAlvoParticipantes; id: string };
};

const Avatar = ({ fotoUrl, iniciais, grande }: { fotoUrl: string; iniciais: string; grande?: boolean }) =>
  fotoUrl ? (
    <Foto
      src={fotoUrl}
      tamanho="mini"
      alt=""
      className={grande ? styles.avatarGrande : styles.avatar}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className={grande ? styles.avatarGrande : styles.avatar} aria-hidden>
      {iniciais}
    </span>
  );


/** Quem organiza e quem já está confirmado. */
export const QuemVaiRole = ({
  criador,
  confirmados,
  destaques,
  contaSingular = "piloto confirmado",
  contaPlural = "pilotos confirmados",
  vazio = "Ninguém confirmado ainda. A primeira vaga é sua.",
  papelCriador = "Líder",
  alvo,
}: Props) => {
  const { firebaseUser } = useAuth();
  const [listaAberta, setListaAberta] = useState(false);
  const conta = (n: number) => `${n} ${n === 1 ? contaSingular : contaPlural}`;
  const clicavel = Boolean(alvo && firebaseUser && confirmados > 0);
  const nome = criador.nome.trim() || criador.apelido || "Piloto";
  const extra = Math.max(0, confirmados - destaques.length);
  const motos = [...new Set(destaques.map((d) => d.moto.trim()).filter(Boolean))].join(" · ");

  const conteudo = () =>
    confirmados > 0 ? (
      <>
        <div className={styles.pilha}>
          {destaques.map((p, i) => (
            <Avatar key={`${p.iniciais}-${i}`} fotoUrl={p.fotoUrl} iniciais={p.iniciais} />
          ))}
          {extra > 0 ? <span className={styles.avatar}>+{extra}</span> : null}
        </div>
        <div className={styles.comboioTexto}>
          <span className={styles.comboioConta}>{conta(confirmados)}</span>
          {motos ? <span className={styles.passoSub}>{motos}</span> : null}
        </div>
      </>
    ) : (
      <span className={styles.passoSub}>{vazio}</span>
    );

  return (
    <section className={styles.secao}>
      <h2 className={styles.secaoTitulo}>Quem vai</h2>
      <div className={styles.lider}>
        <Avatar fotoUrl={criador.fotoUrl} iniciais={iniciaisDe(criador.nome, criador.apelido)} grande />
        <div className={styles.liderTexto}>
          <span className={styles.liderNome}>{nome}</span>
          <span className={styles.liderMeta}>
            <span className={styles.liderPapel}>{papelCriador}</span>
            {criador.apelido ? ` · @${criador.apelido}` : ""}
            {criador.moto ? ` · ${criador.moto}` : ""}
          </span>
        </div>
      </div>
      {clicavel ? (
        <button
          type="button"
          className={`${styles.comboio} ${styles.comboioBotao}`}
          onClick={() => setListaAberta(true)}
          aria-label={`Ver ${conta(confirmados)}`}
        >
          {conteudo()}
          <span className={`material-symbols-outlined ${styles.comboioSeta}`} aria-hidden>
            chevron_right
          </span>
        </button>
      ) : (
        <div className={styles.comboio}>{conteudo()}</div>
      )}
      {listaAberta && alvo ? (
        <ModalParticipantes
          tipo={alvo.tipo}
          id={alvo.id}
          onFechar={() => setListaAberta(false)}
        />
      ) : null}
    </section>
  );
};
