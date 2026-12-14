"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ApiError } from "@/lib/api";
import { distanciaKm, type Coord, type RelampagoMapa } from "@/lib/mapa/tipos";
import { relampagoService } from "@/lib/mapa/relampago.service";
import { SheetDenuncia } from "../../moderacao/components/SheetDenuncia";
import { formatarKm, haMinutos, restanteTexto } from "../formatar";
import { PRECISAO_MAX_RELAMPAGO_M, mensagemGps, obterGpsPreciso } from "../hooks/useCriarRelampago";
import styles from "../relampago.module.css";

type Props = {
  relampago: RelampagoMapa;
  origem: Coord | null;
  onFechar: () => void;
  /** Depois de qualquer ação: atualiza a lista na hora. */
  onMudou: () => void;
};

/** Q19: tocar no pin abre este card. Sem tela de detalhe. */
export const CardRelampago = ({ relampago: r, origem, onFechar, onMudou }: Props) => {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [denunciando, setDenunciando] = useState(false);
  // "há N min" e "acaba em" andam sozinhos, sem esperar a lista mudar.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 30 * 1000);
    return () => window.clearInterval(t);
  }, []);

  const executar = async (tarefa: () => Promise<unknown>, fechar = false) => {
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    try {
      await tarefa();
      onMudou();
      if (fechar) onFechar();
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não deu certo. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  };

  const cheguei = () =>
    executar(async () => {
      let pos: GeolocationPosition;
      try {
        pos = await obterGpsPreciso();
      } catch (e) {
        throw new ApiError(0, mensagemGps(e));
      }
      const { latitude, longitude, accuracy } = pos.coords;
      if (!Number.isFinite(accuracy) || accuracy > PRECISAO_MAX_RELAMPAGO_M * 2) {
        throw new ApiError(0, "GPS impreciso. Tente ao ar livre.");
      }
      await relampagoService.reagir(r.id, "cheguei", { lat: latitude, lng: longitude, accuracy });
    });

  const indo = () =>
    executar(() =>
      r.minhaReacao === "indo" ? relampagoService.removerReacao(r.id) : relampagoService.reagir(r.id, "indo"),
    );

  const naoEstouAqui = () => executar(() => relampagoService.sairDaMarcacao(r.id), true);
  const renovar = () => executar(() => relampagoService.renovar(r.id));
  const encerrar = () => executar(() => relampagoService.encerrar(r.id), true);

  const km = origem ? formatarKm(distanciaKm(origem, r)) : null;
  const jaChegou = r.minhaReacao === "cheguei";
  const pessoas = r.souCriador && r.reagentes ? r.reagentes : r.marcados.map((m) => ({ ...m, tipo: "cheguei" as const }));

  return (
    <aside className={styles.card} aria-label="Rolê relâmpago" data-card-mapa>
      <button type="button" className={styles.fechar} onClick={onFechar} aria-label="Fechar">
        <span className="material-symbols-outlined" aria-hidden>close</span>
      </button>
      <span className={styles.cardTipo}>
        <span className="material-symbols-outlined" aria-hidden>bolt</span>
        Rolê relâmpago
      </span>
      <h2 className={styles.cardTitulo}>{r.frase || `${r.criador.nome} está aqui`}</h2>
      {r.fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.cardFoto} src={r.fotoUrl} alt="Foto do rolê relâmpago" />
      ) : null}
      {r.descricao ? <p className={styles.desc}>{r.descricao}</p> : null}
      <p className={styles.meta}>
        <span className="material-symbols-outlined" aria-hidden>schedule</span>
        {haMinutos(r.criadoEm, agora)} · acaba em {restanteTexto(r.expiraEm, agora)}
        {km ? ` · a ${km}` : ""}
      </p>
      <p className={styles.meta}>
        <span className="material-symbols-outlined" aria-hidden>person</span>
        {r.criador.nome}
        {r.marcados.length > 0 ? ` com ${r.marcados.map((m) => m.nome).join(", ")}` : ""}
      </p>
      <p className={styles.meta}>
        <span className="material-symbols-outlined" aria-hidden>groups</span>
        {r.qtdIndo} indo · {r.qtdCheguei} no local
      </p>
      {r.souCriador && pessoas.length > 0 ? (
        <div className={styles.pessoas}>
          {pessoas.map((p) => (
            <span key={`${p.uid}-${p.tipo}`} className={styles.pessoa}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.avatar} src={p.fotoUrl || "/icons/icon-192.png"} alt="" />
              {p.nome} · {p.tipo === "cheguei" ? "chegou" : "indo"}
            </span>
          ))}
        </div>
      ) : null}

      <div className={styles.acoes}>
        {r.souCriador ? (
          <>
            <button type="button" className={styles.acao} disabled={ocupado || r.renovacoes >= 2} onClick={() => void renovar()}>
              <span className="material-symbols-outlined" aria-hidden>update</span>
              Renovar +1h
            </button>
            <button type="button" className={`${styles.acao} ${styles.acaoNeutra}`} disabled={ocupado} onClick={() => void encerrar()}>
              <span className="material-symbols-outlined" aria-hidden>stop_circle</span>
              Encerrar
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`${styles.acao} ${r.minhaReacao === "indo" ? styles.acaoAtiva : ""}`}
              disabled={ocupado || jaChegou}
              aria-pressed={r.minhaReacao === "indo"}
              onClick={() => void indo()}
            >
              <span className="material-symbols-outlined" aria-hidden>two_wheeler</span>
              Estou indo
            </button>
            <button
              type="button"
              className={`${styles.acao} ${jaChegou ? styles.acaoAtiva : ""}`}
              disabled={ocupado || jaChegou}
              aria-pressed={jaChegou}
              onClick={() => void cheguei()}
            >
              <span className="material-symbols-outlined" aria-hidden>pin_drop</span>
              {jaChegou ? "Você chegou" : "Cheguei"}
            </button>
          </>
        )}
        <a
          className={`${styles.acao} ${styles.acaoNeutra}`}
          href={`https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="material-symbols-outlined" aria-hidden>directions</span>
          Como chegar
        </a>
        {r.souMarcado ? (
          <button type="button" className={`${styles.acao} ${styles.acaoNeutra}`} disabled={ocupado} onClick={() => void naoEstouAqui()}>
            Não estou aqui
          </button>
        ) : null}
      </div>
      {erro ? <p className={styles.cardErro} role="alert">{erro}</p> : null}
      {aviso ? <p className={styles.meta} role="status">{aviso}</p> : null}
      {!r.souCriador ? (
        <button type="button" className={styles.denunciar} onClick={() => setDenunciando(true)}>
          Denunciar
        </button>
      ) : null}
      {denunciando ? createPortal(
        <SheetDenuncia
          alvoTipo="relampago"
          alvoId={r.id}
          onFechar={() => setDenunciando(false)}
          onEnviado={setAviso}
        />,
        document.body,
      ) : null}
    </aside>
  );
};
