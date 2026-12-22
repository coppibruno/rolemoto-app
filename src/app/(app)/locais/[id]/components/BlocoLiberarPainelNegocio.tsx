"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SwitchPainelCompleto } from "@/components/painel/SwitchPainelCompleto";
import { liberacaoService, type Liberacao } from "@/lib/liberacao.service";
import styles from "../ofertas.module.css";

/** Admin: libera o painel completo do negócio (SPEC 092 AM15), ao lado do dono do balcão. */
export const BlocoLiberarPainelNegocio = ({ localId }: { localId: string }) => {
  const [carregado, setCarregado] = useState(false);
  const [plano, setPlano] = useState<Liberacao | null>(null);

  useEffect(() => {
    let ativo = true;
    liberacaoService
      .listar()
      .then((r) => {
        if (!ativo) return;
        setPlano(r.negocios.find((n) => n.id === localId)?.plano ?? null);
        setCarregado(true);
      })
      .catch(() => ativo && setCarregado(true));
    return () => {
      ativo = false;
    };
  }, [localId]);

  if (!carregado) return null;
  return (
    <section className={styles.bloco} aria-label="Painel do negócio">
      <h2 className={styles.secao}>Painel do negócio</h2>
      <SwitchPainelCompleto
        rotulo="Liberar painel completo"
        inicial={plano}
        onSalvar={async (dados) => (await liberacaoService.definirNegocio(localId, dados)).plano}
      />
      <Link href={`/locais/${localId}/balcao`} className={styles.linkBalcao}>
        <span className="material-symbols-outlined" aria-hidden>
          visibility
        </span>
        Ver o painel do dono
      </Link>
    </section>
  );
};
