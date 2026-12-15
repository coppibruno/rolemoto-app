"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { urlClube } from "@/lib/motoclube";
import type { PaginaMotoclube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho } from "./Comuns";
import { FormClube } from "./FormClube";
import { ConfiguracoesClube } from "./ConfiguracoesClube";
import styles from "../motoclubes.module.css";

/** SPEC 078 (MC10) — o líder edita brasão, capa, descrição e Instagram. */
export const TelaEditarClube = ({ slug }: { slug: string }) => {
  const router = useRouter();
  const [pagina, setPagina] = useState<PaginaMotoclube | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    motoclubeService.pagina(slug).then(setPagina).catch(() => setErro(true));
  }, [slug]);

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Editar clube" fallback={urlClube(slug)} />
      {erro ? <p className={styles.vazio}>Não foi possível abrir o clube.</p> : null}
      {pagina && pagina.meuPapel !== "lider" ? (
        <p className={styles.vazio}>Só o líder edita o clube.</p>
      ) : null}
      {pagina && pagina.meuPapel === "lider" ? (
        <>
          <p className={styles.aviso}>
            Nome, sigla e sede só o time do Rolemoto muda. Fale com a gente se precisar.
          </p>
          <ConfiguracoesClube
            slug={slug}
            tipo={pagina.tipo}
            chatAberto={pagina.chatAberto}
            onMudou={() => motoclubeService.pagina(slug).then(setPagina)}
          />
          <FormClube
            modo="lider"
            salvarRotulo="Salvar"
            inicial={{
              nome: pagina.nome,
              sigla: pagina.sigla,
              brasaoUrl: pagina.brasaoUrl,
              capaUrl: pagina.capaUrl ?? "",
              cidade: pagina.cidade,
              uf: pagina.uf,
              anoFundacao: pagina.anoFundacao ? String(pagina.anoFundacao) : "",
              descricao: pagina.descricao,
              instagram: pagina.instagram ?? "",
              lider: null,
            }}
            onSalvar={async (dados) => {
              await motoclubeService.editar(slug, dados);
              router.replace(urlClube(slug));
            }}
          />
        </>
      ) : null}
    </div>
  );
};
