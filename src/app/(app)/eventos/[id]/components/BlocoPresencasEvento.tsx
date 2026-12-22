import Link from "next/link";
import { BotaoInscreverEvento } from "@/app/(app)/feed/components/BotaoInscreverEvento";
import { FaixaDataCancelada } from "@/components/evento/FaixaDataCancelada";
import { eventoAceitaConvite } from "@/lib/evento-aberto";
import { BlocoParticipantes } from "@/components/participantes/BlocoParticipantes";
import type { EventoDetalhe } from "@/types/evento";
import { TITULO_PRESENCAS } from "../constants";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
  onMudou?: () => void;
};

export const BlocoPresencasEvento = ({ evento, onMudou }: Props) => {
  const total = evento.inscritos?.total ?? evento.participantes?.total ?? 0;
  const podeConvidar = !evento.cancelada && eventoAceitaConvite(evento);

  return (
    <section className={styles.card}>
      <div className={styles.cardCabecalho}>
        <h3 className={styles.cardTitulo}>
          {TITULO_PRESENCAS}
        </h3>
        <span className={styles.contagem}>
          {total} {total === 1 ? "inscrito" : "inscritos"}
        </span>
      </div>
      {evento.participantes?.total > 0 ? (
        <BlocoParticipantes
          tipo="evento"
          id={evento.id}
          participantes={evento.participantes}
        />
      ) : null}
      {evento.cancelada ? (
        <FaixaDataCancelada />
      ) : evento.souOrganizador ? null : (
        <>
          <BotaoInscreverEvento
            id={evento.id}
            acesso={evento.acesso}
            linkIngresso={evento.linkIngresso}
            inscrito={evento.inscrito}
            participacao={evento.participacao}
            situacao={evento.situacao}
            motoclubeSigla={evento.motoclube?.sigla}
            onMudou={onMudou}
          />
          {podeConvidar ? (
            <Link
              href={`/eventos/${evento.id}/convidar`}
              className={styles.linkConvidar}
              aria-label="Convidar amigo para o evento"
            >
              <span className="material-symbols-outlined" aria-hidden>
                person_add
              </span>
              Convidar amigo
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
};
