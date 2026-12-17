import { paisDoCodigo, siglaDoSelo, urlBandeira } from "@/lib/bandeiras/imagem";
import styles from "./bandeira.module.css";

type Props = {
  codigo: string;
  nome: string;
  /** Altura em px (4:3). Padrão 30. */
  altura?: number;
};

/**
 * Bandeira 4:3 com cantos arredondados. Estado sem imagem própria vira selo:
 * bandeira do país ao fundo e a sigla da província por cima (SPEC 090 Q6).
 */
export const MiniaturaBandeira = ({ codigo, nome, altura = 30 }: Props) => {
  const largura = Math.round((altura * 4) / 3);
  const estilo = { width: largura, height: altura };
  const url = urlBandeira(codigo);
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={nome} width={largura} height={altura} className={styles.imagem} style={estilo} loading="lazy" />
    );
  }
  const pais = urlBandeira(paisDoCodigo(codigo));
  return (
    <span
      role="img"
      aria-label={nome}
      className={styles.selo}
      style={{ ...estilo, backgroundImage: pais ? `url(${pais})` : undefined }}
    >
      <span className={styles.seloSigla}>{siglaDoSelo(codigo, nome)}</span>
    </span>
  );
};
