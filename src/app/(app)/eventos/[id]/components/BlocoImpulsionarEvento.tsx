"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { EventoDetalhe } from "@/types/evento";
import { eventoDetalheService } from "../services/evento-detalhe.service";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
  onSalvo: () => void;
};

/** `datetime-local` em horário de São Paulo (-03:00, sem horário de verão). */
const paraCampo = (iso: string): string => {
  const d = new Date(new Date(iso).getTime() - 3 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
};

const paraIso = (campo: string): string => new Date(`${campo}:00-03:00`).toISOString();

/** Admin: destaque manual do evento com período (SPEC 089). Sem pagamento. */
export const BlocoImpulsionarEvento = ({ evento, onSalvo }: Props) => {
  const { usuario } = useAuth();
  const fimEvento = evento.dataHoraEncerramento ?? evento.dataHoraAbertura;
  const [aberto, setAberto] = useState(false);
  const [inicio, setInicio] = useState(paraCampo(evento.impulsionamento?.inicio ?? new Date().toISOString()));
  const [fim, setFim] = useState(paraCampo(evento.impulsionamento?.fim ?? fimEvento));
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const encerrado = Date.parse(fimEvento) < Date.now();
  if (usuario?.admin !== true || evento.cancelada || encerrado || evento.participacao !== "aberto") {
    return null;
  }

  const executar = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
      setAberto(false);
      onSalvo();
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não foi possível salvar");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className={styles.card}>
      <h3 className={styles.cardTitulo}>Impulsionar</h3>
      <p className={styles.texto}>
        {evento.destaqueAtivo
          ? "Este evento está em destaque."
          : "Põe o evento no topo de Próximos eventos e do Explorar, com o selo Destaque."}
      </p>
      {!aberto ? (
        <button type="button" className={styles.ctaExterno} onClick={() => setAberto(true)}>
          {evento.impulsionamento ? "Editar destaque" : "Impulsionar"}
        </button>
      ) : (
        <>
          <label className={styles.texto} htmlFor="imp-inicio">
            Início
          </label>
          <input
            id="imp-inicio"
            type="datetime-local"
            className={styles.inputAjuste}
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            disabled={ocupado}
          />
          <label className={styles.texto} htmlFor="imp-fim">
            Fim
          </label>
          <input
            id="imp-fim"
            type="datetime-local"
            className={styles.inputAjuste}
            value={fim}
            max={paraCampo(fimEvento)}
            onChange={(e) => setFim(e.target.value)}
            disabled={ocupado}
          />
          {erro ? (
            <p className={styles.textoErro} role="alert">
              {erro}
            </p>
          ) : null}
          <button
            type="button"
            className={styles.ctaExterno}
            disabled={ocupado || !inicio || !fim}
            onClick={() =>
              void executar(() =>
                eventoDetalheService.impulsionar(evento.id, {
                  inicio: paraIso(inicio),
                  fim: paraIso(fim),
                }),
              )
            }
          >
            Salvar
          </button>
          {evento.impulsionamento ? (
            <button
              type="button"
              className={styles.ctaExterno}
              disabled={ocupado}
              onClick={() => void executar(() => eventoDetalheService.encerrarDestaque(evento.id))}
            >
              Encerrar destaque
            </button>
          ) : null}
        </>
      )}
    </section>
  );
};
