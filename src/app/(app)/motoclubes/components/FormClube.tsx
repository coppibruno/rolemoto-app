"use client";

import { useEffect, useRef, useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { api, ApiError } from "@/lib/api";
import { geocodeService } from "@/lib/geocode";
import { uploadImagemMotoclube } from "@/lib/storage";
import type { MotoclubeAdmin, PessoaMin, TipoClube } from "@/types/motoclube";
import { Avatar } from "./Comuns";
import styles from "../motoclubes.module.css";

const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export type ValoresClube = {
  nome: string;
  sigla: string;
  brasaoUrl: string;
  capaUrl: string;
  cidade: string;
  uf: string;
  anoFundacao: string;
  descricao: string;
  instagram: string;
  lider: PessoaMin | null;
};

export const valoresDe = (c: MotoclubeAdmin | null): ValoresClube => ({
  nome: c?.nome ?? "",
  sigla: c?.sigla ?? "",
  brasaoUrl: c?.brasaoUrl ?? "",
  capaUrl: c?.capaUrl ?? "",
  cidade: c?.cidade ?? "",
  uf: c?.uf ?? "PR",
  anoFundacao: c?.anoFundacao ? String(c.anoFundacao) : "",
  descricao: c?.descricao ?? "",
  instagram: c?.instagram ?? "",
  lider: c?.lider ?? null,
});

type Props = {
  /** `organizador` (SPEC 080): cadastro completo, sem escolher o líder (é quem cria). */
  modo: "admin" | "lider" | "organizador";
  /** SPEC 086 — no Grupo o brasão é opcional e o `tipo` vai no cadastro. */
  tipo?: TipoClube;
  inicial: ValoresClube;
  salvarRotulo: string;
  onSalvar: (dados: Record<string, unknown>) => Promise<void>;
};

/** Upload de imagem com prévia. */
const CampoImagem = ({
  rotulo,
  valor,
  tipo,
  onMudar,
}: {
  rotulo: string;
  valor: string;
  tipo: "brasao" | "capa";
  onMudar: (url: string) => void;
}) => {
  const { firebaseUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const escolher = async (arquivo: File | undefined) => {
    if (!arquivo || !firebaseUser) return;
    setEnviando(true);
    setErro(null);
    try {
      onMudar(await uploadImagemMotoclube(firebaseUser.uid, arquivo));
    } catch {
      setErro("Não foi possível enviar a imagem.");
    } finally {
      setEnviando(false);
    }
  };
  return (
    <div className={styles.campo}>
      <span className={styles.rotulo}>{rotulo}</span>
      <div className={styles.uploadImagem} style={tipo === "capa" ? { flexDirection: "column", alignItems: "stretch" } : undefined}>
        {valor ? (
          <Foto src={valor} tamanho="media" alt="" className={tipo === "brasao" ? styles.previaBrasao : styles.previaCapa} />
        ) : (
          <span className={tipo === "brasao" ? styles.previaBrasao : styles.previaCapa} aria-hidden>
            <span className="material-symbols-outlined">{tipo === "brasao" ? "shield" : "image"}</span>
          </span>
        )}
        <div className={styles.acoes}>
          <button
            type="button"
            className={`${styles.botaoSecundario} ${styles.botaoPequeno}`}
            disabled={enviando}
            onClick={() => input.current?.click()}
          >
            {enviando ? "Enviando…" : valor ? "Trocar" : "Enviar imagem"}
          </button>
          {valor && tipo === "capa" ? (
            <button type="button" className={`${styles.botaoSecundario} ${styles.botaoPequeno}`} onClick={() => onMudar("")}>
              Tirar
            </button>
          ) : null}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => void escolher(e.target.files?.[0])}
      />
      {erro ? <span className={styles.erro}>{erro}</span> : null}
    </div>
  );
};

/** Busca de usuário para o líder (admin). */
const BuscaLider = ({ valor, onEscolher }: { valor: PessoaMin | null; onEscolher: (p: PessoaMin | null) => void }) => {
  const [texto, setTexto] = useState("");
  const [achados, setAchados] = useState<PessoaMin[]>([]);
  useEffect(() => {
    const termo = texto.trim();
    if (termo.length < 2) {
      setAchados([]);
      return;
    }
    const id = window.setTimeout(() => {
      api<{ itens: PessoaMin[] }>(`/admin/usuarios/buscar?q=${encodeURIComponent(termo)}`)
        .then((r) => setAchados(r.itens.slice(0, 6)))
        .catch(() => setAchados([]));
    }, 300);
    return () => window.clearTimeout(id);
  }, [texto]);
  return (
    <div className={styles.campo}>
      <span className={styles.rotulo}>Líder *</span>
      {valor ? (
        <div className={styles.cardLider}>
          <span className={styles.cardLiderLink}>
            <Avatar fotoUrl={valor.fotoUrl} />
            <span className={styles.pessoaTextos}>
              <span className={styles.pessoaNome}>{valor.nome || valor.apelido}</span>
              <span className={styles.pessoaMeta}>@{valor.apelido}</span>
            </span>
          </span>
          <button type="button" className={`${styles.botaoSecundario} ${styles.botaoPequeno}`} onClick={() => onEscolher(null)}>
            Trocar
          </button>
        </div>
      ) : (
        <>
          <input
            className={styles.input}
            value={texto}
            placeholder="Buscar usuário pelo nome ou apelido"
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Buscar líder"
          />
          {achados.length > 0 ? (
            <div className={styles.sugestoes}>
              {achados.map((p) => (
                <button
                  key={p.uid}
                  type="button"
                  className={styles.sugestao}
                  onClick={() => {
                    onEscolher(p);
                    setTexto("");
                  }}
                >
                  <Avatar fotoUrl={p.fotoUrl} />
                  <span>
                    {p.nome} <span className={styles.dica}>@{p.apelido}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

/** SPEC 078 — cadastro/edição. Admin edita tudo; o líder, brasão, capa, descrição e Instagram. */
export const FormClube = ({ modo, tipo, inicial, salvarRotulo, onSalvar }: Props) => {
  const grupo = tipo === "grupo";
  const [v, setV] = useState<ValoresClube>(inicial);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const admin = modo === "admin";
  const completo = admin || modo === "organizador";
  const muda = <K extends keyof ValoresClube>(k: K, valor: ValoresClube[K]) =>
    setV((a) => ({ ...a, [k]: valor }));

  const salvar = async () => {
    setErro(null);
    if (completo) {
      if (!v.nome.trim() || !v.sigla.trim() || !v.cidade.trim()) {
        setErro("Preencha nome, sigla e cidade.");
        return;
      }
      if (!v.brasaoUrl && !grupo) {
        setErro("Envie o brasão do clube.");
        return;
      }
      if (admin && !v.lider) {
        setErro("Escolha o líder.");
        return;
      }
    }
    setSalvando(true);
    try {
      const dados: Record<string, unknown> = {
        brasaoUrl: v.brasaoUrl,
        capaUrl: v.capaUrl || null,
        descricao: v.descricao,
        instagram: v.instagram || null,
      };
      if (completo) {
        Object.assign(dados, {
          ...(tipo ? { tipo } : {}),
          nome: v.nome,
          sigla: v.sigla,
          cidade: v.cidade,
          uf: v.uf,
          anoFundacao: v.anoFundacao ? Number(v.anoFundacao) : null,
          ...(admin ? { liderId: v.lider?.uid } : {}),
        });
        if (v.cidade.trim() !== inicial.cidade || v.uf !== inicial.uf || !inicial.cidade) {
          const achado = (await geocodeService.buscar(`${v.cidade}, ${v.uf}, Brasil`, {
            estiloLabel: "curto",
            restritoSul: false,
          }).catch(() => []))[0];
          if (achado) Object.assign(dados, { sedeLat: achado.lat, sedeLng: achado.lng });
        }
      }
      await onSalvar(dados);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className={styles.form}>
      {completo ? (
        <>
          <label className={styles.campo}>
            <span className={styles.rotulo}>Nome *</span>
            <input className={styles.input} value={v.nome} maxLength={60} onChange={(e) => muda("nome", e.target.value)} placeholder={grupo ? "Ex.: Trilheiros do Vale" : "Ex.: Abutres Moto Clube"} />
          </label>
          <div className={styles.linhaCampos}>
            <label className={styles.campo}>
              <span className={styles.rotulo}>Sigla *</span>
              <input className={styles.input} value={v.sigla} maxLength={10} onChange={(e) => muda("sigla", e.target.value.toUpperCase())} placeholder="AMC" />
            </label>
            <label className={styles.campo}>
              <span className={styles.rotulo}>Fundação</span>
              <input className={styles.input} value={v.anoFundacao} inputMode="numeric" maxLength={4} onChange={(e) => muda("anoFundacao", e.target.value.replace(/\D/g, ""))} placeholder="1989" />
            </label>
          </div>
          <div className={styles.linhaCampos}>
            <label className={styles.campo}>
              <span className={styles.rotulo}>Cidade da sede *</span>
              <input className={styles.input} value={v.cidade} onChange={(e) => muda("cidade", e.target.value)} placeholder="Curitiba" />
            </label>
            <label className={styles.campo}>
              <span className={styles.rotulo}>UF *</span>
              <select className={styles.select} value={v.uf} onChange={(e) => muda("uf", e.target.value)}>
                {UFS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {admin ? <BuscaLider valor={v.lider} onEscolher={(p) => muda("lider", p)} /> : null}
        </>
      ) : null}
      <CampoImagem rotulo={completo && !grupo ? "Brasão *" : "Brasão"} valor={v.brasaoUrl} tipo="brasao" onMudar={(u) => muda("brasaoUrl", u)} />
      <CampoImagem rotulo="Capa" valor={v.capaUrl} tipo="capa" onMudar={(u) => muda("capaUrl", u)} />
      <label className={styles.campo}>
        <span className={styles.rotulo}>Descrição</span>
        <textarea className={styles.textarea} value={v.descricao} maxLength={500} onChange={(e) => muda("descricao", e.target.value)} placeholder="Conte a história do clube" />
        <span className={styles.dica}>{v.descricao.length}/500</span>
      </label>
      <label className={styles.campo}>
        <span className={styles.rotulo}>Instagram</span>
        <input className={styles.input} value={v.instagram} onChange={(e) => muda("instagram", e.target.value)} placeholder="@seuclube" />
      </label>
      {erro ? <p className={styles.erro} role="alert">{erro}</p> : null}
      <button type="button" className={styles.botaoPrimario} disabled={salvando} onClick={() => void salvar()}>
        {salvando ? "Salvando…" : salvarRotulo}
      </button>
    </div>
  );
};
