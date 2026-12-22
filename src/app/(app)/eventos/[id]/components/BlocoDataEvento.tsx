"use client";

import { useAuth } from "@/hooks/useAuth";
import { registrarMetricaEvento } from "@/lib/metrica-evento";
import type { EventoDetalhe } from "@/types/evento";
import { CTA_INGRESSO, LABELS_ENTRADA } from "../constants";
import { bilheteEvento, formatarHoraEvento } from "../formatar-data-evento";
import { horaOcultaEvento } from "@/lib/sigilo-saida";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
};

const TEXTO_QUEM_PARTICIPA: Record<string, (sigla: string) => string> = {
  fechado: () => "Fechado: o organizador aprova cada pedido",
  so_membros: (sigla) => `Só membros do ${sigla}`,
  membros_e_pedidos: (sigla) => `Membros do ${sigla} entram direto; quem é de fora pede ao líder`,
};

/** Bilhete do evento: o dia em destaque, o horário e como se entra. */
export const BlocoDataEvento = ({ evento }: Props) => {
  const { firebaseUser } = useAuth();
  const dia = bilheteEvento(evento.dataHoraAbertura);
  const abertura = formatarHoraEvento(evento.dataHoraAbertura);
  const fimIso = evento.dataHoraEncerramento;
  const fim = fimIso ? bilheteEvento(fimIso) : null;
  const outroDia = Boolean(fim && fim.ymd !== dia.ymd);
  const ingresso = evento.acesso === "ingresso" && evento.linkIngresso?.trim();

  return (
    <section className={styles.bilhete} aria-label="Quando">
      <div className={styles.bilheteData} aria-label={dia.extenso}>
        <span className={styles.bilheteSemana}>{dia.relativo ?? dia.semana}</span>
        <span className={styles.bilheteDia}>{dia.dia}</span>
        <span className={styles.bilheteMes}>{dia.mes}</span>
      </div>
      <div className={styles.bilheteHorario}>
        <span className={styles.rotulo}>Abertura</span>
        {evento.horarioOculto ? (
          <span className={styles.sigiloEvento}>
            <span className="material-symbols-outlined" aria-hidden>
              lock
            </span>
            {horaOcultaEvento(evento.participacao)}
          </span>
        ) : (
          <span className={styles.bilheteHora}>{abertura}</span>
        )}
        {fimIso ? (
          <span className={styles.bilheteFim}>
            até {outroDia && fim ? `${fim.semana.toLowerCase()} ${fim.dia}/${fim.mesNumero} · ` : ""}
            {formatarHoraEvento(fimIso)}
          </span>
        ) : null}
      </div>
      <dl className={styles.fatos}>
        <div>
          <dt>Entrada</dt>
          <dd>{LABELS_ENTRADA[evento.acesso]}</dd>
        </div>
        {evento.participacao && evento.participacao !== "aberto" ? (
          <div>
            <dt>Quem participa</dt>
            <dd>{TEXTO_QUEM_PARTICIPA[evento.participacao](evento.motoclube?.sigla ?? "clube")}</dd>
          </div>
        ) : null}
        {evento.recorrencia ? (
          <div>
            <dt>Acontece</dt>
            <dd>{evento.recorrencia.rotulo}</dd>
          </div>
        ) : null}
        {ingresso ? (
          <div className={styles.fatoLink}>
            <a
              href={evento.linkIngresso ?? "#"}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => registrarMetricaEvento(evento.id, "ingresso", Boolean(firebaseUser))}
            >
              {CTA_INGRESSO}
              <span className="material-symbols-outlined" aria-hidden>
                arrow_outward
              </span>
            </a>
          </div>
        ) : null}
      </dl>
    </section>
  );
};
