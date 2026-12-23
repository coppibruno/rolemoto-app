"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ModalConfirmar } from "@/components/confirmar/ModalConfirmar";
import { CabecalhoTelemetria } from "@/components/telemetria/CabecalhoTelemetria";
import styles from "@/components/telemetria/telemetria.module.css";
import { useFotosVisita } from "@/app/(app)/avaliar/hooks/useFotosVisita";
import { useAuth } from "@/hooks/useAuth";
import { useEmAndamento } from "@/app/(app)/components/em-andamento/EmAndamentoProvider";
import { uploadFotoTelemetria } from "@/lib/storage";
import {
  AVISO_MANTENHA_APP_ABERTO,
  CONFIRMAR_DESCARTAR,
  CONFIRMAR_ENCERRAR,
  MODAL_SEGUNDO_PLANO,
  TEXTO_CARREGANDO_GRAVACAO,
  TEXTO_ENCERRANDO_GRAVACAO,
} from "../constants";
import { useGravarRole } from "../hooks/useGravarRole";
import { useVinculoRole } from "../hooks/useVinculoRole";
import { PainelVinculoRole } from "./PainelVinculoRole";
import { BotaoControleGravacao } from "./BotaoControleGravacao";
import { ModalEconomiaBateria } from "./ModalEconomiaBateria";
import { PainelGravacaoAtiva } from "./PainelGravacaoAtiva";
import { ResumoPreSave } from "./ResumoPreSave";
import { StatusGravacao } from "./StatusGravacao";
import { ToastBandeira } from "./ToastBandeira";
import { ToastConquista } from "./ToastConquista";

