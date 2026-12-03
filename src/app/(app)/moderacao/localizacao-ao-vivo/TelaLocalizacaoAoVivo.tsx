"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { GuardaAdmin } from "../../components/GuardaAdmin";

type Piloto = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  verificado: boolean;
};

/** SPEC 076 CR6 — admin liga e desliga quem cria rolê com localização ao vivo. */
const Conteudo = () => {
  const [verificados, setVerificados] = useState<Piloto[]>([]);
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Piloto[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await api<{ itens: Piloto[] }>("/admin/usuarios/localizacao-ao-vivo");
      setVerificados(r.itens);
    } catch {
      setErro("Não foi possível carregar a lista.");
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 2) {
      setAchados([]);
      return;
    }
    const id = window.setTimeout(() => {
      api<{ itens: Piloto[] }>(`/admin/usuarios/buscar?q=${encodeURIComponent(termo)}`)
        .then((r) => setAchados(r.itens))
        .catch(() => setAchados([]));
    }, 300);
    return () => window.clearTimeout(id);
  }, [busca]);

  const alternar = async (piloto: Piloto, ativo: boolean) => {
    setOcupado(piloto.uid);
    setErro(null);
    try {
      await api(`/admin/usuarios/${encodeURIComponent(piloto.uid)}/localizacao-ao-vivo`, {
        method: "PUT",
        body: JSON.stringify({ ativo }),
      });
      setAchados((atual) =>
        atual.map((p) => (p.uid === piloto.uid ? { ...p, verificado: ativo } : p)),
      );
      await carregar();
    } catch {
      setErro("Não foi possível alterar. Tente de novo.");
    } finally {
      setOcupado(null);
    }
  };

  const linha = (p: Piloto) => (
    <li
      key={p.uid}
      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 0" }}
    >
      <span>
        <strong>{p.apelido || p.nome}</strong>
        {p.apelido ? <span style={{ opacity: 0.7 }}> · {p.nome}</span> : null}
      </span>
      <button
        type="button"
        disabled={ocupado === p.uid}
        onClick={() => void alternar(p, !p.verificado)}
        style={{ minHeight: 40, padding: "0 14px", borderRadius: 9999, border: "none", cursor: "pointer" }}
      >
        {p.verificado ? "Remover" : "Verificar"}
      </button>
    </li>
  );

  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
      <Link href="/perfil">← Voltar</Link>
      <h1>Localização ao vivo — pilotos verificados</h1>
      <p>Só quem está aqui pode criar rolê com localização em tempo real (mapa do grupo e SOS).</p>
      {erro ? <p role="alert">{erro}</p> : null}
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar por apelido ou nome"
        aria-label="Buscar piloto"
        style={{ minHeight: 44, padding: "0 12px", borderRadius: 8 }}
      />
      {achados.length > 0 ? <ul style={{ listStyle: "none", padding: 0 }}>{achados.map(linha)}</ul> : null}
      <h2>Verificados ({verificados.length})</h2>
      <ul style={{ listStyle: "none", padding: 0 }}>{verificados.map(linha)}</ul>
    </div>
  );
};

export const TelaLocalizacaoAoVivo = () => (
  <GuardaAdmin>
    <Conteudo />
  </GuardaAdmin>
);
