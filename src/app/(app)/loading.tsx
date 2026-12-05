import styles from "./app.module.css";

/**
 * Fallback das telas do app. Com ele o Next troca de tela no toque, antes da
 * resposta do servidor: com rede ruim o botão parecia não funcionar.
 */
const CarregandoApp = () => (
  <div className={styles.loading} role="status" aria-label="Carregando">
    <span className={styles.spinner} aria-hidden />
  </div>
);

export default CarregandoApp;
