import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import type { LocalDetalhe } from "@/types/local";
import { CTA_AVALIAR, CTA_VER_AVALIACAO } from "../constants";
import styles from "../local-detalhe.module.css";

type Props = {
  local: LocalDetalhe;
};

/** SPEC 092 AM6 — dono e quem cadastrou o ponto não avaliam o próprio negócio. */
export const BlocoAvaliacaoLocal = ({ local }: Props) => {
  const { usuario } = useAuth();
  const proprio = local.souDono || (usuario != null && local.criadorId === usuario.uid);
  if (proprio) {
    return (
      <p className={styles.notaDono}>
        {local.souDono
          ? "Você não pode avaliar o seu próprio negócio. Quem passa por aqui avalia."
          : "Você cadastrou este ponto, por isso não avalia. Quem passa por aqui avalia."}
      </p>
    );
  }
  return (
    <Link href={`/locais/${local.id}/avaliar`} className={styles.ctaAvaliacao}>
      <span className="material-symbols-outlined" aria-hidden>
        star
      </span>
      {local.avaliado ? CTA_VER_AVALIACAO : CTA_AVALIAR}
    </Link>
  );
};
