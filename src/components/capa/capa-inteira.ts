import { enderecoFoto } from "@/lib/versao-foto";
import type { CSSProperties } from "react";
import styles from "./capa-inteira.module.css";

/** Classe do contêiner e da imagem do "flyer inteiro" (SPEC 091 AP10, Q24). */
export const classeFundoCapa = styles.fundo;
export const classeImagemInteira = styles.inteira;

/** Estilo do contêiner: o fundo desfocado é a própria imagem. */
export const estiloFundoCapa = (url: string): CSSProperties =>
  ({ "--capa-fundo": `url("${enderecoFoto(url, "media").replace(/"/g, "%22")}")` }) as CSSProperties;
