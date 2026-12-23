"use client";

import type { Localizacao } from "@/types/role";
import type { RolePublico } from "@/types/role-publico";
import { BannerAbrirAppIos } from "@/components/nativo/BannerAbrirAppIos";
import { BannerInstalarApp } from "@/components/pwa/BannerInstalarApp";
import { SeloAoVivo } from "@/components/roles/SeloAoVivo";
import { COPY_AO_VIVO } from "../constants";
import { useRoleLiberado } from "../hooks/useRoleLiberado";
import { AberturaConvite } from "./AberturaConvite";
import { BlocoAlbumRole } from "./BlocoAlbumRole";
import { CabecalhoConviteRole } from "./CabecalhoConviteRole";
import { CapaRota } from "./CapaRota";
import { QuemVaiRole } from "./QuemVaiRole";
import { RodapeConversao } from "./RodapeConversao";
import { RoteiroRole } from "./RoteiroRole";
import styles from "../convite-rota.module.css";

type Props = {
  role: RolePublico;
};

export const TelaConviteRole = ({ role: publico }: Props) => {
  const role = useRoleLiberado(publico);
  const oculta = role.saidaOculta === true;
  // Passar da hora da saída não fecha o rolê: ao vivo ainda dá para entrar.
  const encerrado = role.status === "encerrado";
  const saida: Localizacao = {
    nome: role.localSaidaNome,
    endereco: role.localSaidaEndereco,
    lat: role.localSaidaLat,
    lng: role.localSaidaLng,
  };
  const destino: Localizacao = {
    nome: role.destinoFinalNome,
    endereco: role.destinoFinalEndereco,
    lat: role.destinoFinalLat,
    lng: role.destinoFinalLng,
  };
  const paradas = role.paradas ?? [];
  const pontos = oculta ? [...paradas, destino] : [saida, ...paradas, destino];

  return (
    <div className={styles.tela}>
      <CabecalhoConviteRole role={role} />
      <BannerInstalarApp variante="fluxo" />
      <BannerAbrirAppIos />
      <CapaRota
        titulo={role.titulo}
        fotoCapaUrl={role.fotoCapaUrl}
        pontos={pontos}
        comSaida={!oculta}
        encerrado={encerrado}
      />
      <div className={styles.corpo}>
        {role.status === "ao_vivo" ? (
          <p className={styles.aoVivo} role="status">
            <SeloAoVivo status="ao_vivo" />
            <span>{COPY_AO_VIVO}</span>
          </p>
        ) : null}
        <AberturaConvite
          titulo={role.titulo}
          descricao={role.descricao}
          apelidoLider={role.criador.apelido || "piloto"}
          dataHoraSaida={role.dataHoraSaida}
          saidaOculta={oculta}
          encerrado={encerrado}
          distanciaKm={role.distanciaKm}
          ritmo={role.ritmo}
          acesso={role.acesso}
          localizacaoAoVivo={role.localizacaoAoVivo}
        />
        <RoteiroRole
          saida={saida}
          paradas={paradas}
          destino={destino}
          dataHoraSaida={role.dataHoraSaida}
          saidaOculta={oculta}
        />
        <QuemVaiRole
          criador={role.criador}
          confirmados={role.participantes.confirmados}
          destaques={role.participantes.destaques}
          alvo={{ tipo: "role", id: role.id }}
        />
        {oculta ? null : <BlocoAlbumRole roleId={role.id} />}
      </div>
      <RodapeConversao role={role} />
    </div>
  );
};
