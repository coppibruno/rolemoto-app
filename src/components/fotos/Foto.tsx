"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { enderecoFoto, marcarSemVersao, versaoFoto, type TamanhoFoto } from "@/lib/versao-foto";
import styles from "./foto.module.css";

type Props = Omit<ComponentPropsWithoutRef<"img">, "src" | "fetchPriority"> & {
  src: string;
  /** `mini` (320 px): avatar e miniatura. `media` (960 px): card e capa. `original`: só no zoom. */
  tamanho: TamanhoFoto;
  /** Capa do topo: baixa na hora e antes das outras. */
  prioridade?: boolean;
  /** Para quem mede a imagem (zoom). */
  imgRef?: RefObject<HTMLImageElement | null>;
};

type Fase = "carregando" | "surgindo" | "pronta";

const FotoUnica = ({
  src,
  tamanho,
  prioridade,
  className,
  loading,
  onLoad,
  onError,
  imgRef,
  ...resto
}: Props) => {
  const [endereco, setEndereco] = useState(() => enderecoFoto(src, tamanho));
  const [fase, setFase] = useState<Fase>("carregando");
  const refInterna = useRef<HTMLImageElement>(null);
  const ref = imgRef ?? refInterna;

  /**
   * `true` se ainda resta um endereço para tentar: a original ou, no zoom, a versão
   * de 960 px (foto de iPhone em HEIC só abre na versão, que é WebP).
   */
  const tentarOutro = (): boolean => {
    if (tamanho === "original") {
      const versao = endereco === src ? versaoFoto(src, "media") : null;
      if (versao) setEndereco(versao);
      return versao !== null;
    }
    if (endereco === src) return false;
    marcarSemVersao(endereco);
    setEndereco(src);
    return true;
  };

  // Já no cache, ou resolvida antes de o React assumir a página: `onLoad` não vem mais.
  useLayoutEffect(() => {
    const img = ref.current;
    if (!img?.complete) return;
    if (img.naturalWidth > 0) setFase("pronta");
    else if (!tentarOutro()) setFase("pronta");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aoCarregar = (evento: SyntheticEvent<HTMLImageElement>) => {
    setFase((atual) => (atual === "carregando" ? "surgindo" : atual));
    onLoad?.(evento);
  };

  const aoFalhar = (evento: SyntheticEvent<HTMLImageElement>) => {
    if (tentarOutro()) return;
    setFase("pronta");
    onError?.(evento);
  };

  const estado =
    fase === "carregando" ? styles.carregando : fase === "surgindo" ? styles.surgir : "";
  return (
    <img
      {...resto}
      ref={ref}
      className={[className, estado].filter(Boolean).join(" ") || undefined}
      loading={loading ?? (prioridade ? "eager" : "lazy")}
      fetchPriority={prioridade ? "high" : undefined}
      onLoad={aoCarregar}
      onError={aoFalhar}
      src={endereco}
    />
  );
};

/**
 * SPEC 095 PF4/PF5 — toda foto do app passa por aqui: pede o tamanho certo, cai
 * para a original se a versão não existe e só aparece quando está inteira.
 */
export const Foto = (props: Props) => <FotoUnica key={props.src} {...props} />;
