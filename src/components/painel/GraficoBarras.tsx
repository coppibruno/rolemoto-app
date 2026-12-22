import styles from "./painel.module.css";

export type PontoGrafico = { rotulo: string; valor: number };

/** Barras por dia, sem biblioteca. Mesmo componente nos dois painéis. */
export const GraficoBarras = ({
  pontos,
  descricao,
}: {
  pontos: PontoGrafico[];
  descricao: string;
}) => {
  if (pontos.length === 0) return null;
  const maximo = Math.max(1, ...pontos.map((p) => p.valor));
  return (
    <div role="img" aria-label={descricao}>
      <ul className={styles.grafico}>
        {pontos.map((p) => (
          <li key={p.rotulo} className={styles.barraColuna} title={`${p.rotulo}: ${p.valor}`}>
            <span className={styles.barra} style={{ height: `${(p.valor / maximo) * 100}%` }} />
          </li>
        ))}
      </ul>
      <div className={styles.graficoEixo}>
        <span>{pontos[0].rotulo}</span>
        <span>{pontos[pontos.length - 1].rotulo}</span>
      </div>
    </div>
  );
};
