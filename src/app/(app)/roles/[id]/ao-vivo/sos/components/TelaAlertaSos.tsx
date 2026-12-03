"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useEmAndamento } from "@/app/(app)/components/em-andamento/EmAndamentoProvider";
import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { MapaLeitura } from "@/components/maps/MapaLeitura";
import {
  COPY_SOS,
  INTERVALO_SOS_MS,
  ROTULO_TIPO_SOS,
  tempoDesde,
} from "@/components/sos/constants";
import sos from "@/components/sos/sos.module.css";
import { sosService } from "@/app/(app)/services/sos.service";
import type { SosItem } from "@/types/sos";
import { CabecalhoSos } from "./CabecalhoSos";
import styles from "../../ao-vivo.module.css";

type Props = { roleId: string; sosId: string };

/**
 * SPEC 073 (SOS7) — alerta recebido (abre pelo push): mapa com o ponto, tipo, mensagem,
 * tempo desde o envio, "Estou indo", "Abrir no Maps", 192, 190 e quem já está indo.
 */
export const TelaAlertaSos = ({ roleId, sosId }: Props) => {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const [item, setItem] = useState<SosItem | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [ticket, setTicket] = useState(0);
  const [agora, setAgora] = useState(() => Date.now());

  const recarregar = useCallback(() => setTicket((n) => n + 1), []);
  const { recarregar: recarregarBanner } = useEmAndamento();

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    sosService
      .buscar(sosId)
      .then((obtido) => {
        if (!cancelado) {
          setItem(obtido);
          setErro(null);
        }
      })
      .catch((falha) => {
        console.error(falha);
        if (cancelado) return;
        setErro(falha instanceof ApiError ? falha.message : COPY_SOS.erroCarregar);
      });
    return () => {
      cancelado = true;
    };
  }, [sosId, uid, ticket]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setAgora(Date.now());
      recarregar();
    }, INTERVALO_SOS_MS);
    return () => window.clearInterval(id);
  }, [recarregar]);

  const agir = async (acao: "indo" | "resolver") => {
    if (ocupado) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      const resposta = acao === "indo" ? await sosService.indo(sosId) : await sosService.resolver(sosId);
      setItem(resposta.sos);
      // O banner global do rolê em andamento também precisa saber.
      recarregarBanner();
    } catch (falha) {
      console.error(falha);
      setErroAcao(falha instanceof ApiError ? falha.message : COPY_SOS.erroCarregar);
      recarregar();
    } finally {
      setOcupado(false);
    }
  };

  const temPonto = item?.lat !== null && item?.lat !== undefined && item.lng !== null;
  const aberto = item?.status === "aberto";

  return (
    <div className={styles.tela}>
      <CabecalhoSos titulo={COPY_SOS.tituloAlerta} roleId={roleId} />
      <div className={styles.corpo}>
        {!item && !erro ? (
          <div className={styles.skeleton} aria-busy="true" aria-live="polite" />
        ) : null}
        {erro && !item ? (
          <div className={styles.estado} role="alert">
            <span className="material-symbols-outlined" aria-hidden>
              error
            </span>
            <p className={styles.estadoTitulo}>{erro}</p>
            <button type="button" className={styles.botaoEstado} onClick={recarregar}>
              Tentar de novo
            </button>
          </div>
        ) : null}

        {item ? (
          <>
            <section
              className={`${sos.alerta} ${aberto ? "" : sos.alertaResolvido}`}
              aria-live="polite"
            >
              <span className={sos.alertaSelo}>{aberto ? "SOS aberto" : COPY_SOS.resolvido}</span>
              <h2 className={sos.alertaTitulo}>
                {item.souAutor ? "Seu SOS" : item.autor.nome}: {ROTULO_TIPO_SOS[item.tipo]}
              </h2>
              {item.mensagem ? <p className={sos.alertaMensagem}>{item.mensagem}</p> : null}
              <p className={sos.alertaMeta}>
                Enviado {tempoDesde(item.ultimoEnvioEm, agora)}
                {temPonto && item.precisaoM !== null ? ` · precisão ~${item.precisaoM} m` : ""}
                {temPonto && item.localizacaoEm
                  ? ` · posição ${tempoDesde(item.localizacaoEm, agora)}`
                  : ""}
              </p>
            </section>

            {temPonto ? (
              <MapaLeitura
                className={sos.mapa}
                aria-label="Onde está quem pediu ajuda"
                zoom={15}
                marcadores={[
                  {
                    lat: item.lat as number,
                    lng: item.lng as number,
                    cor: "var(--error)",
                    icone: "sos",
                    nomeAcessivel: `SOS de ${item.autor.nome}`,
                  },
                ]}
              />
            ) : (
              <div className={sos.semMapa} role="status">
                <span className="material-symbols-outlined" aria-hidden>
                  location_off
                </span>
                {COPY_SOS.semPosicao}
              </div>
            )}

            <div className={sos.acoes}>
              {aberto && !item.souAutor ? (
                <button
                  type="button"
                  className={sos.botaoPrimario}
                  disabled={ocupado || item.euEstouIndo}
                  onClick={() => void agir("indo")}
                >
                  <span className="material-symbols-outlined" aria-hidden>
                    {item.euEstouIndo ? "check_circle" : "directions_run"}
                  </span>
                  {item.euEstouIndo ? COPY_SOS.vouAjudar : COPY_SOS.estouIndo}
                </button>
              ) : null}
              {temPonto ? (
                <BotaoAbrirMaps
                  ponto={{
                    lat: item.lat,
                    lng: item.lng,
                    endereco: "",
                    nome: `SOS de ${item.autor.nome}`,
                  }}
                />
              ) : null}
              <div className={sos.discagens}>
                <a className={sos.discar} href="tel:192">
                  <span className="material-symbols-outlined" aria-hidden>
                    call
                  </span>
                  {COPY_SOS.ligar192}
                  <span className={sos.discarDica}>{COPY_SOS.dica192}</span>
                </a>
                <a className={sos.discar} href="tel:190">
                  <span className="material-symbols-outlined" aria-hidden>
                    call
                  </span>
                  {COPY_SOS.ligar190}
                  <span className={sos.discarDica}>{COPY_SOS.dica190}</span>
                </a>
              </div>
              {aberto && item.possoResolver ? (
                <button
                  type="button"
                  className={sos.botaoSecundario}
                  disabled={ocupado}
                  onClick={() => void agir("resolver")}
                >
                  <span className="material-symbols-outlined" aria-hidden>
                    task_alt
                  </span>
                  {COPY_SOS.resolver}
                </button>
              ) : null}
              {erroAcao ? (
                <p className={sos.erro} role="alert">
                  {erroAcao}
                </p>
              ) : null}
            </div>

            <section aria-label={COPY_SOS.quemEstaIndo}>
              <h3 className={sos.secaoTitulo}>
                {COPY_SOS.quemEstaIndo} ({item.indo.length})
              </h3>
              {item.indo.length === 0 ? (
                <p className={sos.vazio}>{COPY_SOS.ninguemIndo}</p>
              ) : (
                <ul className={sos.pessoas}>
                  {item.indo.map((pessoa) => (
                    <li key={pessoa.uid} className={sos.pessoa}>
                      <span className="material-symbols-outlined" aria-hidden>
                        two_wheeler
                      </span>
                      {pessoa.uid === uid ? "Você" : pessoa.nome}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
};
