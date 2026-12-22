"use client";

import { useState } from "react";
import { pedidoDonoService } from "@/app/(app)/admin/pedidos-dono/pedidos-dono.service";
import { ApiError } from "@/lib/api";
import type { LocalDetalhe } from "@/types/local";
import { useCampoEnderecoLocal } from "../hooks/useCampoEnderecoLocal";
import { CampoEnderecoLocal } from "./CampoEnderecoLocal";
import styles from "../criar-local.module.css";

type Props = {
  local: LocalDetalhe;
};

/**
 * SPEC 091 AP7 (Q30) — o dono não muda endereço nem ponto direto: "Mudar endereço"
 * abre o campo e envia um pedido para a equipe aprovar.
 */
export const EnderecoTravado = ({ local }: Props) => {
  const [aberto, setAberto] = useState(false);
  const [enviado, setEnviado] = useState(local.pedidoEnderecoPendente === true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campo = useCampoEnderecoLocal();

  const enviar = async () => {
    setErro(null);
    setEnviando(true);
    try {
      const ponto = await campo.resolverPontoPendente();
      if (ponto.lat == null || ponto.lng == null || ponto.endereco.trim().length < 3) {
        setErro("Escolha um endereço da lista, use o GPS ou o mapa");
        return;
      }
      await pedidoDonoService.pedir("endereco", local.id, {
        endereco: ponto.endereco.trim(),
        lat: ponto.lat,
        lng: ponto.lng,
      });
      setEnviado(true);
      setAberto(false);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para enviar o pedido.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={styles.cartao}>
      <span className={styles.label}>Endereço</span>
      <p>{local.endereco}</p>
      {enviado ? (
        <p className={styles.hintOpcional}>
          Pedido de mudança de endereço enviado. A equipe responde em breve.
        </p>
      ) : aberto ? (
        <>
          <CampoEnderecoLocal campo={campo} desabilitado={enviando} />
          {erro ? (
            <p className={styles.erroCampo} role="alert">
              {erro}
            </p>
          ) : null}
          <button type="button" className={styles.botaoGps} disabled={enviando} onClick={() => void enviar()}>
            {enviando ? "Enviando…" : "Enviar pedido de mudança"}
          </button>
        </>
      ) : (
        <button type="button" className={styles.botaoGps} onClick={() => setAberto(true)}>
          Mudar endereço
        </button>
      )}
    </div>
  );
};
