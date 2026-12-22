"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { CabecalhoTelemetria } from "@/components/telemetria/CabecalhoTelemetria";
import { DashboardTelemetria } from "@/components/telemetria/DashboardTelemetria";
import { FaixaFotosTelemetria } from "@/components/telemetria/FaixaFotosTelemetria";
import { SeletorVisibilidade } from "@/components/telemetria/SeletorVisibilidade";
import styles from "@/components/telemetria/telemetria.module.css";
import { HREF_GRAVADOS } from "@/app/(app)/meus-roles/constants";
import { EditorFotosTelemetria } from "./EditorFotosTelemetria";
import { FolhaMedalha } from "./FolhaMedalha";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { paramsTelemetria } from "@/lib/compartilhar/params-conteudo";
import { useTelemetriaDetalhe } from "../hooks/useTelemetriaDetalhe";

type Props = {
  id: string;
};

export const TelaTelemetriaDetalhe = ({ id }: Props) => {
  const { usuario } = useAuth();
  const { doc, carregando, erro, salvandoVisibilidade, setPublica, salvarFotos } =
    useTelemetriaDetalhe(id);
  const [editandoFotos, setEditandoFotos] = useState(false);
  const eDono = Boolean(doc && usuario && doc.usuarioId === usuario.uid);
  const apelido = usuario?.apelido?.trim() ?? "";
  const dadosShare = useMemo(() => {
    if (!doc || !eDono) return null;
    return {
      titulo: doc.titulo,
      apelido,
      encerradoEm: doc.encerradoEm,
      distanciaKm: doc.distanciaKm,
      tempoSegundos: doc.tempoSegundos,
      velocidadeMaxKmh: doc.velocidadeMaxKmh,
      velocidadeMediaKmh: doc.velocidadeMediaKmh,
      pontoInicio: doc.pontoInicio,
      pontoFim: doc.pontoFim,
      tracado: doc.tracado,
    };
  }, [apelido, doc, eDono]);
  const share = useCompartilhar(dadosShare ? paramsTelemetria(id, dadosShare) : null);
  const [medalhaAberta, setMedalhaAberta] = useState<number | null>(null);
  const medalha = medalhaAberta === null ? null : doc?.medalhas?.[medalhaAberta] ?? null;

  return (
    <div className={styles.tela}>
      <CabecalhoTelemetria
        titulo="Telemetria"
        hrefVoltar="/"
        voltarNoHistorico
        onCompartilhar={eDono ? share.abrir : undefined}
      />
      <div className={styles.conteudo}>
        {carregando ? (
          <p className={styles.statusHint}>Carregando seu passeio…</p>
        ) : null}
        {erro ? (
          <p className={styles.erro} role="alert">
            {erro}
          </p>
        ) : null}
        {!carregando && !erro && !doc ? (
          <div className={styles.vazio}>
            <span className="material-symbols-outlined">explore_off</span>
            <p className={styles.vazioTitulo}>Telemetria não encontrada</p>
            <p>Este passeio não existe ou foi removido.</p>
          </div>
        ) : null}
        {doc ? (
          <>
            <DashboardTelemetria
              titulo={doc.titulo}
              encerradoEm={doc.encerradoEm}
              distanciaKm={doc.distanciaKm}
              tempoSegundos={doc.tempoSegundos}
              velocidadeMaxKmh={doc.velocidadeMaxKmh}
              velocidadeMediaKmh={doc.velocidadeMediaKmh}
              pontoInicio={doc.pontoInicio}
              pontoFim={doc.pontoFim}
              tracado={doc.tracado}
              tracadoVelocidades={doc.tracadoVelocidades}
              tracados={doc.tracados}
              pausas={doc.pausas}
              tempoPausadoSegundos={doc.tempoPausadoSegundos}
              medalhas={doc.medalhas}
              onTocarMedalha={setMedalhaAberta}
            />
            {eDono && editandoFotos && usuario ? (
              <EditorFotosTelemetria
                uid={usuario.uid}
                fotosUrls={doc.fotosUrls ?? []}
                onSalvar={salvarFotos}
                onFechar={() => setEditandoFotos(false)}
              />
            ) : (
              <FaixaFotosTelemetria fotosUrls={doc.fotosUrls ?? []} />
            )}
            {eDono && !editandoFotos ? (
              <button
                type="button"
                className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}
                onClick={() => setEditandoFotos(true)}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  add_a_photo
                </span>
                {(doc.fotosUrls ?? []).length > 0 ? "Editar fotos" : "Adicionar fotos"}
              </button>
            ) : null}
            {medalha ? (
              <FolhaMedalha
                medalha={medalha}
                mostrarVelocidade={eDono}
                onFechar={() => setMedalhaAberta(null)}
              />
            ) : null}
            {eDono ? (
              <Link
                href={HREF_GRAVADOS}
                className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  garage
                </span>
                Ver em Meus Rolês · Gravados
              </Link>
            ) : null}
            {eDono ? (
              <SeletorVisibilidade
                publica={doc.publica}
                desabilitado={salvandoVisibilidade}
                onMudar={(publica) => void setPublica(publica)}
              />
            ) : null}
            {eDono ? (
              <button type="button" className={styles.cta} onClick={share.abrir}>
                <span className="material-symbols-outlined">ios_share</span>
                Compartilhar
              </button>
            ) : null}
            <FolhaCompartilhar controle={share} />
          </>
        ) : null}
      </div>
    </div>
  );
};
