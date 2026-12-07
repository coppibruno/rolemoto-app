import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { subtituloLocal, tituloLocal } from "@/lib/localizacao";
import type { Localizacao } from "@/types/role";
import { horaDaSaida } from "../formatar-convite";
import styles from "../convite-rota.module.css";

type Props = {
  saida: Localizacao;
  paradas: Localizacao[];
  destino: Localizacao;
  dataHoraSaida: string;
  saidaOculta: boolean;
};

type Parada = {
  marca: string;
  tipo: "saida" | "parada" | "destino";
  rotulo: string;
  ponto: Localizacao;
  extra?: string;
};

const Linha = ({ marca, tipo, rotulo, ponto, extra }: Parada) => {
  const sub = subtituloLocal(ponto);
  return (
    <li className={styles.passo}>
      <span className={`${styles.passoNo} ${styles[`passo_${tipo}`]}`} aria-hidden>
        {marca}
      </span>
      <div className={styles.passoTexto}>
        <span className={styles.rotulo}>{rotulo}</span>
        <span className={styles.passoNome}>{tituloLocal(ponto)}</span>
        {sub ? <span className={styles.passoSub}>{sub}</span> : null}
        {extra ? <span className={styles.passoExtra}>{extra}</span> : null}
      </div>
      <BotaoAbrirMaps ponto={ponto} variante="icone" className={styles.passoMaps} />
    </li>
  );
};

/** O caminho do rolê em linha do tempo: saída, paradas e destino. */
export const RoteiroRole = ({ saida, paradas, destino, dataHoraSaida, saidaOculta }: Props) => (
  <section className={styles.secao}>
    <h2 className={styles.secaoTitulo}>Roteiro</h2>
    <ol className={styles.roteiro}>
      {saidaOculta ? (
        <li className={styles.passo}>
          <span className={`${styles.passoNo} ${styles.passo_oculto}`} aria-hidden>
            <span className="material-symbols-outlined">lock</span>
          </span>
          <div className={styles.passoTexto}>
            <span className={styles.rotulo}>Ponto de encontro</span>
            <span className={styles.passoNome}>Revelado após a aprovação</span>
            <span className={styles.passoSub}>
              Quem é aceito vê o local e o horário aqui mesmo.
            </span>
          </div>
        </li>
      ) : (
        <Linha
          marca="S"
          tipo="saida"
          rotulo="Ponto de encontro"
          ponto={saida}
          extra={`Saída às ${horaDaSaida(dataHoraSaida)}`}
        />
      )}
      {paradas.map((ponto, i) => (
        <Linha
          key={`${i}-${ponto.lat}-${ponto.lng}`}
          marca={String(i + 1)}
          tipo="parada"
          rotulo={`Parada ${i + 1}`}
          ponto={ponto}
        />
      ))}
      <Linha marca="D" tipo="destino" rotulo="Destino" ponto={destino} />
    </ol>
  </section>
);
