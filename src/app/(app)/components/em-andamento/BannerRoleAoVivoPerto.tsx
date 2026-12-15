"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { usePontoSugestao } from "@/app/(app)/pilotos/hooks/usePontoSugestao";
import { useAuth } from "@/hooks/useAuth";
import { roleAoVivoService } from "@/lib/role-ao-vivo/role-ao-vivo.service";
import type { RoleAoVivoPerto } from "@/types/role";
import {
  detalheAoVivoPerto,
  dispensar,
  escolherAoVivoPerto,
  lerDispensados,
  STORAGE_DISPENSADOS,
  type Dispensados,
} from "./ao-vivo-perto";
import { useEmAndamento } from "./EmAndamentoProvider";
import styles from "./em-andamento.module.css";

const INTERVALO_MS = 5 * 60_000;

const lerStorage = (): Dispensados => {
  try {
    return lerDispensados(localStorage.getItem(STORAGE_DISPENSADOS), Date.now());
  } catch {
    return {};
  }
};

/**
 * Rolê aberto acontecendo agora a até 100 km: o piloto que acorda num sábado
 * vê, entra pelo convite (mesma regra de aprovação) ou fecha o aviso.
 * Some quando o piloto já tem o próprio rolê em andamento no banner.
 */
export const BannerRoleAoVivoPerto = () => {
  const pathname = usePathname();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid ?? null;
  const { role: meuRole } = useEmAndamento();
  const { ponto } = usePontoSugestao();
  const [roles, setRoles] = useState<RoleAoVivoPerto[]>([]);
  const [dispensados, setDispensados] = useState<Dispensados>({});
  const [ticket, setTicket] = useState(0);
  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  useEffect(() => setDispensados(lerStorage()), []);

  useEffect(() => {
    if (!uid || !ponto) return;
    let ativo = true;
    roleAoVivoService
      .aoVivoPerto(ponto.lat, ponto.lng)
      .then((resposta) => {
        if (ativo) setRoles(resposta.roles);
      })
      .catch(() => {
        /* é só um aviso: mantém o último estado */
      });
    return () => {
      ativo = false;
    };
  }, [uid, ponto, ticket]);

  useEffect(() => {
    if (!uid || !ponto) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") recarregar();
    }, INTERVALO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [uid, ponto, recarregar]);

  const escolhido = escolherAoVivoPerto(roles, dispensados);
  if (!escolhido || meuRole) return null;
  const { role, outros } = escolhido;
  if (pathname?.startsWith(`/roles/${role.id}`)) return null;

  const fechar = () => {
    const proximo = dispensar(lerStorage(), role.id, Date.now());
    setDispensados(proximo);
    try {
      localStorage.setItem(STORAGE_DISPENSADOS, JSON.stringify(proximo));
    } catch {
      /* sem storage: fecha só nesta sessão */
    }
  };

  return (
    <div className={styles.banner} data-banner-inferior role="status" aria-label="Rolê ao vivo perto de você">
      <Link href={`/r/${role.id}`} className={styles.corpo}>
        <span className={styles.linhaTopo}>
          <span className={styles.ponto} aria-hidden />
          <span className={styles.selo}>Ao vivo perto de você</span>
          {outros > 0 ? <span className={styles.outros}>+{outros}</span> : null}
        </span>
        <span className={styles.titulo}>{role.titulo}</span>
        <span className={styles.detalhe}>{detalheAoVivoPerto(role)}</span>
      </Link>
      <div className={styles.acoes}>
        <Link href={`/r/${role.id}`} className={styles.acaoPrimaria}>
          Entrar
        </Link>
        <button
          type="button"
          className={styles.recolher}
          onClick={fechar}
          aria-label="Fechar aviso do rolê ao vivo"
        >
          <span className="material-symbols-outlined" aria-hidden>
            close
          </span>
        </button>
      </div>
    </div>
  );
};
