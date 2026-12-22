import type { OrganizadorPublico } from "@/types/organizador";
import styles from "./organizador.module.css";

type Props = {
  organizador: OrganizadorPublico | null | undefined;
};

const urlInstagram = (usuario: string): string =>
  `https://www.instagram.com/${encodeURIComponent(usuario)}/`;

/**
 * SPEC 080 — tag do organizador aprovado no perfil.
 * SPEC 091 AP5: quem só é fotógrafo mostra "Fotógrafo · @insta" (o Instagram só
 * vem quando a pessoa marcou "Mostrar no meu perfil").
 * SPEC 091 AP14: o Instagram vira link em destaque, ao lado do selo, em todo papel
 * (negócio, evento, fotógrafo) que marcou a caixa.
 */
export const TagOrganizador = ({ organizador }: Props) => {
  if (!organizador) return null;
  const instagram = organizador.instagram?.trim() || null;
  if (organizador.soFotografo) {
    const conteudo = (
      <>
        <span className="material-symbols-outlined" aria-hidden>
          photo_camera
        </span>
        Fotógrafo · {instagram ? `@${instagram}` : organizador.empresa}
      </>
    );
    return instagram ? (
      <a
        className={`${styles.tag} ${styles.tagInstagram}`}
        href={urlInstagram(instagram)}
        target="_blank"
        rel="noopener noreferrer"
        title={organizador.empresa}
        aria-label={`Instagram de ${organizador.empresa}: @${instagram}`}
      >
        {conteudo}
      </a>
    ) : (
      <span className={styles.tag} title={organizador.empresa}>
        {conteudo}
      </span>
    );
  }
  return (
    <>
      <span className={styles.tag} title={organizador.empresa}>
        <span className="material-symbols-outlined" aria-hidden>
          storefront
        </span>
        Organizador · {organizador.empresa}
      </span>
      {organizador.fotografo ? (
        <span className={styles.tag}>
          <span className="material-symbols-outlined" aria-hidden>
            photo_camera
          </span>
          Fotógrafo
        </span>
      ) : null}
      {instagram ? (
        <a
          className={`${styles.tag} ${styles.tagInstagram}`}
          href={urlInstagram(instagram)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Instagram de ${organizador.empresa}: @${instagram}`}
        >
          <span className="material-symbols-outlined" aria-hidden>
            alternate_email
          </span>
          {instagram}
        </a>
      ) : null}
    </>
  );
};
