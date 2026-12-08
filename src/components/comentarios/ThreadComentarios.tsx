"use client";

import type { ComentarioPost } from "@/types/post-foto";
import type { AlvoDenuncia } from "@/types/moderacao";
import { agruparConversas } from "./agrupar-conversas";
import { ItemComentario } from "./ItemComentario";
import styles from "./comentarios.module.css";

type Props = {
  /** Do mais novo para o mais antigo, como a API devolve. */
  itens: ComentarioPost[];
  onApagar: (id: string) => void;
  onCurtir?: (id: string) => void;
  onResponder?: (comentario: ComentarioPost) => void;
  alvoDenuncia?: AlvoDenuncia;
  className?: string;
};

export const ThreadComentarios = ({
  itens,
  onApagar,
  onCurtir,
  onResponder,
  alvoDenuncia,
  className,
}: Props) => (
  <ul className={className}>
    {agruparConversas(itens).map(({ raiz, respostas }) => (
      <li key={raiz.id} className={styles.conversa}>
        <ul className={styles.conversaLista}>
          <ItemComentario
            comentario={raiz}
            onApagar={onApagar}
            onCurtir={onCurtir}
            onResponder={onResponder}
            alvoDenuncia={alvoDenuncia}
          />
          {respostas.map((resposta) => (
            <ItemComentario
              key={resposta.id}
              comentario={resposta}
              onApagar={onApagar}
              onCurtir={onCurtir}
              onResponder={onResponder}
              alvoDenuncia={alvoDenuncia}
              aninhado
            />
          ))}
        </ul>
      </li>
    ))}
  </ul>
);
