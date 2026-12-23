import type { EventoPublico } from "@/types/evento-publico";
import { BannerAbrirAppIos } from "@/components/nativo/BannerAbrirAppIos";
import { BannerInstalarApp } from "@/components/pwa/BannerInstalarApp";
import { eventoEncerrado } from "@/lib/evento-encerrado";
import {
  classeFundoCapa,
  classeImagemInteira,
  estiloFundoCapa,
} from "@/components/capa/capa-inteira";
import { BotaoFotoAmpliavel } from "@/components/fotos/BotaoFotoAmpliavel";
import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import { FaixaDataCancelada } from "@/components/evento/FaixaDataCancelada";
import { subtituloLocal, tituloLocal } from "@/lib/localizacao";
import { ROTULO_PARTICIPACAO, horaOcultaEvento } from "@/lib/sigilo-saida";
import { QuemVaiRole } from "@/app/(publico)/r/[id]/components/QuemVaiRole";
import { bilheteDaData, horaDaSaida } from "@/app/(publico)/r/[id]/formatar-convite";
import {
  COPY_ABERTO_CURTO,
  COPY_ENCERRADO,
  COPY_GRADE_PLURAL,
  COPY_GRADE_SINGULAR,
  COPY_INFORMACOES_MAX,
  COPY_PRIMEIRO_PILOTO,
  LABELS_ENTRADA_CURTA,
  LABELS_TIPO_EVENTO,
  duracaoEvento,
} from "../constants";
import { CabecalhoConviteEvento } from "./CabecalhoConviteEvento";
import { ContadorLinkEvento } from "./ContadorLinkEvento";
import { RodapeConversaoEvento } from "./RodapeConversaoEvento";
import styles from "../../../r/[id]/convite-rota.module.css";

type Props = {
  evento: EventoPublico;
};

const eventoEncerrou = (evento: EventoPublico): boolean => eventoEncerrado(evento);

const recorte = (texto: string): string =>
  texto.length <= COPY_INFORMACOES_MAX
    ? texto
    : `${texto.slice(0, COPY_INFORMACOES_MAX).trimEnd()}…`;

/** Convite público do evento: mesma linguagem do convite de rolê. */
export const TelaConviteEvento = ({ evento }: Props) => {
  const oculto = evento.horarioOculto === true;
  const encerrado = !oculto && eventoEncerrou(evento);
  const dia = bilheteDaData(evento.dataHoraAbertura);
  const fimIso = evento.dataHoraEncerramento;
  const fim = fimIso ? bilheteDaData(fimIso) : null;
  const outroDia = Boolean(fim && fim.dia + fim.mes !== dia.dia + dia.mes);
  const texto = recorte(evento.informacoes.trim());
  const local = { nome: evento.localNome, endereco: evento.localEndereco };
  const sub = subtituloLocal(local);
  const duracao = duracaoEvento(evento.dataHoraAbertura, fimIso);

  return (
    <div className={styles.tela}>
      <ContadorLinkEvento eventoId={evento.id} />
      <CabecalhoConviteEvento evento={evento} />
      <BannerInstalarApp variante="fluxo" />
      <BannerAbrirAppIos />
      {evento.fotoCapaUrl ? (
        <section
          className={`${styles.capa} ${encerrado ? styles.capaEncerrada : ""} ${classeFundoCapa}`}
          style={estiloFundoCapa(evento.fotoCapaUrl)}
        >
          <BotaoFotoAmpliavel
            src={evento.fotoCapaUrl}
            rotulo={evento.titulo}
            className={styles.capaBotao}
            imgClassName={`${styles.capaFoto} ${classeImagemInteira}`}
            prioridade
          />
        </section>
      ) : null}
      <div className={styles.corpo}>
        {evento.cancelada ? <FaixaDataCancelada /> : null}
        <section className={styles.abertura}>
          <p className={styles.kicker}>
            {LABELS_TIPO_EVENTO[evento.tipo] ?? "Evento"}
            <span className={styles.kickerSep} aria-hidden>
              /
            </span>
            <span className={styles.kickerLider}>
              convite de @{evento.criador.apelido || "piloto"}
            </span>
          </p>
          <h1 className={styles.titulo}>{evento.titulo}</h1>
          {texto ? <p className={styles.descricao}>{texto}</p> : null}

          <div className={styles.bilhete}>
            <div className={styles.bilheteData} aria-label={`${dia.semanaLonga}, ${dia.dia} de ${dia.mes}`}>
              <span className={styles.bilheteSemana}>{dia.relativo ?? dia.semana}</span>
              <span className={styles.bilheteDia}>{dia.dia}</span>
              <span className={styles.bilheteMes}>{dia.mes}</span>
            </div>
            <div className={styles.bilheteSaida}>
              <span className={styles.rotulo}>Abertura</span>
              {oculto ? (
                <span className={styles.passoSub}>🔒 {horaOcultaEvento(evento.participacao)}</span>
              ) : (
                <span className={styles.bilheteHora}>{horaDaSaida(evento.dataHoraAbertura)}</span>
              )}
              {fimIso ? (
                <span className={styles.passoSub}>
                  até {outroDia && fim ? `${fim.semana.toLowerCase()} ${fim.dia} ${fim.mes.toLowerCase()} · ` : ""}
                  {horaDaSaida(fimIso)}
                </span>
              ) : null}
              <span className={encerrado ? styles.estadoEncerrado : styles.estado}>
                {encerrado ? COPY_ENCERRADO : COPY_ABERTO_CURTO}
              </span>
            </div>
          </div>

          <dl className={`${styles.numeros} ${styles.numerosDois}`}>
            <div>
              <dt>Entrada</dt>
              <dd>
                <strong>{LABELS_ENTRADA_CURTA[evento.acesso]}</strong>
              </dd>
            </div>
            {evento.participacao && evento.participacao !== "aberto" ? (
              <div>
                <dt>Participação</dt>
                <dd>
                  <strong>
                    {ROTULO_PARTICIPACAO[evento.participacao]}
                    {evento.motoclubeSigla && evento.participacao !== "fechado"
                      ? ` · ${evento.motoclubeSigla}`
                      : ""}
                  </strong>
                </dd>
              </div>
            ) : duracao ? (
              <div>
                <dt>Duração</dt>
                <dd>
                  <strong>{duracao}</strong>
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section className={styles.secao}>
          <h2 className={styles.secaoTitulo}>Onde</h2>
          <div className={styles.lider}>
            <div className={styles.passoTexto}>
              <span className={styles.passoNome}>{tituloLocal(local)}</span>
              {sub ? <span className={styles.passoSub}>{sub}</span> : null}
            </div>
            {oculto ? null : (
              <BotaoAbrirMaps
                ponto={local}
                variante="icone"
                className={styles.passoMaps}
              />
            )}
          </div>
        </section>

        <QuemVaiRole
          criador={evento.criador}
          confirmados={evento.participantes.confirmados}
          destaques={evento.participantes.destaques}
          contaSingular={COPY_GRADE_SINGULAR}
          contaPlural={COPY_GRADE_PLURAL}
          vazio={COPY_PRIMEIRO_PILOTO}
          papelCriador="Organiza"
          alvo={{ tipo: "evento", id: evento.id }}
        />
      </div>
      <RodapeConversaoEvento evento={evento} />
    </div>
  );
};
