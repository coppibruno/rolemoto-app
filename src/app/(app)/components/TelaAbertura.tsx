import styles from "./TelaAbertura.module.css";

/**
 * Continuação da splash nativa enquanto a sessão carrega: mesmo fundo, mesma
 * arte e mesmo tamanho (166 dp), para a troca de uma pela outra não aparecer.
 */
export const TelaAbertura = () => (
  <div className={styles.tela} role="status" aria-label="Carregando">
    <span className={styles.moto} aria-hidden />
    <span className={styles.spinner} aria-hidden />
  </div>
);
