"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { membroDesde, urlClube } from "@/lib/motoclube";
import { BotaoSeguir } from "@/app/(app)/seguir/components/BotaoSeguir";
import type { FiltroMembros, MembroPublico, PapelMotoclube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Avatar, Cabecalho, FolhaConfirmar, MenuPontos, useToast } from "./Comuns";
import styles from "../motoclubes.module.css";

const FILTROS: { valor: FiltroMembros; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "sigo", rotulo: "Quem eu sigo" },
  { valor: "nao_sigo", rotulo: "Quem não sigo" },
];

type Acao =
  | { tipo: "cargo"; membro: MembroPublico }
  | { tipo: "remover"; membro: MembroPublico }
  | { tipo: "transferir"; membro: MembroPublico }
  | { tipo: "papel"; membro: MembroPublico; papel: "admin" | "membro" };

/** SPEC 078 (§7.2) — lista completa de membros; menu ⋮ só para o líder. */
export const TelaMembros = ({ slug }: { slug: string }) => {
  const { usuario, recarregarPerfil } = useAuth();
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroMembros>("todos");
  const [itens, setItens] = useState<MembroPublico[]>([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [souLider, setSouLider] = useState(false);
  const [meuPapel, setMeuPapel] = useState<PapelMotoclube | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [acao, setAcao] = useState<Acao | null>(null);
  const [cargo, setCargo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    const id = window.setTimeout(() => setBusca(texto.trim()), 300);
    return () => window.clearTimeout(id);
  }, [texto]);

  const carregar = useCallback(async () => {
    setEstado("carregando");
    try {
      const r = await motoclubeService.membros(slug, busca, filtro);
      setItens(r.itens);
      setTotal(r.total);
      setCursor(r.proximoCursor);
      setSouLider(r.souLider);
      setMeuPapel(r.meuPapel);
      setEstado("ok");
    } catch {
      setEstado("erro");
    }
  }, [slug, busca, filtro]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const mais = async () => {
    if (!cursor) return;
    const r = await motoclubeService.membros(slug, busca, filtro, cursor);
    setItens((a) => [...a, ...r.itens]);
    setCursor(r.proximoCursor);
  };

  const executar = async () => {
    if (!acao) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      if (acao.tipo === "cargo") {
        await motoclubeService.editarCargo(slug, acao.membro.uid, cargo.trim() || null);
        toast.mostrar("Cargo atualizado");
      } else if (acao.tipo === "papel") {
        await motoclubeService.definirPapel(slug, acao.membro.uid, acao.papel);
        toast.mostrar(
          acao.papel === "admin"
            ? `${acao.membro.apelido} agora é admin`
            : `${acao.membro.apelido} não é mais admin`,
        );
      } else if (acao.tipo === "remover") {
        await motoclubeService.remover(slug, acao.membro.uid);
        toast.mostrar(`${acao.membro.apelido} saiu do clube`);
      } else {
        await motoclubeService.transferir(slug, acao.membro.uid);
        await recarregarPerfil();
        toast.mostrar(`${acao.membro.apelido} agora é o líder`);
      }
      setAcao(null);
      await carregar();
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível concluir.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className={styles.tela}>
      <Cabecalho titulo={`Membros (${total})`} fallback={urlClube(slug)} />
      <label className={styles.campoBusca}>
        <span className="material-symbols-outlined" aria-hidden>
          search
        </span>
        <input
          type="search"
          value={texto}
          placeholder="Buscar por nome ou apelido"
          aria-label="Buscar membro"
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>
      <div className={styles.chips} role="tablist">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            role="tab"
            aria-selected={filtro === f.valor}
            className={`${styles.chip} ${filtro === f.valor ? styles.chipAtivo : ""}`}
            onClick={() => setFiltro(f.valor)}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      {estado === "erro" ? (
        <p className={styles.vazio}>Não foi possível carregar os membros.</p>
      ) : estado === "carregando" && itens.length === 0 ? (
        <div className={styles.esqueleto} style={{ height: 200 }} />
      ) : itens.length === 0 ? (
        <p className={styles.vazio}>Ninguém por aqui com esse filtro.</p>
      ) : (
        <ul className={styles.lista}>
          {itens.map((m) => (
            <li key={m.uid} className={styles.linha}>
              <Link href={`/perfil/${m.uid}`} className={styles.linhaLink}>
                <Avatar fotoUrl={m.fotoUrl} />
                <span className={styles.pessoaTextos}>
                  <span className={styles.pessoaNome}>{m.nome || m.apelido}</span>
                  <span className={styles.pessoaMeta}>
                    {m.tipoConta === "mochilinha" ? `@${m.apelido}` : m.moto || `@${m.apelido}`}
                  </span>
                  <span className={styles.pessoaMeta} style={{ whiteSpace: "normal" }}>
                    {membroDesde(m.entrouEm)}
                  </span>
                  <span className={styles.linhaSelos}>
                    {m.papel === "lider" ? (
                      <span className={styles.seloLider}>
                        <span className="material-symbols-outlined" aria-hidden>
                          workspace_premium
                        </span>
                        Líder
                      </span>
                    ) : null}
                    {m.papel === "admin" ? <span className={styles.seloCargo}>Admin</span> : null}
                    {m.cargo ? <span className={styles.seloCargo}>{m.cargo}</span> : null}
                    {m.tipoConta === "mochilinha" ? (
                      <span className={styles.seloMochilinha}>Mochilinha</span>
                    ) : null}
                  </span>
                </span>
              </Link>
              {m.uid !== usuario?.uid ? (
                <BotaoSeguir uid={m.uid} apelido={m.apelido} seguido={m.seguidoPorMim} />
              ) : null}
              {souLider && m.uid !== usuario?.uid ? (
                <MenuPontos
                  rotulo={`Opções de ${m.apelido}`}
                  itens={[
                    {
                      rotulo: "Editar cargo",
                      icone: "badge",
                      onClick: () => {
                        setCargo(m.cargo ?? "");
                        setErroAcao(null);
                        setAcao({ tipo: "cargo", membro: m });
                      },
                    },
                    {
                      rotulo: m.papel === "admin" ? "Remover admin" : "Tornar admin",
                      icone: "admin_panel_settings",
                      onClick: () => {
                        setErroAcao(null);
                        setAcao({
                          tipo: "papel",
                          membro: m,
                          papel: m.papel === "admin" ? "membro" : "admin",
                        });
                      },
                    },
                    {
                      rotulo: "Transferir liderança",
                      icone: "workspace_premium",
                      onClick: () => {
                        setErroAcao(null);
                        setAcao({ tipo: "transferir", membro: m });
                      },
                    },
                    {
                      rotulo: "Remover do clube",
                      icone: "person_remove",
                      perigo: true,
                      onClick: () => {
                        setErroAcao(null);
                        setAcao({ tipo: "remover", membro: m });
                      },
                    },
                  ]}
                />
              ) : meuPapel === "admin" && m.uid !== usuario?.uid && m.papel === "membro" ? (
                <MenuPontos
                  rotulo={`Opções de ${m.apelido}`}
                  itens={[
                    {
                      rotulo: "Remover do clube",
                      icone: "person_remove",
                      perigo: true,
                      onClick: () => {
                        setErroAcao(null);
                        setAcao({ tipo: "remover", membro: m });
                      },
                    },
                  ]}
                />
              ) : souLider ? (
                <MenuPontos
                  rotulo="Minhas opções"
                  itens={[
                    {
                      rotulo: "Editar meu cargo",
                      icone: "badge",
                      onClick: () => {
                        setCargo(m.cargo ?? "");
                        setErroAcao(null);
                        setAcao({ tipo: "cargo", membro: m });
                      },
                    },
                  ]}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <button type="button" className={styles.botaoSecundario} onClick={() => void mais()}>
          Carregar mais
        </button>
      ) : null}

      {acao?.tipo === "cargo" ? (
        <FolhaConfirmar
          titulo={`Cargo de ${acao.membro.apelido}`}
          texto="Texto livre, só para exibição (até 30 caracteres). Vazio tira o cargo."
          confirmar="Salvar"
          ocupado={ocupado}
          onConfirmar={() => void executar()}
          onFechar={() => setAcao(null)}
        >
          <input
            className={styles.input}
            value={cargo}
            maxLength={30}
            placeholder="Ex.: Vice-presidente, Road captain"
            onChange={(e) => setCargo(e.target.value)}
            aria-label="Cargo"
          />
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {acao?.tipo === "remover" ? (
        <FolhaConfirmar
          titulo="Remover do clube?"
          texto={`${acao.membro.apelido} deixa de ser membro. Ele não recebe aviso e só volta com novo convite.`}
          confirmar="Remover"
          perigo
          ocupado={ocupado}
          onConfirmar={() => void executar()}
          onFechar={() => setAcao(null)}
        >
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {acao?.tipo === "papel" ? (
        <FolhaConfirmar
          titulo={acao.papel === "admin" ? "Tornar admin?" : "Remover admin?"}
          texto={
            acao.papel === "admin"
              ? `${acao.membro.apelido} poderá convidar, aprovar solicitações, remover membros, escrever no chat fechado e enviar avisos. Não muda as configurações do clube.`
              : `${acao.membro.apelido} volta a ser membro comum.`
          }
          confirmar={acao.papel === "admin" ? "Tornar admin" : "Remover admin"}
          ocupado={ocupado}
          onConfirmar={() => void executar()}
          onFechar={() => setAcao(null)}
        >
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {acao?.tipo === "transferir" ? (
        <FolhaConfirmar
          titulo="Transferir liderança?"
          texto={`${acao.membro.apelido} passa a ser o líder do clube e você vira membro. Só o líder convida, remove e edita o clube.`}
          confirmar="Transferir"
          ocupado={ocupado}
          onConfirmar={() => void executar()}
          onFechar={() => setAcao(null)}
        >
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {toast.elemento}
    </div>
  );
};
