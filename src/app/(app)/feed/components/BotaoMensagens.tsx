"use client";

import Link from "next/link";
import { IconeBalao } from "@/components/icones/IconeBalao";
import { useMarketplaceNaoLidas } from "@/hooks/useMarketplaceNaoLidas";
import { useMensagensNaoLidas } from "@/hooks/useMensagensNaoLidas";
import { useAuth } from "@/hooks/useAuth";
import styles from "../feed.module.css";

const rotuloContador = (total: number): string => (total > 9 ? "9+" : String(total));

export const BotaoMensagens = ({ habilitado }: { habilitado: boolean }) => {
  const { usuario } = useAuth();
  // SPEC 092 AM12: o contador do topo soma as duas caixas.
  const total =
    useMensagensNaoLidas(habilitado) +
    useMarketplaceNaoLidas(habilitado && usuario?.marketplaceLiberado === true);
  const rotulo =
    total > 0
      ? `Mensagens, ${total} ${total === 1 ? "conversa não lida" : "conversas não lidas"}`
      : "Mensagens";

  return (
    <Link href="/mensagens" className={styles.encontrarPilotos} aria-label={rotulo}>
      <IconeBalao />
      {total > 0 ? (
        <span className={styles.contadorMensagens} aria-hidden>
          {rotuloContador(total)}
        </span>
      ) : null}
    </Link>
  );
};
