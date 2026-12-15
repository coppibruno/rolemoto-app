"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { temPermissao } from "@/lib/organizador";
import { urlClube } from "@/lib/motoclube";
import type { TipoClube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho, useToast } from "./Comuns";
import { FormClube, valoresDe } from "./FormClube";
import styles from "../motoclubes.module.css";

const Escolha = ({ podeMotoclube }: { podeMotoclube: boolean }) => {
  const router = useRouter();
  const opcao = (tipo: TipoClube, icone: string, titulo: string, texto: string) => (
    <button
      type="button"
      className={styles.cardEntrada}
      onClick={() => router.replace(`/motoclubes/novo?tipo=${tipo}`)}
    >
      <span className="material-symbols-outlined" aria-hidden>
        {icone}
      </span>
      <span className={styles.pessoaTextos}>
        <span className={styles.pessoaNome}>{titulo}</span>
        <span className={styles.pessoaMeta} style={{ whiteSpace: "normal" }}>
          {texto}
        </span>
      </span>
      <span className="material-symbols-outlined" aria-hidden>
        chevron_right
      </span>
    </button>
  );
  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Criar" fallback="/motoclubes" />
      <p className={styles.aviso}>O que você quer criar?</p>
      {podeMotoclube
        ? opcao("motoclube", "shield", "Motoclube", "Entrada só por convite do líder. Cada pessoa fica em um só.")
        : null}
      {opcao("grupo", "groups", "Grupo", "A pessoa pode pedir para entrar. Dá para estar em vários grupos.")}
    </div>
  );
};

/**
 * SPEC 086 — escolhe o tipo e cadastra. Grupo é de qualquer piloto (até 3 como líder);
 * Motoclube continua exigindo `criarMotoclube` (SPEC 080).
 */
export const TelaNovoClube = () => {
  const router = useRouter();
  const toast = useToast();
  const { usuario } = useAuth();
  const params = useSearchParams();
  const podeMotoclube = temPermissao(usuario, "criarMotoclube");
  const pedido = params.get("tipo");
  if (!usuario) return null;
  const tipo: TipoClube | null =
    pedido === "grupo" ? "grupo" : pedido === "motoclube" && podeMotoclube ? "motoclube" : null;
  if (!tipo) return <Escolha podeMotoclube={podeMotoclube} />;

  const grupo = tipo === "grupo";
  return (
    <div className={styles.tela}>
      <Cabecalho titulo={grupo ? "Novo grupo" : "Novo motoclube"} fallback="/motoclubes" />
      <p className={styles.aviso}>
        {grupo
          ? "Você será o líder do grupo. Quem quiser entrar pede e você (ou um admin) aprova. Você pode liderar até 3 grupos."
          : "Você será o líder do clube e poderá convidar os membros. Cada pessoa participa de um motoclube só."}
      </p>
      <FormClube
        modo="organizador"
        tipo={tipo}
        inicial={valoresDe(null)}
        salvarRotulo={grupo ? "Criar grupo" : "Cadastrar clube"}
        onSalvar={async (dados) => {
          const criado = await motoclubeService.criarComoOrganizador(dados);
          toast.mostrar(`${criado.sigla} criado`);
          router.replace(urlClube(criado.slug));
        }}
      />
      {toast.elemento}
    </div>
  );
};
