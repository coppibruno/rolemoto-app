"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { roleAoVivoService } from "@/lib/role-ao-vivo/role-ao-vivo.service";
import { useEstadoGravacao } from "@/lib/telemetria/estado-gravacao";
import { useEmAndamento } from "./EmAndamentoProvider";
import { useCompartilhamentoAoVivo } from "./CompartilhamentoAoVivoProvider";
import { CONFIRMAR_FINALIZAR } from "./constants";
import styles from "./em-andamento.module.css";

const ANTES_DA_SAIDA_MS = 60 * 60 * 1000;

/**
 * SPEC 076 CR8 — banner global do rolê em andamento, acima do menu inferior.
 * Fora de `/roles/:id/ao-vivo/*`. O líder também o vê até 60 min antes da
 * saída, com "Iniciar rolê".
 */
export const BannerRoleEmAndamento = () => {
  const pathname = usePathname();
  const { recarregar } = useEmAndamento();
  const { role, compartilhar, parar, finalizar, finalizou, parando, iniciando: ligandoLocalizacao, liberarInicioDoRole, nativo } =
    useCompartilhamentoAoVivo();
  const [recolhido, setRecolhido] = useState(false);
  const gravacao = useEstadoGravacao();
  const [iniciando, setIniciando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Volta a abrir quando o estado muda (rolê começou, SOS aberto).
  const assinatura = role ? `${role.id}:${role.status}:${role.sosAbertos > 0}` : "";
  useEffect(() => setRecolhido(false), [assinatura]);

  if (!role || finalizou || pathname?.startsWith(`/roles/${role.id}/ao-vivo`)) return null;

  const aoVivo = role.status === "ao_vivo";
  const faltaMs = Date.parse(role.saida) - Date.now();
  const podeIniciar = role.souLider && role.status === "agendado" && faltaMs <= ANTES_DA_SAIDA_MS;
  if (!aoVivo && !podeIniciar) return null;

  const sos = role.sosAbertos > 0;
  // SPEC 088 Q17: gravação deste rolê pausada.
  const pausado =
    gravacao.ativa && gravacao.pausadoEm !== null && (gravacao.roleId ?? role.id) === role.id;
  const destino = `/roles/${role.id}/ao-vivo`;

  const iniciar = async () => {
    if (iniciando) return;
    if (!(await liberarInicioDoRole(role.localizacaoAoVivo))) return;
    if (!window.confirm(`Iniciar o rolê “${role.titulo}” agora?`)) return;
    setIniciando(true);
    setErro(null);
    try {
      await roleAoVivoService.iniciar(role.id);
      recarregar();
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : "Não foi possível iniciar o rolê.");
    } finally {
      setIniciando(false);
    }
  };

  if (recolhido) {
    return (
      <button
        type="button"
        className={`${styles.chip} ${sos ? styles.chipSos : ""}`}
        data-banner-inferior
        onClick={() => setRecolhido(false)}
        aria-label="Abrir banner do rolê em andamento"
      >
        <span className={styles.ponto} aria-hidden />
        {sos ? "SOS" : pausado ? "Pausado" : "Ao vivo"}
      </button>
    );
  }

  const finalizarParticipacao = () => {
    if (parando) return;
    if (!window.confirm(CONFIRMAR_FINALIZAR(role.titulo, role.compartilhando))) return;
    void finalizar();
  };

  const estadoLocalizacao = pausado
    ? "Gravação pausada"
    : !role.localizacaoAoVivo
    ? null
    : role.compartilhando
      ? "você está compartilhando"
      : "";

  return (
    <div className={`${styles.banner} ${sos ? styles.bannerSos : ""}`} role="status" data-banner-inferior>
      <Link href={destino} className={styles.corpo}>
        <span className={styles.linhaTopo}>
          <span className={styles.ponto} aria-hidden />
          <span className={styles.selo}>
            {aoVivo ? (pausado ? "Ao vivo · Pausado" : "Ao vivo") : "Pronto para sair"}
          </span>
          {sos ? <span className={styles.sos}>SOS aberto — ver</span> : null}
        </span>
        <span className={styles.titulo}>{role.titulo}</span>
        {aoVivo && (estadoLocalizacao || role.nCompartilhando > 0) ? (
          <span className={styles.detalhe}>
            {[role.nCompartilhando > 0 ? `${role.nCompartilhando} no mapa` : "", estadoLocalizacao]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ) : null}
        {aoVivo && role.compartilhando && !nativo ? (
          <span className={styles.detalhe}>
            Não feche esta tela: no navegador, o envio para se ela apagar
          </span>
        ) : null}
        {erro ? <span className={styles.erro}>{erro}</span> : null}
      </Link>
      <div className={styles.acoes}>
        {podeIniciar ? (
          <button type="button" className={styles.acaoPrimaria} onClick={() => void iniciar()} disabled={iniciando}>
            {iniciando ? "Iniciando…" : "Iniciar rolê"}
          </button>
        ) : null}
        {aoVivo && role.souLider && role.localizacaoAoVivo && role.compartilhando ? (
          <button type="button" className={styles.acao} onClick={() => void parar()} disabled={parando}>
            Parar
          </button>
        ) : null}
        {aoVivo && !role.souLider ? (
          <button type="button" className={styles.acao} onClick={finalizarParticipacao} disabled={parando}>
            {parando ? "Finalizando…" : "Finalizar"}
          </button>
        ) : null}
        {aoVivo && role.localizacaoAoVivo && !role.compartilhando ? (
          <button
            type="button"
            className={styles.acaoPrimaria}
            onClick={() => void compartilhar()}
            disabled={ligandoLocalizacao}
          >
            {ligandoLocalizacao ? "Iniciando…" : "Compartilhar"}
          </button>
        ) : null}
        {aoVivo && role.souLider && role.localizacaoAoVivo ? (
          <Link href={`${destino}/comboio`} className={styles.acao}>
            Ver mapa
          </Link>
        ) : null}
        <button type="button" className={styles.recolher} onClick={() => setRecolhido(true)} aria-label="Recolher banner">
          <span className="material-symbols-outlined" aria-hidden>
            keyboard_arrow_down
          </span>
        </button>
      </div>
    </div>
  );
};
