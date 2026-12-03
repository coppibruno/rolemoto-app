import type { RolePublico } from "@/types/role-publico";
import { BannerAbrirAppIos } from "@/components/nativo/BannerAbrirAppIos";
import { BannerInstalarApp } from "@/components/pwa/BannerInstalarApp";
import { SeloAoVivo } from "@/components/roles/SeloAoVivo";
import { COPY_AO_VIVO } from "../constants";
import { CabecalhoConviteRole } from "./CabecalhoConviteRole";
import { CardOrganizador } from "./CardOrganizador";
import { FichaTecnicaComboio } from "./FichaTecnicaComboio";
import { GradePilotos } from "./GradePilotos";
import { HeroCapaRole } from "./HeroCapaRole";
import { RodapeConversao } from "./RodapeConversao";
import { TituloConvite } from "./TituloConvite";
import styles from "../convite-role.module.css";

type Props = {
  role: RolePublico;
};

export const TelaConviteRole = ({ role }: Props) => {
  const encerrado = Date.parse(role.dataHoraSaida) < Date.now();
  const aoVivo = role.status === "ao_vivo";

  return (
    <div
      className={`${styles.tela} ${styles.telaRole} ${
        role.status === "encerrado" ? styles.telaRoleEncerrado : ""
      }`}
    >
      <CabecalhoConviteRole role={role} />
      <BannerInstalarApp variante="fluxo" />
      <BannerAbrirAppIos />
      <HeroCapaRole
        titulo={role.titulo}
        fotoCapaUrl={role.fotoCapaUrl}
        ritmo={role.ritmo}
        distanciaKm={role.distanciaKm}
        dataHoraSaida={role.dataHoraSaida}
      />
      <div className={styles.corpo}>
        {aoVivo ? (
          <p className={styles.faixaAoVivo} role="status">
            <SeloAoVivo status="ao_vivo" />
            <span>{COPY_AO_VIVO}</span>
          </p>
        ) : null}
        <TituloConvite
          titulo={role.titulo}
          descricao={role.descricao}
          encerrado={encerrado}
        />
        <CardOrganizador criador={role.criador} />
        <FichaTecnicaComboio
          localSaidaEndereco={role.localSaidaEndereco}
          destinoFinalEndereco={role.destinoFinalEndereco}
          localSaidaNome={role.localSaidaNome}
          destinoFinalNome={role.destinoFinalNome}
          localSaidaLat={role.localSaidaLat}
          localSaidaLng={role.localSaidaLng}
          destinoFinalLat={role.destinoFinalLat}
          destinoFinalLng={role.destinoFinalLng}
          paradas={role.paradas ?? []}
          dataHoraSaida={role.dataHoraSaida}
          ritmo={role.ritmo}
          acesso={role.acesso}
        />
        <GradePilotos
          confirmados={role.participantes.confirmados}
          destaques={role.participantes.destaques}
        />
      </div>
      <RodapeConversao role={role} />
    </div>
  );
};