export const TelaGravarRole = () => {
  const g = useGravarRole();
  // Veio da central do rolê (`?roleId=`): voltar leva de volta para ela.
  const roleIdUrl = useSearchParams().get("roleId")?.trim() ?? "";
  const hrefVoltar = roleIdUrl
    ? `/roles/${encodeURIComponent(roleIdUrl)}/ao-vivo`
    : "/";
  const { role: roleEmAndamento } = useEmAndamento();
  // Antes do play: o rolê ao vivo do banner vira o vínculo padrão. Gravando,
  // só vale o rolê da própria sessão (uma avulsa não ganha painel de rolê).
  const antesDoPlay = g.fase === "idle" || g.fase === "web" || g.fase === "carregando";
  const roleIdAoVivo =
    antesDoPlay && roleEmAndamento?.status === "ao_vivo" ? roleEmAndamento.id : null;
  const v = useVinculoRole(g.sessaoRoleId, roleIdAoVivo);
  const fotos = useFotosVisita();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const fotosSalvas = g.resumo?.fotosUrls?.join("\n") ?? "";
  const { definirRemotas } = fotos;

  useEffect(() => {
    if (fotosSalvas) definirRemotas(fotosSalvas.split("\n"));
  }, [fotosSalvas, definirRemotas]);

  const [explicandoSegundoPlano, setExplicandoSegundoPlano] = useState(false);
  const [confirmando, setConfirmando] = useState<"encerrar" | "descartar" | null>(null);

  // SPEC 072: grava vinculado ao rolê e liga o comboio logo depois do start.
  const iniciarAgora = async () => {
    const iniciou = await g.iniciar({ roleId: v.roleIdParaGravar });
    if (iniciou) await v.aoIniciar(g.definirContextoGravacao);
  };

  // SPEC 091 AP1: sem "o tempo todo", explica antes de abrir os ajustes do Android.
  const iniciar = async () => {
    if (await g.temSegundoPlano()) {
      await iniciarAgora();
      return;
    }
    setExplicandoSegundoPlano(true);
  };

  const permitirSegundoPlano = async () => {
    setExplicandoSegundoPlano(false);
    await g.pedirSegundoPlano();
    // Liberando ou não, a gravação começa (sem a permissão, com o aviso na tela).
    await iniciarAgora();
  };

  const soComAppAberto = async () => {
    setExplicandoSegundoPlano(false);
    await iniciarAgora();
  };

  const finalizar = async () => {
    // A tela já mostra "Encerrando" enquanto avisa o comboio.
    await g.finalizar(v.aoEncerrar);
  };

  const painelVinculo = (gravando: boolean) =>
    v.vinculo ? (
      <PainelVinculoRole
        vinculo={v.vinculo}
        gravando={gravando}
        nativo={g.nativo}
        gravarVinculado={v.gravarVinculado}
        onGravarVinculado={v.setGravarVinculado}
        compartilhar={v.compartilhar}
        alterando={v.alterando}
        erro={v.erro}
        onCompartilhar={(ativo) =>
          void v.alternarCompartilhar(ativo, gravando, g.definirContextoGravacao)
        }
      />
    ) : null;

  const salvar = () => {
    const enviarFotos = uid
      ? async () => {
          const urls = await fotos.enviarTodas((file, tipo) =>
            uploadFotoTelemetria(uid, file, tipo),
          );
          fotos.descartarPendentes();
          fotos.definirRemotas(urls);
          return urls;
        }
      : undefined;
    void g.salvar(enviarFotos);
  };

  return (
    <div className={styles.tela}>
      <CabecalhoTelemetria titulo="Gravar rolê" hrefVoltar={hrefVoltar} />
      <div className={styles.conteudo}>
        {g.fase === "carregando" ? (
          <p className={styles.carregando} role="status">
            <span className={styles.spinner} aria-hidden />
            {TEXTO_CARREGANDO_GRAVACAO}
          </p>
        ) : null}

        {g.fase === "web" ? (
          <section className={`${styles.card} ${styles.cardCockpit}`}>
            <StatusGravacao
              label="Disponível só no app"
              hint="O navegador para de medir quando a tela apaga."
            />
            <p className={styles.copyWeb}>
              Para gravar seu passeio com o celular no bolso, use o app Rolemoto
              no Android ou iOS.
            </p>
            <Link href={hrefVoltar} className={`${styles.ctaSecundario} ${styles.ctaNeutro}`}>
              {roleIdUrl ? "Voltar ao rolê" : "Voltar ao feed"}
            </Link>
          </section>
        ) : null}

        {g.fase === "web" ? painelVinculo(false) : null}

        {g.fase === "idle" ? (
          <section className={`${styles.card} ${styles.cardCockpit}`}>
            <StatusGravacao
              label="GPS pronto"
              hint={"Grave com o app aberto ou com a tela apagada (permita a localização \"o tempo todo\")."}
            />
            {g.orientacaoNotificacao ? (
              <p className={styles.statusHint} role="note">
                {g.orientacaoNotificacao}
              </p>
            ) : null}
            <BotaoControleGravacao
              label="Iniciar gravação"
              icone="play_circle"
              disabled={g.ocupado}
              onClick={() => void iniciar()}
            />
          </section>
        ) : null}

        {g.fase === "idle" ? painelVinculo(false) : null}
        {g.fase === "idle" && v.aviso ? (
          <p className={styles.statusHint} role="note">
            {v.aviso}
          </p>
        ) : null}

        {g.fase === "gravando" && g.iniciadoEm ? (
          <PainelGravacaoAtiva
            iniciadoEm={g.iniciadoEm}
            pausadoEm={g.pausadoEm}
            tempoPausadoMs={g.tempoPausadoMs}
            ocupado={g.ocupado}
            onEncerrar={() => setConfirmando("encerrar")}
            onPausar={g.podePausar ? () => void g.pausar() : undefined}
            onRetomar={g.podePausar ? () => void g.retomar() : undefined}
          />
        ) : null}

        {g.fase === "gravando" && g.segundoPlano === false ? (
          <p className={styles.statusHint} role="note">
            {AVISO_MANTENHA_APP_ABERTO}
          </p>
        ) : null}

        {g.fase === "gravando" && g.ocupado ? (
          <p className={styles.carregando} role="status">
            <span className={styles.spinner} aria-hidden />
            {TEXTO_ENCERRANDO_GRAVACAO}
          </p>
        ) : null}

        {g.fase === "gravando" && g.sessaoRoleId ? painelVinculo(true) : null}

        {g.fase === "resumo" && g.resumo ? (
          <ResumoPreSave
            dados={g.resumo}
            fotos={fotos}
            titulo={g.titulo}
            ocupado={g.ocupado}
            online={g.online}
            onTitulo={g.setTitulo}
            onPublica={g.setPublica}
            onSalvar={salvar}
            onDescartar={() => setConfirmando("descartar")}
          />
        ) : null}

        {explicandoSegundoPlano ? (
          <ModalConfirmar
            titulo={MODAL_SEGUNDO_PLANO.titulo}
            corpo={`${MODAL_SEGUNDO_PLANO.corpo} ${MODAL_SEGUNDO_PLANO.passos}`}
            onFechar={() => setExplicandoSegundoPlano(false)}
            acoes={[
              {
                rotulo: MODAL_SEGUNDO_PLANO.abrirAjustes,
                principal: true,
                onClick: () => void permitirSegundoPlano(),
              },
              {
                rotulo: MODAL_SEGUNDO_PLANO.soAppAberto,
                onClick: () => void soComAppAberto(),
              },
              {
                rotulo: MODAL_SEGUNDO_PLANO.cancelar,
                onClick: () => setExplicandoSegundoPlano(false),
              },
            ]}
          />
        ) : null}

        {confirmando === "encerrar" ? (
          <ModalConfirmar
            titulo={CONFIRMAR_ENCERRAR.titulo}
            corpo={CONFIRMAR_ENCERRAR.corpo}
            onFechar={() => setConfirmando(null)}
            acoes={[
              {
                rotulo: CONFIRMAR_ENCERRAR.confirmar,
                principal: true,
                onClick: () => {
                  setConfirmando(null);
                  void finalizar();
                },
              },
              { rotulo: CONFIRMAR_ENCERRAR.voltar, onClick: () => setConfirmando(null) },
            ]}
          />
        ) : null}

        {confirmando === "descartar" ? (
          <ModalConfirmar
            titulo={CONFIRMAR_DESCARTAR.titulo}
            corpo={CONFIRMAR_DESCARTAR.corpo}
            onFechar={() => setConfirmando(null)}
            acoes={[
              {
                rotulo: CONFIRMAR_DESCARTAR.confirmar,
                perigo: true,
                onClick: () => {
                  setConfirmando(null);
                  fotos.limpar();
                  void g.descartar();
                },
              },
              { rotulo: CONFIRMAR_DESCARTAR.voltar, onClick: () => setConfirmando(null) },
            ]}
          />
        ) : null}

        <ToastConquista frases={g.frasesConquista} />
        <ToastBandeira bandeiras={g.bandeirasNovas} />

        {g.erroCodigo === "economia_bateria" ? (
          <ModalEconomiaBateria
            onDesativar={() => void g.abrirAjustesEconomia()}
            onFechar={g.fecharErro}
          />
        ) : null}

        {g.aviso ? (
          <p className={styles.aviso} role="status">
            <span className="material-symbols-outlined" aria-hidden>
              cloud_upload
            </span>
            {g.aviso}
          </p>
        ) : null}

        {g.erro && g.erroCodigo !== "economia_bateria" ? (
          <div>
            <p className={styles.erro} role="alert">
              {g.erro}
            </p>
            {g.erroCodigo === "permissao_background" ? (
              <button
                type="button"
                className={styles.ctaSecundario}
                onClick={() => void g.abrirAjustes()}
              >
                Abrir ajustes
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
