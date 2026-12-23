"use client";

import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { linkAfiliado } from "@/lib/afiliado";
import type { Afiliado, AfiliadoConta } from "@/types/afiliado";
import { afiliadosService } from "../services/afiliados.service";
import styles from "../afiliados.module.css";

const dataConta = (iso: string): string => {
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "" : data.toLocaleDateString("pt-BR");
};

type Props = {
  afiliado: Afiliado;
};

export const ItemAfiliado = ({ afiliado }: Props) => {
  const [copiado, setCopiado] = useState(false);
  const link = linkAfiliado(afiliado.id);
  const [aberto, setAberto] = useState(false);
  const [contas, setContas] = useState<AfiliadoConta[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);

  const carregarContas = async () => {
    setCarregando(true);
    setErro(false);
    try {
      setContas(await afiliadosService.contas(afiliado.id));
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  };

  const alternarContas = () => {
    const abrir = !aberto;
    setAberto(abrir);
    if (abrir && contas === null && !carregando) void carregarContas();
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1600);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <article className={styles.item}>
      <div className={styles.itemTopo}>
        <span className={styles.itemNome}>{afiliado.nome}</span>
        <span className={styles.itemCodigo}>{afiliado.id}</span>
      </div>
      <button type="button" className={styles.itemLink} onClick={() => void copiar()}>
        <span className={styles.itemLinkTexto}>{link}</span>
        <span className="material-symbols-outlined" aria-hidden>
          {copiado ? "check" : "content_copy"}
        </span>
        <span className={styles.srOnly}>{copiado ? "Link copiado" : "Copiar link"}</span>
      </button>
      <dl className={styles.numeros}>
        <div>
          <dt>Cliques</dt>
          <dd>{afiliado.cliques}</dd>
        </div>
        <div>
          <dt>Contas</dt>
          <dd>
            {afiliado.contas > 0 ? (
              <button
                type="button"
                className={styles.numeroBotao}
                aria-expanded={aberto}
                aria-controls={`contas-${afiliado.id}`}
                onClick={alternarContas}
              >
                {afiliado.contas}
                <span className="material-symbols-outlined" aria-hidden>
                  {aberto ? "expand_less" : "expand_more"}
                </span>
                <span className={styles.srOnly}>
                  {aberto ? "Esconder contas" : "Ver contas"}
                </span>
              </button>
            ) : (
              afiliado.contas
            )}
          </dd>
        </div>
      </dl>
      {aberto ? (
        <div id={`contas-${afiliado.id}`} className={styles.contas}>
          {carregando ? <p className={styles.contasVazio}>Carregando…</p> : null}
          {erro ? (
            <div className={styles.erro}>
              <p>Não deu para carregar as contas.</p>
              <button type="button" onClick={() => void carregarContas()}>
                Tentar de novo
              </button>
            </div>
          ) : null}
          {contas && contas.length === 0 ? (
            <p className={styles.contasVazio}>Nenhuma conta encontrada.</p>
          ) : null}
          {contas && contas.length > 0 ? (
            <ul className={styles.contasLista}>
              {contas.map((conta) => (
                <li key={conta.uid}>
                  <Link href={`/perfil/${conta.uid}`} className={styles.conta}>
                    {conta.fotoUrl ? (
                      <Foto src={conta.fotoUrl} tamanho="mini" alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className={styles.contaSemFoto} aria-hidden>
                        <span className="material-symbols-outlined">person</span>
                      </span>
                    )}
                    <span className={styles.contaTextos}>
                      <span className={styles.contaNome}>{conta.nome || "Sem nome"}</span>
                      {conta.apelido ? (
                        <span className={styles.contaApelido}>@{conta.apelido}</span>
                      ) : null}
                    </span>
                    <span className={styles.contaData}>{dataConta(conta.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
};
