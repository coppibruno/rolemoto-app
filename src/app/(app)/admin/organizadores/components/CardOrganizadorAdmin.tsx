"use client";

import { useState } from "react";
import Link from "next/link";
import { Foto } from "@/components/fotos/Foto";
import { ApiError } from "@/lib/api";
import { PERMISSOES_ORGANIZADOR, ROTULO_PERMISSAO } from "@/lib/organizador";
import type {
  ItemOrganizadorAdmin,
  PermissaoOrganizador,
  StatusOrganizador,
} from "@/types/organizador";
import { SwitchPainelCompleto } from "@/components/painel/SwitchPainelCompleto";
import { liberacaoService } from "@/lib/liberacao.service";
import { organizadoresAdminService } from "../organizadores.service";
import styles from "../organizadores.module.css";

type Props = {
  item: ItemOrganizadorAdmin;
  onSalvo: (salvo: ItemOrganizadorAdmin) => void;
};

const formatarData = (iso: string | null): string =>
  iso
    ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
    : "";

/** Um pedido/organizador: dados, as permissões e as ações da aba. */
export const CardOrganizadorAdmin = ({ item, onSalvo }: Props) => {
  const org = item.organizador;
  const [empresa, setEmpresa] = useState(org.empresa);
  const [instagram, setInstagram] = useState(org.instagram ?? "");
  // O card chega com as permissões marcadas conforme o pedido (SPEC 091 AP5, Q9).
  const pedidas = org.pedePermissoes ?? [];
  const [permissoes, setPermissoes] = useState<PermissaoOrganizador[]>(() =>
    PERMISSOES_ORGANIZADOR.filter((p) =>
      org.status === "aprovado"
        ? org.permissoes.includes(p) || pedidas.includes(p)
        : pedidas.includes(p),
    ),
  );
  const [motivo, setMotivo] = useState(org.motivo ?? "");
  const [recusando, setRecusando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvoAgora, setSalvoAgora] = useState(false);

  const alternar = (p: PermissaoOrganizador) =>
    setPermissoes((atual) =>
      atual.includes(p) ? atual.filter((x) => x !== p) : [...atual, p],
    );

  const salvar = async (status: StatusOrganizador) => {
    setOcupado(true);
    setErro(null);
    setSalvoAgora(false);
    try {
      const salvo = await organizadoresAdminService.decidir(item.uid, {
        status,
        permissoes: status === "aprovado" ? permissoes : [],
        empresa: empresa.trim(),
        instagram: instagram.trim() || null,
        motivo: status === "recusado" ? motivo.trim() || null : null,
      });
      setRecusando(false);
      setSalvoAgora(true);
      onSalvo(salvo);
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não deu para salvar.");
    } finally {
      setOcupado(false);
    }
  };

  const ig = instagram.trim().replace(/^@/, "");
  const semPermissao = permissoes.length === 0;

  return (
    <article className={styles.card}>
      <div className={styles.pessoa}>
        {item.fotoUrl ? (
          <Foto src={item.fotoUrl} tamanho="mini" alt="" className={styles.avatar} />
        ) : (
          <span className={styles.avatarVazio} aria-hidden>
            <span className="material-symbols-outlined">person</span>
          </span>
        )}
        <div className={styles.textos}>
          <Link href={`/perfil/${item.uid}`} className={styles.nome}>
            {item.nome}
          </Link>
          <span className={styles.detalhe}>
            {item.apelido ? `@${item.apelido} · ` : ""}
            {item.tipoConta === "organizador" ? "Conta de organizador" : item.moto || "Piloto"}
          </span>
          <span className={styles.detalhe}>
            {org.status === "pendente" && org.pedidoEm
              ? `Pediu em ${formatarData(org.pedidoEm)}`
              : org.decididoPor === "script"
                ? "Migrado pelo script"
                : org.decididoPor === "lideranca"
                  ? "Líder de motoclube"
                  : org.decididoEm
                    ? `Decidido em ${formatarData(org.decididoEm)}`
                    : ""}
          </span>
        </div>
      </div>

      <div className={styles.campos}>
        <label className={styles.label}>
          Empresa / marca
          <input
            className={styles.input}
            value={empresa}
            onChange={(e) => setEmpresa(e.target.value)}
            maxLength={60}
            disabled={ocupado}
          />
        </label>
        <label className={styles.label}>
          Instagram
          <span className={styles.linhaInstagram}>
            <input
              className={styles.input}
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@marca"
              autoCapitalize="none"
              spellCheck={false}
              disabled={ocupado}
            />
            {ig ? (
              <a
                href={`https://instagram.com/${encodeURIComponent(ig)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.abrirInstagram}
                aria-label="Abrir Instagram"
              >
                <span className="material-symbols-outlined" aria-hidden>
                  open_in_new
                </span>
              </a>
            ) : null}
          </span>
        </label>
      </div>

      <fieldset className={styles.permissoes} disabled={ocupado}>
        <legend className={styles.legenda}>Pode criar</legend>
        {PERMISSOES_ORGANIZADOR.map((p) => (
          <label key={p} className={styles.permissao}>
            <input type="checkbox" checked={permissoes.includes(p)} onChange={() => alternar(p)} />
            {ROTULO_PERMISSAO[p]}
            {pedidas.includes(p) && !org.permissoes.includes(p) ? " (pediu)" : ""}
          </label>
        ))}
      </fieldset>

      {org.status === "aprovado" ? (
        <SwitchPainelCompleto
          rotulo="Painel completo (assinante)"
          inicial={org.plano ?? null}
          onSalvar={async (dados) => (await liberacaoService.definirPessoa(item.uid, dados)).plano}
        />
      ) : null}

      {recusando ? (
        <label className={styles.label}>
          Motivo (opcional, vai na notificação)
          <textarea
            className={styles.textarea}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={280}
            rows={2}
            disabled={ocupado}
          />
        </label>
      ) : null}

      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      {salvoAgora && org.status === "aprovado" ? (
        <p className={styles.ok} role="status">
          Salvo.
        </p>
      ) : null}

      <div className={styles.acoes}>
        {recusando ? (
          <>
            <button
              type="button"
              className={styles.botao}
              onClick={() => setRecusando(false)}
              disabled={ocupado}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={styles.botaoPerigo}
              onClick={() => void salvar("recusado")}
              disabled={ocupado}
            >
              {org.status === "aprovado" ? "Confirmar revogação" : "Confirmar recusa"}
            </button>
          </>
        ) : (
          <>
            {org.status !== "recusado" ? (
              <button
                type="button"
                className={styles.botaoPerigo}
                onClick={() => setRecusando(true)}
                disabled={ocupado}
              >
                {org.status === "aprovado" ? "Revogar" : "Recusar"}
              </button>
            ) : null}
            <button
              type="button"
              className={styles.botaoPrimario}
              onClick={() => void salvar("aprovado")}
              disabled={ocupado || empresa.trim().length < 2 || (org.status !== "aprovado" && semPermissao)}
              title={semPermissao ? "Marque ao menos uma permissão" : undefined}
            >
              {org.status === "aprovado" ? "Salvar" : "Aprovar"}
            </button>
          </>
        )}
      </div>
    </article>
  );
};
