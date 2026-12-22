"use client";

import { useState } from "react";
import { ModalConfirmar } from "@/components/confirmar/ModalConfirmar";
import { BotaoApagarCatalogo } from "@/components/catalogo/BotaoApagarCatalogo";
import { ApiError } from "@/lib/api";
import type { EventoDetalhe } from "@/types/evento";
import { eventoDetalheService } from "../services/evento-detalhe.service";
import styles from "../evento-detalhe.module.css";

type Props = {
  evento: EventoDetalhe;
  apagando: boolean;
  erroApagar: string | null;
  onApagar: () => void;
  onCancelado: () => void;
};

/**
 * SPEC 092 AM7 — "Cancelar evento" avisa os inscritos; "Apagar" só aparece
 * para evento que nunca teve inscrito.
 */
export const BlocoCancelarEvento = ({
  evento,
  apagando,
  erroApagar,
  onApagar,
  onCancelado,
}: Props) => {
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (!evento.possoGerenciar) return null;

  const total = evento.inscritos?.total ?? 0;
  const podeCancelar = !evento.serieId && !evento.cancelada;
  const podeApagar = total === 0 || evento.serieId != null;

  const cancelar = async () => {
    setOcupado(true);
    setErro(null);
    try {
      await eventoDetalheService.cancelar(evento.id);
      setConfirmando(false);
      onCancelado();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível cancelar o evento.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className={styles.blocoCancelar}>
      {podeCancelar ? (
        <BotaoApagarCatalogo
          permitido
          rotulo="Cancelar evento"
          ocupado={ocupado}
          erro={erro}
          onApagar={() => setConfirmando(true)}
        />
      ) : null}
      {podeApagar ? (
        <BotaoApagarCatalogo
          permitido
          rotulo="Apagar evento"
          ocupado={apagando}
          erro={erroApagar}
          onApagar={onApagar}
        />
      ) : null}
      {confirmando ? (
        <ModalConfirmar
          titulo="Cancelar este evento?"
          corpo={
            total > 0
              ? `${total} ${total === 1 ? "pessoa inscrita recebe" : "pessoas inscritas recebem"} um aviso. O evento continua na página, marcado como cancelado.`
              : "O evento continua na página, marcado como cancelado."
          }
          acoes={[
            { rotulo: "Cancelar evento", perigo: true, onClick: () => void cancelar(), desabilitado: ocupado },
            { rotulo: "Voltar", onClick: () => setConfirmando(false) },
          ]}
          onFechar={() => setConfirmando(false)}
        />
      ) : null}
    </div>
  );
};
