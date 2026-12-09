"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { podeCriarEvento } from "@/lib/permissao-evento";
import { CabecalhoCriarEvento } from "./CabecalhoCriarEvento";
import { FormularioCriarEvento } from "./FormularioCriarEvento";
import { IntroPainelAdmin } from "./IntroPainelAdmin";
import styles from "../criar-evento.module.css";

export const TelaCriarEvento = () => {
  const router = useRouter();
  const { usuario } = useAuth();
  const pode = podeCriarEvento(usuario);

  useEffect(() => {
    if (usuario && !pode) {
      router.replace("/");
    }
  }, [usuario, pode, router]);

  if (!usuario || !pode) {
    return null;
  }

  return (
    <div className={styles.tela}>
      <CabecalhoCriarEvento fotoUrl={usuario.fotoUrl} nome={usuario.nome} />
      <IntroPainelAdmin
        clube={
          usuario.admin === true || usuario.motoclube?.papel !== "lider"
            ? null
            : (usuario.motoclube?.sigla ?? null)
        }
        organizador={usuario.admin !== true}
      />
      <FormularioCriarEvento />
    </div>
  );
};
