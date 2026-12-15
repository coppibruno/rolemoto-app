import Link from "next/link";
import styles from "../marketplace.module.css";

export const AvisoNaoLiberado = () => (
  <div className={styles.vazio}>
    <span className="material-symbols-outlined" aria-hidden>storefront</span>
    <p>O Marketplace ainda não está liberado. Em breve você vai poder comprar e vender por aqui.</p>
    <Link href="/" className={styles.botaoSecundario}>Voltar ao início</Link>
  </div>
);
