import { BotaoFotoAmpliavel } from "@/components/fotos/BotaoFotoAmpliavel";
import type { Localizacao } from "@/types/role";
import { desenharRota } from "../formatar-convite";
import styles from "../convite-rota.module.css";

const curto = (texto: string): string =>
  texto.length > 22 ? `${texto.slice(0, 21).trimEnd()}…` : texto;

type Props = {
  titulo: string;
  fotoCapaUrl: string;
  /** Na ordem da viagem. Sem a saída quando ela está em sigilo. */
  pontos: Localizacao[];
  comSaida: boolean;
  encerrado: boolean;
};

const LARGURA = 360;
const ALTURA = 200;

/** Capa do convite: a foto do rolê ou, sem foto, o traçado da rota. */
export const CapaRota = ({ titulo, fotoCapaUrl, pontos, comSaida, encerrado }: Props) => {
  const classe = `${styles.capa} ${encerrado ? styles.capaEncerrada : ""}`;

  if (fotoCapaUrl) {
    return (
      <section className={classe}>
        <BotaoFotoAmpliavel
          src={fotoCapaUrl}
          rotulo={titulo}
          className={styles.capaBotao}
          imgClassName={styles.capaFoto}
          prioridade
        />
      </section>
    );
  }

  const nos = desenharRota(pontos, comSaida, LARGURA, ALTURA, 40);
  const nomes = pontos.map((p) => curto(p.nome?.trim() || p.endereco.trim()));
  const ultimo = nos.length - 1;
  const linha = nos.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(" ");

  return (
    <section className={`${classe} ${styles.capaRota}`}>
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className={styles.rotaSvg}
        role="img"
        aria-label={`Traçado do rolê com ${pontos.length} pontos`}
      >
        {nos.length > 1 ? (
          <>
            <polyline points={linha} className={styles.rotaSombra} />
            <polyline points={linha} className={styles.rotaLinha} />
          </>
        ) : null}
        {nos.map((n, i) => {
          // Só a ponta inicial e o destino levam nome; a lista abaixo tem o resto.
          const comNome = i === 0 || i === ultimo;
          const ancora = n.x < LARGURA * 0.25 ? "start" : n.x > LARGURA * 0.75 ? "end" : "middle";
          const dx = ancora === "start" ? -10 : ancora === "end" ? 10 : 0;
          // O nome vai para o lado oposto ao vizinho, para não cruzar a linha.
          const vizinho = nos[i === 0 ? 1 : i - 1];
          const acima = vizinho ? vizinho.y > n.y + 4 : n.y > ALTURA * 0.7;
          const dy = acima ? -20 : 26;
          return (
            <g key={`${n.marca}-${n.x}`} transform={`translate(${n.x} ${n.y})`}>
              <circle r={11} className={styles[`no_${n.tipo}`]} />
              <text className={styles.noTexto} textAnchor="middle" dy="0.35em">
                {n.marca}
              </text>
              {comNome && nomes[i] ? (
                <text className={styles.noRotulo} textAnchor={ancora} x={dx} y={dy}>
                  {nomes[i]}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </section>
  );
};
