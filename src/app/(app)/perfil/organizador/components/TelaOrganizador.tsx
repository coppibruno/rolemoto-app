"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BotaoDirectOrganizador } from "@/components/organizador/BotaoDirectOrganizador";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { ROTULO_PERMISSAO } from "@/lib/organizador";
import { organizadorService } from "../organizador.service";
import styles from "../organizador.module.css";

/** SPEC 080 — `/perfil/organizador`: pedir, acompanhar ou ver as permissões. */
export const TelaOrganizador = () => {
  const router = useRouter();
  const params = useSearchParams();
  const { usuario, recarregarPerfil } = useAuth();
  const org = usuario?.organizador ?? null;
  const [empresa, setEmpresa] = useState(org?.empresa ?? "");
  const [instagram, setInstagram] = useState(org?.instagram ? `@${org.instagram}` : "");
  const [souFotografo, setSouFotografo] = useState(params.get("fotografo") === "1");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!usuario) return null;

  const enviar = async (e: FormEvent, fotografoForcado = false) => {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await organizadorService.pedir({
        empresa: empresa.trim(),
        instagram: instagram.trim(),
        fotografo: souFotografo || fotografoForcado,
      });
      await recarregarPerfil();
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  const formulario = (rotulo: string) => (
    <form className={styles.formulario} onSubmit={enviar} noValidate>
      <label className={styles.label} htmlFor="org-empresa">
        Empresa, marca ou evento
      </label>
      <input
        id="org-empresa"
        className={styles.input}
        value={empresa}
        onChange={(e) => setEmpresa(e.target.value)}
        placeholder="Ex: Binski Detail"
        maxLength={60}
        autoComplete="organization"
        disabled={enviando}
      />
      <label className={styles.label} htmlFor="org-instagram">
        Instagram da marca <small>(opcional)</small>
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
          checked={souFotografo}
          onChange={(e) => setSouFotografo(e.target.checked)}
          disabled={enviando}
        />
        Sou fotógrafo (quero publicar álbuns de eventos)
      </label>
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      <button
        type="submit"
        className={styles.botaoPrimario}
        disabled={enviando || empresa.trim().length < 2}
      >
        {enviando ? "Enviando…" : rotulo}
      </button>
    </form>
  );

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
        <h1 className={styles.tituloPagina}>Organizador</h1>
      </header>

      {org?.status === "aprovado" ? (
        <section className={styles.secao}>
          <p className={styles.texto}>
            Você é organizador como <strong>{org.empresa}</strong>. Use o botão + da barra de
            baixo para publicar.
          </p>
          <h2 className={styles.tituloSecao}>O que você pode criar</h2>
          <ul className={styles.permissoes}>
            {org.permissoes.map((p) => (
              <li key={p}>
                <span className="material-symbols-outlined" aria-hidden>
                  check_circle
                </span>
                {ROTULO_PERMISSAO[p]}
              </li>
            ))}
            {usuario.verificadoLocalizacaoAoVivo ? (
              <li>
                <span className="material-symbols-outlined" aria-hidden>
                  check_circle
                </span>
                Criar rolê com localização ao vivo
              </li>
            ) : null}
          </ul>
          {org.permissoes.length === 0 ? (
            <p className={styles.texto}>Nenhuma permissão liberada no momento.</p>
          ) : null}
          {!org.permissoes.includes("fotografo") ? (
            org.pedeFotografo ? (
              <p className={styles.alerta}>
                <span className="material-symbols-outlined" aria-hidden>
                  hourglass_top
                </span>
                Pedido de fotógrafo aguardando a equipe.
              </p>
            ) : (
              <form
                className={styles.formulario}
                onSubmit={(e) => {
                  setSouFotografo(true);
                  void enviar(e, true);
                }}
              >
                {erro ? (
                  <p className={styles.erro} role="alert">
                    {erro}
                  </p>
                ) : null}
                <button type="submit" className={styles.botaoPrimario} disabled={enviando}>
                  {enviando ? "Enviando…" : "Sou fotógrafo · pedir acesso"}
                </button>
              </form>
            )
          ) : null}
        </section>
      ) : org?.status === "pendente" ? (
        <section className={styles.secao}>
          <p className={styles.alerta}>
            <span className="material-symbols-outlined" aria-hidden>
              hourglass_top
            </span>
            Aguardando aprovação da equipe para <strong>{org.empresa}</strong>.
          </p>
          {org.pedeFotografo ? (
            <p className={styles.texto}>Você pediu também a permissão de fotógrafo.</p>
          ) : null}
          <p className={styles.texto}>
            Se ainda não mandou, envie uma mensagem para a gente no Instagram. Isso agiliza a
            aprovação.
          </p>
          <BotaoDirectOrganizador mostrarMensagem />
        </section>
      ) : (
        <section className={styles.secao}>
          {org?.status === "recusado" ? (
            <p className={styles.alerta}>
              <span className="material-symbols-outlined" aria-hidden>
                info
              </span>
              Seu pedido não foi aprovado{org.motivo ? `: ${org.motivo}` : "."} Você pode
              pedir de novo.
            </p>
          ) : (
            <p className={styles.texto}>
              Para organizadores de eventos, motoclubes, lojas e empresas que querem divulgar
              eventos, locais ou serviços no Rolê Moto. A equipe aprova o pedido e libera o que
              você pode publicar.
            </p>
          )}
          {formulario(org?.status === "recusado" ? "Pedir de novo" : "Pedir para ser organizador")}
        </section>
      )}
    </div>
  );
};
