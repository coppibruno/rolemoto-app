import type { CriadorPublico, ParticipanteDestaque } from "@/types/role-publico";
import { iniciaisDe } from "../constants";
import styles from "../convite-rota.module.css";

type Props = {
  criador: CriadorPublico;
  confirmados: number;
  destaques: ParticipanteDestaque[];
};

const Avatar = ({ fotoUrl, iniciais, grande }: { fotoUrl: string; iniciais: string; grande?: boolean }) =>
  fotoUrl ? (
    <img
      src={fotoUrl}
      alt=""
      className={grande ? styles.avatarGrande : styles.avatar}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className={grande ? styles.avatarGrande : styles.avatar} aria-hidden>
      {iniciais}
    </span>
  );

/** O líder e quem já está confirmado no comboio. */
export const QuemVaiRole = ({ criador, confirmados, destaques }: Props) => {
  const nome = criador.nome.trim() || criador.apelido || "Piloto";
  const extra = Math.max(0, confirmados - destaques.length);
  const motos = [...new Set(destaques.map((d) => d.moto.trim()).filter(Boolean))].join(" · ");

  return (
    <section className={styles.secao}>
      <h2 className={styles.secaoTitulo}>Quem vai</h2>
      <div className={styles.lider}>
        <Avatar fotoUrl={criador.fotoUrl} iniciais={iniciaisDe(criador.nome, criador.apelido)} grande />
        <div className={styles.liderTexto}>
          <span className={styles.liderNome}>{nome}</span>
          <span className={styles.liderMeta}>
            <span className={styles.liderPapel}>Líder</span>
            {criador.apelido ? ` · @${criador.apelido}` : ""}
            {criador.moto ? ` · ${criador.moto}` : ""}
          </span>
        </div>
      </div>
      <div className={styles.comboio}>
        {confirmados > 0 ? (
          <>
            <div className={styles.pilha}>
              {destaques.map((p, i) => (
                <Avatar key={`${p.iniciais}-${i}`} fotoUrl={p.fotoUrl} iniciais={p.iniciais} />
              ))}
              {extra > 0 ? <span className={styles.avatar}>+{extra}</span> : null}
            </div>
            <div className={styles.comboioTexto}>
              <span className={styles.comboioConta}>
                {confirmados} {confirmados === 1 ? "piloto confirmado" : "pilotos confirmados"}
              </span>
              {motos ? <span className={styles.passoSub}>{motos}</span> : null}
            </div>
          </>
        ) : (
          <span className={styles.passoSub}>Ninguém confirmado ainda. A primeira vaga é sua.</span>
        )}
      </div>
    </section>
  );
};
