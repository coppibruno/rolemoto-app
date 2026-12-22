"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { clubeLideradoDe, podeCriarEvento } from "@/lib/permissao-evento";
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
          usuario.admin === true ? null : (clubeLideradoDe(usuario)?.sigla ?? null)
        }
        organizador={usuario.admin !== true}
      />
      <Link href="/series-evento" className={styles.linkSerie}>
        <span className="material-symbols-outlined" aria-hidden>
          event_repeat
        </span>
        Ver meus encontros semanais
        <span className={`material-symbols-outlined ${styles.linkSerieSeta}`} aria-hidden>
          chevron_right
        </span>
      </Link>
      <FormularioCriarEvento />
    </div>
  );
};
