"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { ApiError } from "@/lib/api";
import { urlClube } from "@/lib/motoclube";
import { GuardaAdmin } from "@/app/(app)/components/GuardaAdmin";
import type { MotoclubeAdmin } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho, FolhaConfirmar, useToast } from "./Comuns";
import { FormClube, valoresDe } from "./FormClube";
import styles from "../motoclubes.module.css";

type Modo = { tipo: "lista" } | { tipo: "novo" } | { tipo: "editar"; clube: MotoclubeAdmin };

/** SPEC 078 (MC5) — admin cadastra, edita e arquiva motoclubes. */
const Conteudo = () => {
  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [texto, setTexto] = useState("");
  const [status, setStatus] = useState<"ativo" | "arquivado" | "">("ativo");
  const [semLider, setSemLider] = useState(false);
  const [itens, setItens] = useState<MotoclubeAdmin[]>([]);
  const [totalSemLider, setTotalSemLider] = useState(0);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [arquivar, setArquivar] = useState<MotoclubeAdmin | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const toast = useToast();

  const carregar = useCallback(async () => {
    try {
      const r = await motoclubeService.admin.listar(texto.trim(), status, semLider);
      setItens(r.itens);
      setTotalSemLider(r.totalSemLider);
      setEstado("ok");
    } catch {
      setEstado("erro");
    }
  }, [texto, status, semLider]);

  useEffect(() => {
    const id = window.setTimeout(() => void carregar(), 250);
    return () => window.clearTimeout(id);
  }, [carregar]);

  const confirmarArquivar = async () => {
    if (!arquivar) return;
    setOcupado(true);
    setErro(null);
    try {
      await motoclubeService.admin.arquivar(arquivar.id);
      toast.mostrar(`${arquivar.sigla} arquivado`);
      setArquivar(null);
      setModo({ tipo: "lista" });
      await carregar();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível arquivar.");
    } finally {
      setOcupado(false);
    }
  };

  if (modo.tipo !== "lista") {
    const editando = modo.tipo === "editar" ? modo.clube : null;
    return (
      <div className={styles.tela}>
        <header className={styles.cabecalho}>
          <button type="button" className={styles.icone} aria-label="Voltar" onClick={() => setModo({ tipo: "lista" })}>
            <span className="material-symbols-outlined" aria-hidden>
              arrow_back
            </span>
          </button>
          <h1 className={styles.tituloPagina}>{editando ? `Editar ${editando.sigla}` : "Novo motoclube"}</h1>
          <span className={styles.icone} aria-hidden />
        </header>
        {editando?.semLider ? (
          <p className={`${styles.aviso} ${styles.avisoAlerta}`}>
            Este clube está sem líder. Escolha um membro ou um usuário sem clube.
          </p>
        ) : null}
        <FormClube
          key={editando?.id ?? "novo"}
          modo="admin"
          inicial={valoresDe(editando)}
          salvarRotulo={editando ? "Salvar alterações" : "Cadastrar clube"}
          onSalvar={async (dados) => {
            if (editando) {
              await motoclubeService.admin.editar(editando.id, dados);
              toast.mostrar("Clube atualizado");
            } else {
              const criado = await motoclubeService.admin.criar(dados);
              toast.mostrar(`${criado.sigla} cadastrado`);
            }
            setModo({ tipo: "lista" });
            await carregar();
          }}
        />
        {editando ? (
          <button type="button" className={styles.botaoPerigo} onClick={() => setArquivar(editando)}>
            <span className="material-symbols-outlined" aria-hidden>
              archive
            </span>
            Arquivar clube
          </button>
        ) : null}
        {arquivar ? (
          <FolhaConfirmar
            titulo={`Arquivar ${arquivar.sigla}?`}
            texto="A página sai do ar, todos os vínculos e convites são encerrados e os selos somem dos perfis. Rolês passados ficam, sem o brasão."
            confirmar="Arquivar"
            perigo
            ocupado={ocupado}
            onConfirmar={() => void confirmarArquivar()}
            onFechar={() => setArquivar(null)}
          >
            {erro ? <p className={styles.erro}>{erro}</p> : null}
          </FolhaConfirmar>
        ) : null}
        {toast.elemento}
      </div>
    );
  }

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Motoclubes (admin)" fallback="/perfil" />
      {totalSemLider > 0 ? (
        <button type="button" className={`${styles.aviso} ${styles.avisoAlerta}`} style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setSemLider(true)}>
          ⚠️ {totalSemLider} {totalSemLider === 1 ? "clube está" : "clubes estão"} sem líder. Toque para ver.
        </button>
      ) : null}
      <button type="button" className={styles.botaoPrimario} onClick={() => setModo({ tipo: "novo" })}>
        <span className="material-symbols-outlined" aria-hidden>
          add
        </span>
        Cadastrar motoclube
      </button>
      <label className={styles.campoBusca}>
        <span className="material-symbols-outlined" aria-hidden>
          search
        </span>
        <input type="search" value={texto} placeholder="Nome ou sigla" aria-label="Buscar clube" onChange={(e) => setTexto(e.target.value)} />
      </label>
      <div className={styles.chips}>
        {([
          ["ativo", "Ativos"],
          ["arquivado", "Arquivados"],
          ["", "Todos"],
        ] as const).map(([valor, rotulo]) => (
          <button
            key={rotulo}
            type="button"
            className={`${styles.chip} ${status === valor ? styles.chipAtivo : ""}`}
            onClick={() => setStatus(valor)}
          >
            {rotulo}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.chip} ${semLider ? styles.chipAtivo : ""}`}
          onClick={() => setSemLider((v) => !v)}
        >
          Sem líder
        </button>
      </div>
      {estado === "erro" ? (
        <p className={styles.vazio}>Não foi possível carregar.</p>
      ) : itens.length === 0 && estado === "ok" ? (
        <p className={styles.vazio}>Nenhum clube aqui.</p>
      ) : (
        <ul className={styles.listaRoles}>
          {itens.map((c) => (
            <li key={c.id} className={styles.cardClube}>
              <Foto src={c.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoCard} />
              <span className={styles.pessoaTextos}>
                <span className={styles.clubeNome}>{c.nome}</span>
                <span className={styles.pessoaMeta}>
                  {c.sigla} · {c.cidade}/{c.uf} · {c.totalMembros} {c.totalMembros === 1 ? "membro" : "membros"}
                </span>
                <span className={styles.pessoaMeta}>
                  {c.status === "arquivado" ? (
                    "Arquivado"
                  ) : c.semLider || !c.lider ? (
                    <strong style={{ color: "var(--primary-container)" }}>⚠️ Sem líder</strong>
                  ) : (
                    <>Líder: @{c.lider.apelido}</>
                  )}
                </span>
              </span>
              <span className={styles.acoes} style={{ flexDirection: "column" }}>
                {c.status === "ativo" ? (
                  <>
                    <button type="button" className={`${styles.botaoSecundario} ${styles.botaoPequeno}`} onClick={() => setModo({ tipo: "editar", clube: c })}>
                      Editar
                    </button>
                    <Link href={urlClube(c.slug)} className={`${styles.botaoSecundario} ${styles.botaoPequeno}`}>
                      Ver
                    </Link>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      {toast.elemento}
    </div>
  );
};

export const TelaAdminMotoclubes = () => (
  <GuardaAdmin>
    <Conteudo />
  </GuardaAdmin>
);
