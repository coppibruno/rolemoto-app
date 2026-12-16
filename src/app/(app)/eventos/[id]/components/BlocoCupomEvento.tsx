import { formatarHoraEvento } from "../formatar-data-evento";
import type { EventoDetalhe } from "@/types/evento";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
};

/** Cupom do app no detalhe (SPEC 089): informativo; retirar é no balcão. */
export const BlocoCupomEvento = ({ evento }: Props) => {
  const { cupom, ofertaLocal } = evento;

  if (!cupom) {
    if (!ofertaLocal) return null;
    return (
      <section className={styles.card}>
        <h3 className={styles.cardTitulo}>Cupom no local</h3>
        <p className={styles.texto}>
          {ofertaLocal.titulo} · {ofertaLocal.rotulo}
        </p>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <h3 className={styles.cardTitulo}>🎁 Cupom do app</h3>
      <p className={styles.texto}>{cupom.titulo}</p>
      {cupom.codigo ? (
        <>
          <p className={styles.cupomCodigo}>{cupom.codigo}</p>
          {cupom.regra ? <p className={styles.texto}>{cupom.regra}</p> : null}
          <p className={styles.texto}>Vale até {formatarHoraEvento(cupom.valeAte)}</p>
        </>
      ) : null}
      <p className={styles.texto}>
        Retire no balcão do local. A quantidade é controlada pelo estabelecimento.
        {evento.inscrito
          ? " O código aparece aqui no dia do evento."
          : " Confirme presença para ver o código no dia do evento."}
      </p>
    </section>
  );
};
