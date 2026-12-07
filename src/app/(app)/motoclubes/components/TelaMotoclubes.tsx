"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { formatarDistancia, urlClube } from "@/lib/motoclube";
import { usePontoSugestao } from "@/app/(app)/pilotos/hooks/usePontoSugestao";
import type { MotoclubeCard } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Cabecalho } from "./Comuns";
import styles from "../motoclubes.module.css";

export const CardClube = ({ clube }: { clube: MotoclubeCard }) => {
  const distancia = formatarDistancia(clube.distanciaKm);
  return (
    <Link href={urlClube(clube.slug)} className={styles.cardClube}>
      <img src={clube.brasaoUrl} alt="" className={styles.brasaoCard} />
      <span className={styles.pessoaTextos}>
        <span className={styles.clubeNome}>{clube.nome}</span>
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
      .listar(busca, local.ponto)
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
  }, [busca, local.pronto, local.ponto]);

  const mais = async () => {
    if (!cursor) return;
    const r = await motoclubeService.listar(busca, local.ponto, cursor);
    setItens((a) => [...a, ...r.itens]);
    setCursor(r.proximoCursor);
  };

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Motoclubes" fallback="/pilotos" />
      {usuario?.motoclube ? (
        <Link href={urlClube(usuario.motoclube.slug)} className={styles.cardEntrada}>
          <img src={usuario.motoclube.brasaoUrl} alt="" className={styles.brasaoCard} style={{ width: 44, height: 44 }} />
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
          placeholder="Nome ou sigla do clube"
          aria-label="Buscar motoclube"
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
        <p className={styles.vazio}>{busca ? "Nenhum clube com esse nome." : "Nenhum clube cadastrado ainda."}</p>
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
