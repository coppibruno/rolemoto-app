"use client";

import Link from "next/link";
import { rolesService } from "@/app/(app)/criar-role/services/roles.service";
import { confirmCancelarRole } from "@/app/(app)/meus-roles/constants";
import { BotaoApagarCatalogo } from "@/components/catalogo/BotaoApagarCatalogo";
import { useApagarCatalogo } from "@/components/catalogo/useApagarCatalogo";
import type { RolePublico } from "@/types/role-publico";
import { urlLoginComNext } from "@/lib/destino-pos-auth";
import {
  COPY_CTA,
  COPY_ENCERRADO,
  COPY_GERENCIAR,
  COPY_MICROCOPY,
  COPY_MICROCOPY_ABERTO,
} from "../constants";
import { useCtaConvite } from "../hooks/useCtaConvite";
import styles from "../convite-rota.module.css";

type Props = {
  role: RolePublico;
};

export const RodapeConversao = ({ role }: Props) => {
  const cta = useCtaConvite(role);
  const convite = `/r/${role.id}`;
  const exclusao = useApagarCatalogo(
    () => rolesService.excluir(role.id),
    "/",
    confirmCancelarRole(role.titulo, role.participantes.confirmados),
  );
  const regra = role.acesso === "aberto" ? COPY_MICROCOPY_ABERTO : COPY_MICROCOPY;
  // O líder não pede vaga: no rodapé dele só fica o botão de gerenciar.
  const nota = cta.encerrado
    ? COPY_ENCERRADO
    : cta.label === COPY_GERENCIAR
      ? null
      : cta.subtitulo ?? regra;

  return (
    <footer className={styles.rodape}>
      <div className={styles.rodapeInner}>
        <BotaoApagarCatalogo
          rotulo="Apagar rolê"
          ocupado={exclusao.ocupado}
          erro={exclusao.erro}
          onApagar={() => void exclusao.apagar()}
        />
        <button
          type="button"
          className={styles.cta}
          onClick={cta.acionar}
          disabled={cta.encerrado || cta.disabled}
          aria-disabled={cta.encerrado || cta.disabled}
        >
          {cta.encerrado ? COPY_CTA : cta.label}
        </button>
        {nota ? <p className={styles.nota}>{nota}</p> : null}
        {!cta.mostrarLinksAuth ? null : (
          <div className={styles.linksAuth}>
            <Link href={urlLoginComNext(convite)}>
              Já tem conta? <span className={styles.linkDestaque}>Entrar</span>
            </Link>
            <Link href={urlLoginComNext(convite, true)}>Criar conta em 1 min</Link>
          </div>
        )}
      </div>
    </footer>
  );
};
