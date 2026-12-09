"use client";

import { CabecalhoFeed } from "@/app/(app)/feed/components/CabecalhoFeed";
import { useConfirmacaoParticipacao } from "../hooks/useConfirmacaoParticipacao";
import { usePreferenciaNotificar } from "../hooks/usePreferenciaNotificar";
import { IntroSirene } from "@/components/sos/IntroSirene";
import { EstadoAdminRole } from "./EstadoAdminRole";
import { EstadoCarregando } from "./EstadoCarregando";
import { EstadoErro } from "./EstadoErro";
import { EstadoOrganizador } from "./EstadoOrganizador";
import { FundoDetalheRole } from "./FundoDetalheRole";
import { OverlayConfirmacao } from "./OverlayConfirmacao";
import { SheetConfirmacao } from "./SheetConfirmacao";
import styles from "../confirmacao-role.module.css";

type Props = {
  roleId: string;
};

export const TelaConfirmacaoRole = ({ roleId }: Props) => {
  const {
    carregando,
    cancelando,
    pedindoVaga,
    detalhe,
    estado,
    erro,
    erroAcao,
    voltarAoFeed,
    cancelarPedido,
    cancelarRole,
    pedirVaga,
  } = useConfirmacaoParticipacao(roleId);

  const preferencia = usePreferenciaNotificar(
    roleId,
    detalhe?.minhaParticipacao?.notificar ?? true,
    estado === "aguardando",
  );

  const erroSheet = erroAcao ?? preferencia.erro;

  return (
    <div className={styles.tela}>
      <CabecalhoFeed />

      {carregando ? <EstadoCarregando /> : null}
      {erro ? <EstadoErro mensagem={erro} onVoltar={voltarAoFeed} /> : null}
      {estado === "admin" && detalhe ? (
        <EstadoAdminRole
          titulo={detalhe.titulo}
          aberto={detalhe.acesso === "aberto"}
          saidaFutura={Date.parse(detalhe.dataHoraSaida) > Date.now()}
          cancelando={cancelando}
          pedindoVaga={pedindoVaga}
          erroAcao={erroAcao}
          onVoltar={voltarAoFeed}
          onApagar={cancelarRole}
          onPedirVaga={() => void pedirVaga()}
        />
      ) : null}

      {estado === "organizador" && detalhe ? (
        <EstadoOrganizador
          roleId={roleId}
          titulo={detalhe.titulo}
          saidaFutura={Date.parse(detalhe.dataHoraSaida) > Date.now()}
          cancelando={cancelando}
          erroAcao={erroAcao}
          onVoltar={voltarAoFeed}
          onCancelarRole={cancelarRole}
        />
      ) : null}

      {detalhe && estado && estado !== "organizador" && estado !== "admin" ? (
        <>
          <FundoDetalheRole detalhe={detalhe} />
          <OverlayConfirmacao onFechar={voltarAoFeed}>
            <SheetConfirmacao
              detalhe={detalhe}
              estado={estado}
              erroAcao={erroSheet}
              notificar={preferencia.notificar}
              salvandoNotificar={preferencia.salvando}
              cancelando={cancelando}
              onVoltar={voltarAoFeed}
              onAlternarNotificar={preferencia.alternar}
              onCancelar={cancelarPedido}
              onApagarRole={cancelarRole}
            />
          </OverlayConfirmacao>
        </>
      ) : null}

      {/* SPEC 079 (SIR7): só quando a pessoa de fato entrou/pediu vaga; uma vez só. */}
      {estado === "confirmado" || estado === "aguardando" ? <IntroSirene /> : null}
    </div>
  );
};
