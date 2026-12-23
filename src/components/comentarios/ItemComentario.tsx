"use client";

import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { MenuModeracao } from "@/app/(app)/moderacao/components/MenuModeracao";
import { useAuth } from "@/hooks/useAuth";
import type { ComentarioPost } from "@/types/post-foto";
import type { AlvoDenuncia } from "@/types/moderacao";
import { formatarDataMeta } from "@/app/(app)/perfil/formatar-data-historico";
import styles from "./comentarios.module.css";

type Props = {
  comentario: ComentarioPost;
  onApagar: (id: string) => void;
  alvoDenuncia?: AlvoDenuncia;
  /** Sem estes, o comentário fica só para leitura (ex.: foto do clube para quem não é membro). */
  onCurtir?: (id: string) => void;
  onResponder?: (comentario: ComentarioPost) => void;
  /** Dentro da conversa de outro comentário: recuo e avatar menor. */
  aninhado?: boolean;
};

const rotuloCurtidas = (total: number) => (total === 1 ? "1 curtida" : `${total} curtidas`);

export const ItemComentario = ({
  comentario,
  onApagar,
  alvoDenuncia = "comentario_post",
  onCurtir,
  onResponder,
  aninhado = false,
}: Props) => {
  const { usuario } = useAuth();
  const proprio = usuario?.uid === comentario.autor.uid;
  const curtido = Boolean(comentario.curtidoPorMim);
  const total = comentario.totalCurtidas ?? 0;
  const mencao = comentario.respostaA;

  return (
    <li
      className={`${styles.comentario} ${aninhado ? styles.aninhado : ""}`}
      data-testid="comentario"
    >
      <Link
        href={`/perfil/${encodeURIComponent(comentario.autor.uid)}`}
        aria-label={comentario.autor.apelido}
      >
        {comentario.autor.fotoUrl ? (
          <Foto
            src={comentario.autor.fotoUrl}
            tamanho="mini"
            alt=""
            className={`${styles.avatarPequeno} ${aninhado ? styles.avatarMini : ""}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className={`${styles.avatarPequeno} ${aninhado ? styles.avatarMini : ""}`}
            aria-hidden
          />
        )}
      </Link>
      <div className={styles.comentarioCorpo}>
        <p className={styles.comentarioTexto}>
          <Link href={`/perfil/${encodeURIComponent(comentario.autor.uid)}`}>
            <strong>{comentario.autor.apelido}</strong>
          </Link>{" "}
          {mencao ? (
            <Link
              href={`/perfil/${encodeURIComponent(mencao.uid)}`}
              className={styles.mencao}
            >
              @{mencao.apelido}
            </Link>
          ) : null}
          {mencao ? " " : null}
          {comentario.texto}
        </p>
        <span className={styles.comentarioMeta}>
          {formatarDataMeta(comentario.createdAt)}
          {onResponder ? (
            <button
              type="button"
              className={styles.acaoComentario}
              onClick={() => onResponder(comentario)}
            >
              Responder
            </button>
          ) : null}
          {comentario.podeApagar ? (
            <button
              type="button"
              className={styles.apagarComentario}
              onClick={() => onApagar(comentario.id)}
            >
              Apagar
            </button>
          ) : null}
          {!proprio ? (
            <MenuModeracao
              contexto="comentario"
              alvoId={comentario.id}
              alvoTipo={alvoDenuncia}
              autorUid={comentario.autor.uid}
              autorApelido={comentario.autor.apelido}
            />
          ) : null}
        </span>
      </div>
      {onCurtir ? (
        <button
          type="button"
          className={`${styles.curtirComentario} ${curtido ? styles.curtido : ""}`}
          aria-label={`${curtido ? "Descurtir" : "Curtir"} comentário${total > 0 ? ` (${rotuloCurtidas(total)})` : ""}`}
          aria-pressed={curtido}
          onClick={() => onCurtir(comentario.id)}
        >
          <span
            className="material-symbols-outlined"
            aria-hidden
            style={curtido ? { fontVariationSettings: "'FILL' 1" } : undefined}
          >
            favorite
          </span>
          {total > 0 ? (
            <span className={styles.totalCurtidas} aria-hidden>
              {total}
            </span>
          ) : null}
        </button>
      ) : null}
    </li>
  );
};
