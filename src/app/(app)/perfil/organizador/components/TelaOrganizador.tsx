"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BotaoDirectOrganizador } from "@/components/organizador/BotaoDirectOrganizador";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import {
  DESTINO_PERMISSAO,
  PERMISSOES_ORGANIZADOR,
  PRAZO_APROVACAO,
  ROTULO_PERMISSAO,
  campoNomeDosChips,
  montarMensagemPedido,
  permissoesQueFaltam,
} from "@/lib/organizador";
import type { PermissaoOrganizador } from "@/types/organizador";
import { organizadorService } from "../organizador.service";
import styles from "../organizador.module.css";
import { ChipsPedido } from "./ChipsPedido";

/** Chips que já vêm marcados: `?fotografo=1` (antigo) ou `?pedir=criarLocal,criarEvento`. */
const marcadosDaUrl = (params: URLSearchParams): PermissaoOrganizador[] => {
  const pedidos = (params.get("pedir") ?? "").split(",");
  if (params.get("fotografo") === "1") pedidos.push("fotografo");
  return PERMISSOES_ORGANIZADOR.filter((p) => pedidos.includes(p));
};

/**
 * SPEC 080/091 — `/perfil/organizador`, "Publicar no app": pedir (com chips do que
 * a pessoa quer), acompanhar o pedido, ver o que foi liberado e pedir mais.
 */
