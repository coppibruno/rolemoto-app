import Link from "next/link";
import styles from "../perfil.module.css";

type Props = {
  /** Locais e serviços (SPEC 075) de que a conta é dona. O balcão é o mesmo. */
  locais: { id: string; nome: string; tipo?: "local" | "servico" }[];
};

export const FaixaMeusPontos = ({ locais }: Props) => {
  // Com um negócio só, o atalho do Perfil já leva ao balcão (SPEC 092 AM11).
  if (locais.length < 2) return null;

  return (
    <section id="meu-negocio" className={styles.meusPontos} aria-labelledby="titulo-meus-pontos">
      <h2 id="titulo-meus-pontos" className={styles.meusPontosTitulo}>
        Meu negócio
      </h2>
      <ul className={styles.meusPontosLista}>
        {locais.map((local) => (
          <li key={local.id}>
            <Link href={`/locais/${local.id}/balcao`} className={styles.meusPontosLinha}>
              <span className="material-symbols-outlined" aria-hidden>
                {local.tipo === "servico" ? "build" : "storefront"}
              </span>
              <span className={styles.meusPontosNome}>{local.nome}</span>
              <span className="material-symbols-outlined" aria-hidden>
                chevron_right
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
