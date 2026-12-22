"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import { pluralDiaSemana, rotuloDiaSemana } from "@/lib/rotulo-dia-semana";
import type { OcorrenciaSerie, SerieEvento } from "@/types/serie-evento";
import { GuardaAdmin } from "./GuardaAdmin";
import { ModalEncerrarSerie } from "./ModalEncerrarSerie";
import { useSerieEvento } from "../hooks/useSerieEvento";
import styles from "../series-evento.module.css";

const STATUS: Record<SerieEvento["status"], string> = {
  ativa: "Ativa",
  pausada: "Pausada",
  encerrada: "Encerrada",
};

const LinhaOcorrencia = ({ item }: { item: OcorrenciaSerie }) => (
  <li>
    <Link href={`/eventos/${item.id}`} className={styles.ocorrencia}>
      <span className={styles.ocorrenciaTextos}>
        <span className={styles.ocorrenciaData}>
          {formatarPeriodoEvento(item.dataHoraAbertura, item.dataHoraEncerramento)}
        </span>
        <span className={item.cancelada ? styles.cancelada : styles.meta}>
          {item.cancelada ? "Cancelada" : "No ar"}
          {item.ocorrenciaAjustada ? " · horário desta data" : ""}
          {" · "}
          {item.inscritos} {item.inscritos === 1 ? "inscrito" : "inscritos"}
        </span>
      </span>
      <span className="material-symbols-outlined" aria-hidden>
        chevron_right
      </span>
    </Link>
  </li>
);

const FormPular = ({
  padrao,
  ocupado,
  onPular,
}: {
  padrao: string;
  ocupado: boolean;
  onPular: (ymd: string) => void;
}) => {
  const [ymd, setYmd] = useState(padrao);

  return (
    <form
      className={styles.campo}
      onSubmit={(evento) => {
        evento.preventDefault();
        if (ymd) onPular(ymd);
      }}
    >
      <label htmlFor="pular-ymd" className={styles.meta}>
        Não vai ter encontro em
      </label>
      <input
        id="pular-ymd"
        type="date"
        className={styles.input}
        value={ymd}
        onChange={(evento) => setYmd(evento.target.value)}
        disabled={ocupado}
      />
      <button type="submit" className={styles.botao} disabled={ocupado || !ymd}>
        Pular esta data
      </button>
    </form>
  );
};

export const TelaDetalheSerie = ({ id }: { id: string }) => {
  const serie = useSerieEvento(id);
  const [confirmar, setConfirmar] = useState(false);
  const dados = serie.detalhe;
  const recemCriado = useSearchParams().get("novo") === "1";
  const proxima = dados?.ocorrencias.find((item) => !item.cancelada);
  const padrao = proxima?.ocorrenciaYmd ?? "";

  return (
    <GuardaAdmin>
      <div className={styles.tela}>
        <header className={styles.cabecalho}>
          <Link href="/series-evento" className={styles.voltar} aria-label="Voltar à lista">
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <h1 className={styles.titulo}>{dados?.serie.titulo ?? "Encontro"}</h1>
        </header>
        {serie.carregando ? <p className={styles.apoio}>Carregando...</p> : null}
        {serie.erro ? (
          <p className={styles.erro} role="alert">
            {serie.erro}
          </p>
        ) : null}
        {dados ? (
          <>
            {recemCriado ? (
              <div className={styles.sucesso} role="status">
                <span className="material-symbols-outlined" aria-hidden>
                  check_circle
                </span>
                <div>
                  <p className={styles.sucessoTitulo}>Encontro no ar!</p>
                  <p className={styles.apoio}>
                    As próximas datas já aparecem no app. Agora é só chamar o pessoal.
                  </p>
                </div>
              </div>
            ) : null}
            <div className={styles.bloco}>
              <p className={styles.rotulo}>{rotuloDiaSemana(dados.serie.diaSemana)}</p>
              <p className={styles.meta}>
                {STATUS[dados.serie.status]} · {dados.serie.horaAbertura}–
                {dados.serie.horaEncerramento}
              </p>
              {proxima && dados.serie.status !== "encerrada" ? (
                <>
                  <Link href={`/eventos/${proxima.id}?novo=1`} className={styles.cta}>
                    <span className="material-symbols-outlined" aria-hidden>
                      share
                    </span>
                    Divulgar o próximo
                  </Link>
                  <Link href={`/eventos/${proxima.id}`} className={styles.botao}>
                    Ver página do evento
                  </Link>
                </>
              ) : null}
            </div>
            <h2 className={styles.secao}>Próximas datas</h2>
            {dados.ocorrencias.length > 0 ? (
              <ul className={styles.lista}>
                {dados.ocorrencias.map((item) => (
                  <LinhaOcorrencia key={item.id} item={item} />
                ))}
              </ul>
            ) : (
              <p className={styles.vazio}>Nenhuma data marcada.</p>
            )}
            {dados.serie.status === "encerrada" ? null : (
              <>
                <h2 className={styles.secao}>Gerenciar encontro</h2>
                <div className={styles.bloco}>
                  <Link href={`/series-evento/${id}/editar`} className={styles.botao}>
                    Editar encontro
                  </Link>
                  <p className={styles.apoio}>
                    A edição vale para as próximas {pluralDiaSemana(dados.serie.diaSemana)} em
                    que ninguém se inscreveu.
                  </p>
                  <FormPular
                    key={padrao}
                    padrao={padrao}
                    ocupado={serie.ocupado}
                    onPular={(ymd) => void serie.pular(ymd)}
                  />
                  <div className={styles.acoes}>
                    <button
                      type="button"
                      className={styles.botao}
                      disabled={serie.ocupado}
                      onClick={() => void serie.pausar()}
                    >
                      {dados.serie.status === "pausada" ? "Retomar" : "Pausar"}
                    </button>
                    <button
                      type="button"
                      className={styles.botaoAlerta}
                      onClick={() => setConfirmar(true)}
                    >
                      Encerrar encontro
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : null}
        {confirmar && dados ? (
          <ModalEncerrarSerie
            titulo={dados.serie.titulo}
            enviando={serie.ocupado}
            onFechar={() => setConfirmar(false)}
            onConfirmar={() => {
              void serie.encerrar().then((ok) => {
                if (ok) setConfirmar(false);
              });
            }}
          />
        ) : null}
      </div>
    </GuardaAdmin>
  );
};