export const TelaOrganizador = () => {
  const router = useRouter();
  const params = useSearchParams();
  const { usuario, recarregarPerfil } = useAuth();
  const org = usuario?.organizador ?? null;
  const [empresa, setEmpresa] = useState(org?.empresa ?? "");
  const [instagram, setInstagram] = useState(org?.instagram ? `@${org.instagram}` : "");
  const [instagramPublico, setInstagramPublico] = useState(org?.instagramPublico ?? true);
  const [marcados, setMarcados] = useState<PermissaoOrganizador[]>(() => marcadosDaUrl(params));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!usuario) return null;

  const alternar = (p: PermissaoOrganizador) =>
    setMarcados((atual) => (atual.includes(p) ? atual.filter((x) => x !== p) : [...atual, p]));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await organizadorService.pedir({
        empresa: (org?.status === "aprovado" ? org.empresa : empresa).trim(),
        instagram: instagram.trim(),
        instagramPublico,
        permissoes: marcados,
      });
      setMarcados([]);
      await recarregarPerfil();
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  const campoNome = campoNomeDosChips(marcados);

  const campoInstagram = (
    <>
      <label className={styles.label} htmlFor="org-instagram">
        Instagram <small>(opcional)</small>
      </label>
      <input
        id="org-instagram"
        className={styles.input}
        value={instagram}
        onChange={(e) => setInstagram(e.target.value)}
        placeholder="@suamarca"
        autoCapitalize="none"
        spellCheck={false}
        disabled={enviando}
      />
      <label className={styles.permissaoPedido}>
        <input
          type="checkbox"
          checked={instagramPublico}
          onChange={(e) => setInstagramPublico(e.target.checked)}
          disabled={enviando}
        />
        Mostrar no meu perfil
      </label>
    </>
  );

  const erroEnvio = erro ? (
    <p className={styles.erro} role="alert">
      {erro}
    </p>
  ) : null;

  const formularioNovo = (rotulo: string) => (
    <form className={styles.formulario} onSubmit={enviar} noValidate>
      <ChipsPedido
        legenda="O que você quer publicar?"
        disponiveis={PERMISSOES_ORGANIZADOR}
        marcados={marcados}
        onAlternar={alternar}
        desabilitado={enviando}
      />
      <label className={styles.label} htmlFor="org-empresa">
        {campoNome.rotulo}
      </label>
      <input
        id="org-empresa"
        className={styles.input}
        value={empresa}
        onChange={(e) => setEmpresa(e.target.value)}
        placeholder={campoNome.placeholder}
        maxLength={60}
        autoComplete="organization"
        disabled={enviando}
      />
      {campoInstagram}
      {erroEnvio}
      <button
        type="submit"
        className={styles.botaoPrimario}
        disabled={enviando || empresa.trim().length < 2 || marcados.length === 0}
      >
        {enviando ? "Enviando…" : rotulo}
      </button>
    </form>
  );

  const pedidas = org?.pedePermissoes ?? [];
  const faltam = permissoesQueFaltam(org);

  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <button
          type="button"
          className={styles.voltar}
          aria-label="Voltar"
          onClick={() => router.push("/perfil")}
        >
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </button>
        <h1 className={styles.tituloPagina}>Publicar no app</h1>
      </header>
      <p className={styles.texto}>Fotógrafo, organizador de evento ou dono de estabelecimento.</p>

      {org?.status === "aprovado" ? (
        <section className={styles.secao}>
          <p className={styles.texto}>
            Você publica como <strong>{org.empresa}</strong>.
          </p>
          <h2 className={styles.tituloSecao}>O que você pode publicar</h2>
          <ul className={styles.permissoes}>
            {org.permissoes.map((p) => (
              <li key={p}>
                <span className="material-symbols-outlined" aria-hidden>
                  check_circle
                </span>
                {ROTULO_PERMISSAO[p]}
                <Link href={DESTINO_PERMISSAO[p]} className={styles.linkPermissao}>
                  Abrir
                </Link>
              </li>
            ))}
          </ul>
          {org.permissoes.length === 0 ? (
            <p className={styles.texto}>Nenhuma permissão liberada no momento.</p>
          ) : null}

          {pedidas.length > 0 ? (
            <>
              <p className={styles.alerta}>
                <span className="material-symbols-outlined" aria-hidden>
                  hourglass_top
                </span>
                <span>
                  Aguardando a equipe: {pedidas.map((p) => ROTULO_PERMISSAO[p]).join(", ")}.
                </span>
              </p>
              <p className={styles.prazo}>{PRAZO_APROVACAO}.</p>
              <BotaoDirectOrganizador mensagem={montarMensagemPedido(org.empresa, pedidas)} />
            </>
          ) : null}

          {faltam.length > 0 ? (
            <form className={styles.formulario} onSubmit={enviar} noValidate>
              <ChipsPedido
                legenda="Quero publicar também…"
                disponiveis={faltam}
                marcados={marcados}
                onAlternar={alternar}
                desabilitado={enviando}
              />
              {campoInstagram}
              {erroEnvio}
              <button
                type="submit"
                className={styles.botaoPrimario}
                disabled={enviando || marcados.length === 0}
              >
                {enviando ? "Enviando…" : "Pedir"}
              </button>
            </form>
          ) : null}
        </section>
      ) : org?.status === "pendente" ? (
        <section className={styles.secao}>
          <p className={styles.alerta}>
            <span className="material-symbols-outlined" aria-hidden>
              hourglass_top
            </span>
            <span>
              Aguardando aprovação da equipe para <strong>{org.empresa}</strong>.
            </span>
          </p>
          {pedidas.length > 0 ? (
            <p className={styles.texto}>
              Você pediu: {pedidas.map((p) => ROTULO_PERMISSAO[p]).join(", ")}.
            </p>
          ) : null}
          <p className={styles.prazo}>{PRAZO_APROVACAO}. Mande uma mensagem para agilizar.</p>
          <BotaoDirectOrganizador mensagem={montarMensagemPedido(org.empresa, pedidas)} />
        </section>
      ) : (
        <section className={styles.secao}>
          {org?.status === "recusado" ? (
            <p className={styles.alerta}>
              <span className="material-symbols-outlined" aria-hidden>
                info
              </span>
              <span>
                Seu pedido não foi aprovado{org.motivo ? `: ${org.motivo}` : "."} Você pode pedir
                de novo.
              </span>
            </p>
          ) : (
            <p className={styles.texto}>
              A equipe aprova o pedido e libera o que você pode publicar. {PRAZO_APROVACAO}.
            </p>
          )}
          {formularioNovo(org?.status === "recusado" ? "Pedir de novo" : "Enviar pedido")}
        </section>
      )}
    </div>
  );
};
