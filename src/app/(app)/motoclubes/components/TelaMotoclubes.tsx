"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { formatarDistancia, urlClube } from "@/lib/motoclube";
import { usePontoSugestao } from "@/app/(app)/pilotos/hooks/usePontoSugestao";
import type { MotoclubeCard, TipoClube } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho } from "./Comuns";
import styles from "../motoclubes.module.css";

export const CardClube = ({ clube }: { clube: MotoclubeCard }) => {
  const distancia = formatarDistancia(clube.distanciaKm);
  return (
    <Link href={urlClube(clube.slug)} className={styles.cardClube}>
      {clube.brasaoUrl ? (
        <Foto src={clube.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoCard} />
      ) : (
        <span className={styles.brasaoCard} aria-hidden style={{ display: "grid", placeItems: "center" }}>
          <span className="material-symbols-outlined">groups</span>
        </span>
      )}
      <span className={styles.pessoaTextos}>
        <span className={styles.clubeNome}>
          {clube.nome}
          {clube.tipo === "grupo" ? <span className={styles.seloCargo}>Grupo</span> : null}
        </span>
        <span className={styles.pessoaMeta}>
          {clube.sigla} · {clube.cidade}/{clube.uf}
        </span>
        <span className={styles.pessoaMeta}>
          {clube.totalMembros} {clube.totalMembros === 1 ? "membro" : "membros"}
        </span>
      </span>
      {distancia ? <span className={styles.distancia}>{distancia}</span> : null}
    </Link>
  );
};

/** SPEC 078 (MC14) — descoberta: busca por nome ou sigla, do mais perto ao mais longe. */
export const TelaMotoclubes = () => {
  const { usuario } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const tipo: TipoClube = params.get("tipo") === "grupo" ? "grupo" : "motoclube";
  const grupos = usuario?.grupos ?? [];
  const local = usePontoSugestao();
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [itens, setItens] = useState<MotoclubeCard[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");

  useEffect(() => {
    const id = window.setTimeout(() => setBusca(texto.trim()), 300);
    return () => window.clearTimeout(id);
  }, [texto]);

  useEffect(() => {
    if (!local.pronto) return;
    let ativo = true;
    setEstado("carregando");
    motoclubeService
      .listar(busca, local.ponto, null, tipo)
      .then((r) => {
        if (!ativo) return;
        setItens(r.itens);
        setCursor(r.proximoCursor);
        setEstado("ok");
      })
      .catch(() => ativo && setEstado("erro"));
    return () => {
      ativo = false;
    };
  }, [busca, local.pronto, local.ponto, tipo]);

  const mais = async () => {
    if (!cursor) return;
    const r = await motoclubeService.listar(busca, local.ponto, cursor, tipo);
    setItens((a) => [...a, ...r.itens]);
    setCursor(r.proximoCursor);
  };

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Clubes" fallback="/pilotos" />
      <div className={styles.chips} role="tablist">
        {(["motoclube", "grupo"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tipo === t}
            className={`${styles.chip} ${tipo === t ? styles.chipAtivo : ""}`}
            onClick={() => router.replace(`/motoclubes?tipo=${t}`)}
          >
            {t === "motoclube" ? "Motoclubes" : "Grupos"}
          </button>
        ))}
      </div>
      {tipo === "grupo" ? (
        <>
          {grupos.map((g) => (
            <Link key={g.id} href={urlClube(g.slug)} className={styles.cardEntrada}>
              {g.brasaoUrl ? (
                <Foto src={g.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoCard} style={{ width: 44, height: 44 }} />
              ) : (
                <span className="material-symbols-outlined" aria-hidden>
                  groups
                </span>
              )}
              <span className={styles.pessoaTextos}>
                <span className={styles.pessoaMeta}>Seu grupo</span>
                <span className={styles.pessoaNome}>{g.nome}</span>
              </span>
              <span className="material-symbols-outlined" aria-hidden>
                chevron_right
              </span>
            </Link>
          ))}
          <Link href="/motoclubes/novo?tipo=grupo" className={styles.cardEntrada}>
            <span className="material-symbols-outlined" aria-hidden>
              add_circle
            </span>
            <span className={styles.pessoaTextos}>
              <span className={styles.pessoaNome}>Criar um grupo</span>
              <span className={styles.pessoaMeta}>Quem quiser entrar pede e você aprova</span>
            </span>
            <span className="material-symbols-outlined" aria-hidden>
              chevron_right
            </span>
          </Link>
        </>
      ) : usuario?.motoclube ? (
        <Link href={urlClube(usuario.motoclube.slug)} className={styles.cardEntrada}>
          <Foto src={usuario.motoclube.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoCard} style={{ width: 44, height: 44 }} />
          <span className={styles.pessoaTextos}>
            <span className={styles.pessoaMeta}>Seu clube</span>
            <span className={styles.pessoaNome}>{usuario.motoclube.nome}</span>
          </span>
          <span className="material-symbols-outlined" aria-hidden>
            chevron_right
          </span>
        </Link>
      ) : (
        <Link href="/perfil/motoclube" className={styles.cardEntrada}>
          <span className="material-symbols-outlined" aria-hidden>
            mail
          </span>
          <span className={styles.pessoaTextos}>
            <span className={styles.pessoaNome}>Convites de motoclube</span>
            <span className={styles.pessoaMeta}>A entrada é só por convite do líder</span>
          </span>
          <span className="material-symbols-outlined" aria-hidden>
            chevron_right
          </span>
        </Link>
      )}
      <label className={styles.campoBusca}>
        <span className="material-symbols-outlined" aria-hidden>
          search
        </span>
        <input
          type="search"
          value={texto}
          placeholder={tipo === "grupo" ? "Nome do grupo" : "Nome ou sigla do clube"}
          aria-label="Buscar clube"
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>
      {estado === "erro" ? (
        <p className={styles.vazio}>Não deu para carregar os clubes.</p>
      ) : estado === "carregando" && itens.length === 0 ? (
        <>
          <div className={styles.esqueleto} style={{ height: 80 }} />
          <div className={styles.esqueleto} style={{ height: 80 }} />
        </>
      ) : itens.length === 0 ? (
        <p className={styles.vazio}>{busca
            ? "Nenhum clube com esse nome."
            : tipo === "grupo"
              ? "Nenhum grupo criado ainda."
              : "Nenhum clube cadastrado ainda."}</p>
      ) : (
        <ul className={styles.listaRoles}>
          {itens.map((c) => (
            <li key={c.id}>
              <CardClube clube={c} />
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <button type="button" className={styles.botaoSecundario} onClick={() => void mais()}>
          Carregar mais
        </button>
      ) : null}
    </div>
  );
};
