"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import { useAncoraRolagem } from "../hooks/useAncoraRolagem";
import { usePertoDaTela } from "../hooks/usePertoDaTela";
import { useSequenciaFotos } from "../hooks/useSequenciaFotos";
import { CabecalhoPost } from "./CabecalhoPost";
import { ItemPostFoto } from "./ItemPostFoto";
import styles from "../post-foto.module.css";

type Props = {
  autorUid: string;
  postId: string;
  /** Veio de um aviso de comentário: já abre a conversa. */
  abrirComentarios?: boolean;
};

/** Abre na foto tocada e segue rolando pelas outras do perfil: mais novas acima, antigas abaixo. */
export const TelaPostFoto = ({ autorUid, postId, abrirComentarios = false }: Props) => {
  useCamadaCheia(true);
  const router = useRouter();
  const rolagemRef = useRef<HTMLDivElement>(null);
  const sequencia = useSequenciaFotos(autorUid, postId);
  const { ids, completa, remover, carregarMais } = sequencia;
  const estiloAncora = useAncoraRolagem(rolagemRef, postId, ids, completa);

  const aoChegarNoFim = useCallback(() => void carregarMais(), [carregarMais]);
  const fimRef = usePertoDaTela<HTMLDivElement>(
    rolagemRef,
    sequencia.temMais && !sequencia.carregando && !sequencia.erro,
    aoChegarNoFim,
    1500,
  );

  const aoApagar = (id: string) => {
    if (ids.length <= 1) router.replace("/perfil");
    else remover(id);
  };

  return (
    <div className={styles.tela}>
      <CabecalhoPost autorUid={autorUid} />
      <div ref={rolagemRef} className={styles.rolagem} style={estiloAncora}>
        {ids.map((id) => (
          <ItemPostFoto
            key={id}
            postId={id}
            aberta={id === postId}
            abrirComentarios={abrirComentarios && id === postId}
            containerRef={rolagemRef}
            onApagado={aoApagar}
          />
        ))}
        <div ref={fimRef} className={styles.fim}>
          {sequencia.erro ? (
            <div className={styles.estado}>
              <p>Não foi possível carregar as outras fotos.</p>
              <button
                type="button"
                className={styles.secundario}
                onClick={() => void sequencia.tentarDeNovo()}
              >
                Tentar de novo
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
