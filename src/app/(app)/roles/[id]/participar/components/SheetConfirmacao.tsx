"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useEmAndamento } from "@/app/(app)/components/em-andamento/EmAndamentoProvider";
import { BotaoApagarCatalogo } from "@/components/catalogo/BotaoApagarCatalogo";
import { BotaoCancelarPedido } from "./BotaoCancelarPedido";
import { BotaoNotificacoes } from "./BotaoNotificacoes";
import { BotaoVoltarFeed } from "./BotaoVoltarFeed";
import { ChecklistPrePista } from "./ChecklistPrePista";
import { ConsentimentoLocalizacao } from "./ConsentimentoLocalizacao";
import { CorpoSheet } from "./CorpoSheet";
import { MiniCardRole } from "./MiniCardRole";
import { StatusAguardando } from "./StatusAguardando";
import { COPY_SHEET, ROTULO_SAIR_DO_ROLE } from "../constants";
import type { RoleDetalhe } from "@/types/role";
import type { EstadoSheet } from "../types";
import styles from "../confirmacao-role.module.css";

type EstadoDialogo = Exclude<EstadoSheet, "organizador" | "admin">;

type Props = {
  detalhe: RoleDetalhe;
  estado: EstadoDialogo;
  erroAcao: string | null;
  notificar: boolean;
  salvandoNotificar: boolean;
  cancelando: boolean;
  onVoltar: () => void;
  onAlternarNotificar: () => void;
  onCancelar: () => void;
  onApagarRole: () => void;
};

export const SheetConfirmacao = ({
  detalhe,
  estado,
  erroAcao,
  notificar,
  salvandoNotificar,
  cancelando,
  onVoltar,
  onAlternarNotificar,
  onCancelar,
  onApagarRole,
}: Props) => {
  const copy = COPY_SHEET[estado];
  const apelido = detalhe.criador.apelido || "piloto";
  const ocupado = cancelando || salvandoNotificar;
  // Entrou com o rolê já andando: vai direto ao ao vivo e o banner global
  // pega o rolê sem esperar o próximo polling.
  const aoVivo = estado === "confirmado" && detalhe.status === "ao_vivo";
  const { recarregar } = useEmAndamento();
  useEffect(() => {
    if (aoVivo) recarregar();
  }, [aoVivo, recarregar]);

  return (
    <div
      className={styles.sheet}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-confirmacao"
      tabIndex={-1}
      data-foco-inicial
    >
      <div className={styles.faixa} />
      <div className={styles.handle} />
      <div className={styles.statusLinha}>
        {estado === "aguardando" ? (
          <StatusAguardando />
        ) : (
          <div className={styles.statusPill}>
            <span
              className={`${styles.statusPonto} ${estado === "recusado" ? styles.statusPontoRecusado : ""}`}
            />
            <span className={styles.statusTexto}>{copy.faixa}</span>
          </div>
        )}
        <div className={styles.statusIcone}>
          <span className={`material-symbols-outlined ${styles.iconeFill}`}>
            sports_motorsports
          </span>
        </div>
      </div>
      <h2 id="titulo-confirmacao" className={styles.sheetTitulo}>
        {copy.titulo}
      </h2>
      <CorpoSheet estado={estado} apelido={apelido} />
      <MiniCardRole detalhe={detalhe} />
      {estado !== "recusado" && detalhe.localizacaoAoVivo ? (
        <ConsentimentoLocalizacao
          roleId={detalhe.id}
          inicial={detalhe.minhaParticipacao?.compartilharLocalizacao === true}
        />
      ) : null}
      {estado === "aguardando" ? <ChecklistPrePista /> : null}
      <div className={styles.acoes}>
        {erroAcao ? <p className={styles.erroAcao}>{erroAcao}</p> : null}
        {aoVivo ? (
          <Link href={`/roles/${detalhe.id}/ao-vivo`} className={styles.botaoPrimario}>
            <span>Ir para o rolê ao vivo</span>
            <span className="material-symbols-outlined">near_me</span>
          </Link>
        ) : null}
        <BotaoVoltarFeed onClick={onVoltar} />
        {estado !== "recusado" ? (
          <div className={styles.secundarios}>
            <BotaoNotificacoes
              ligado={notificar}
              disabled={ocupado}
              onClick={onAlternarNotificar}
            />
            <BotaoCancelarPedido
              disabled={ocupado}
              rotulo={estado === "confirmado" ? ROTULO_SAIR_DO_ROLE : undefined}
              onClick={onCancelar}
            />
          </div>
        ) : null}
        <BotaoApagarCatalogo
          rotulo="Apagar rolê"
          ocupado={cancelando}
          erro={null}
          onApagar={onApagarRole}
        />
      </div>
    </div>
  );
};
