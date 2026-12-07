import type { AcessoRole, RitmoRole } from "@/types/role";
import { LABELS_NUMEROS_ACESSO, LABELS_NUMEROS_RITMO } from "../constants";
import { bilheteDaData, horaDaSaida } from "../formatar-convite";
import styles from "../convite-rota.module.css";

type Props = {
  titulo: string;
  descricao: string;
  apelidoLider: string;
  dataHoraSaida: string;
  saidaOculta: boolean;
  encerrado: boolean;
  distanciaKm: number;
  ritmo: RitmoRole;
  acesso: AcessoRole;
};

/** Título, bilhete da saída e os três números do rolê. */
export const AberturaConvite = ({
  titulo,
  descricao,
  apelidoLider,
  dataHoraSaida,
  saidaOculta,
  encerrado,
  distanciaKm,
  ritmo,
  acesso,
}: Props) => {
  const data = bilheteDaData(dataHoraSaida);
  const texto = descricao.trim();
  const ritmoInfo = LABELS_NUMEROS_RITMO[ritmo];
  const acessoInfo = LABELS_NUMEROS_ACESSO[acesso];

  return (
    <section className={styles.abertura}>
      <p className={styles.kicker}>
        Rolê {acesso === "fechado" ? "fechado" : "aberto"}
        <span className={styles.kickerSep} aria-hidden>
          /
        </span>
        <span className={styles.kickerLider}>convite de @{apelidoLider}</span>
      </p>
      <h1 className={styles.titulo}>{titulo}</h1>
      {texto ? <p className={styles.descricao}>{texto}</p> : null}

      <div className={styles.bilhete}>
        <div className={styles.bilheteData} aria-label={`${data.semanaLonga}, ${data.dia} de ${data.mes}`}>
          <span className={styles.bilheteSemana}>{data.relativo ?? data.semana}</span>
          <span className={styles.bilheteDia}>{data.dia}</span>
          <span className={styles.bilheteMes}>{data.mes}</span>
        </div>
        <div className={styles.bilheteSaida}>
          <span className={styles.rotulo}>Saída</span>
          {saidaOculta ? (
            <span className={styles.bilheteOculta}>
              O líder libera o horário quando aprovar seu pedido
            </span>
          ) : (
            <span className={styles.bilheteHora}>{horaDaSaida(dataHoraSaida)}</span>
          )}
          <span className={encerrado ? styles.estadoEncerrado : styles.estado}>
            {encerrado ? "Este rolê já aconteceu" : "Vagas abertas"}
          </span>
        </div>
      </div>

      <dl className={styles.numeros}>
        <div>
          <dt>Rota</dt>
          <dd>
            <strong>{distanciaKm}</strong> km
          </dd>
        </div>
        <div>
          <dt>Ritmo</dt>
          <dd>
            <strong>{ritmoInfo.nome}</strong>
            <span>{ritmoInfo.faixa}</span>
          </dd>
        </div>
        <div>
          <dt>Entrada</dt>
          <dd>
            <strong>{acessoInfo.nome}</strong>
            <span>{acessoInfo.regra}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
};
