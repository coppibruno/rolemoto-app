"use client";

import Link from "next/link";
import type { MeuRoleItem } from "@/types/meus-roles";
import { BlocoParticipantes } from "@/components/participantes/BlocoParticipantes";
import { SeloAoVivo } from "@/components/roles/SeloAoVivo";
import { BotaoCompartilhar } from "@/components/compartilhar/BotaoCompartilhar";
import { paramsRole } from "@/lib/compartilhar/params";
import { formatarHorarioSaida, horaOuSigilo } from "@/app/(app)/feed/formatar-horario";
import { hrefMeuRole, saidaFutura } from "../constants";
import { dadosConviteDe, tituloSaidaMeuRole } from "../formatar-meus-roles";
import { AcoesOrganizadorRole } from "./AcoesOrganizadorRole";
import { BotaoFixarGaragem } from "./BotaoFixarGaragem";
import styles from "../meus-roles.module.css";

type Props = {
  item: MeuRoleItem;
  cancelando?: boolean;
  onCancelarRole?: () => void;
};

export const CardConfirmadoRole = ({ item, cancelando, onCancelarRole }: Props) => {
  const destino = hrefMeuRole(item);

  return (
    <article className={styles.card}>
      <div className={styles.cardTopo}>
        <div className={styles.cardTopoEsquerda}>
          <span className={styles.badgeAssegurada}>
            <span className={styles.bolinhaCiano} aria-hidden />
            {item.status === "lider" ? "Organizador" : "Vaga Assegurada"}
          </span>
          <SeloAoVivo status={item.statusAoVivo} mostrarEncerrado={false} />
        </div>
        <span className={styles.cardData}>{formatarHorarioSaida(item.dataHoraSaida, item.saidaOculta)}</span>
      </div>
      <Link href={destino} className={styles.cardTituloLink}>
        <h2 className={styles.cardTitulo}>{item.titulo}</h2>
        <p className={styles.cardMeta}>
          {tituloSaidaMeuRole(item)} · {horaOuSigilo(item.dataHoraSaida, item.saidaOculta)}
        </p>
      </Link>
      <div className={styles.cardRodape}>
        <BlocoParticipantes
          tipo="role"
          id={item.roleId}
          participantes={{
            total: item.participantes.confirmados,
            destaques: item.participantes.destaques.map((d) => ({
              uid: d.uid,
              apelido: d.apelido,
              fotoUrl: d.fotoUrl,
              iniciais: d.iniciais,
              moto: "",
            })),
          }}
        />
        <div className={styles.cardAcoes}>
          <Link href={destino} className={styles.botaoAcessar}>
            Acessar
            <span className="material-symbols-outlined">chevron_right</span>
          </Link>
          {item.papel === "organizador" ? (
            <BotaoFixarGaragem
              roleId={item.roleId}
              titulo={item.titulo}
              fixado={item.fixado}
            />
          ) : null}
          <BotaoCompartilhar params={paramsRole(dadosConviteDe(item))} />
        </div>
      </div>
      {item.status === "lider" && saidaFutura(item.dataHoraSaida) && onCancelarRole ? (
        <AcoesOrganizadorRole
          roleId={item.roleId}
          titulo={item.titulo}
          cancelando={Boolean(cancelando)}
          onCancelar={onCancelarRole}
        />
      ) : null}
    </article>
  );
};
