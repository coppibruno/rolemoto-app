import styles from "./painel.module.css";

export type ItemMetrica = {
  rotulo: string;
  valor: number | string;
  apoio?: string;
};

/** Cartões de número (SPEC 091 AP13, SPEC 092 AM15): servem ao painel do evento e ao do negócio. */
export const CartoesMetrica = ({ itens }: { itens: ItemMetrica[] }) => (
  <ul className={styles.grade}>
    {itens.map((item) => (
      <li key={item.rotulo} className={styles.cartao}>
        <span className={styles.cartaoValor}>{item.valor}</span>
        <span className={styles.cartaoRotulo}>{item.rotulo}</span>
        {item.apoio ? <span className={styles.cartaoApoio}>{item.apoio}</span> : null}
      </li>
    ))}
  </ul>
);
