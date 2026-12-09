"use client";

import { useRouter } from "next/navigation";
import { GuardaPermissao } from "@/app/(app)/components/GuardaPermissao";
import { urlClube } from "@/lib/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho, useToast } from "./Comuns";
import { FormClube, valoresDe } from "./FormClube";
import styles from "../motoclubes.module.css";

/**
 * SPEC 080 — organizador com `criarMotoclube` cadastra o próprio clube.
 * Mesmo formulário do admin, sem escolher o líder: quem cria é o líder.
 */
const Conteudo = () => {
  const router = useRouter();
  const toast = useToast();

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Novo motoclube" fallback="/" />
      <p className={styles.aviso}>
        Você será o líder do clube e poderá convidar os membros. Cada pessoa participa de um clube
        só.
      </p>
      <FormClube
        modo="organizador"
        inicial={valoresDe(null)}
        salvarRotulo="Cadastrar clube"
        onSalvar={async (dados) => {
          const criado = await motoclubeService.criarComoOrganizador(dados);
          toast.mostrar(`${criado.sigla} cadastrado`);
          router.replace(urlClube(criado.slug));
        }}
      />
      {toast.elemento}
    </div>
  );
};

export const TelaNovoClube = () => (
  <GuardaPermissao permissao="criarMotoclube">
    <Conteudo />
  </GuardaPermissao>
);
