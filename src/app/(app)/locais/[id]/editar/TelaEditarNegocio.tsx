"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import type { TipoLocal } from "@/types/local";
import { CabecalhoCriarLocal } from "../../../criar-local/components/CabecalhoCriarLocal";
import { FormularioCriarLocal } from "../../../criar-local/components/FormularioCriarLocal";
import styles from "../../../criar-local/criar-local.module.css";
import { useDetalheLocal } from "../hooks/useDetalheLocal";

type Props = {
  id: string;
  tipo: TipoLocal;
};

/** SPEC 091 AP7 — editar local/serviço: o dono ou o admin reabrem o formulário preenchido. */
export const TelaEditarNegocio = ({ id, tipo }: Props) => {
  const { local, carregando, erro } = useDetalheLocal(id, tipo);
  const { usuario } = useAuth();
  const rotulo = tipo === "servico" ? "serviço" : "local";

  if (carregando) return <p className={styles.hintOpcional}>Carregando…</p>;
  if (erro || !local) return <p role="alert">{erro ?? `Não achamos este ${rotulo}.`}</p>;
  if (!local.souDono && usuario?.admin !== true) {
    return (
      <div className={styles.tela}>
        <p role="alert">Só o dono ou a equipe editam este {rotulo}.</p>
        <Link href={`/${tipo === "servico" ? "servicos" : "locais"}/${id}`}>Voltar</Link>
      </div>
    );
  }

  return (
    <div className={styles.tela}>
      <CabecalhoCriarLocal titulo={tipo === "servico" ? "Editar Serviço" : "Editar Local"} />
      <FormularioCriarLocal tipo={tipo} inicial={local} />
    </div>
  );
};
