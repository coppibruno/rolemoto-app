"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { OPCOES_TIPO } from "@/app/(app)/criar-evento/constants";
import type { DadosImagemEvento } from "@/lib/evento/imagem-share-evento";
import { usePlayerDetalhe } from "@/app/(app)/stories/hooks/usePlayerDetalhe";
import { PlayerStories } from "@/app/(app)/components/PlayerStories";
import { useApagarCatalogo } from "@/components/catalogo/useApagarCatalogo";
import { useDetalheEvento } from "../hooks/useDetalheEvento";
import { eventoDetalheService } from "../services/evento-detalhe.service";
import { BarraVoceOrganiza } from "./BarraVoceOrganiza";
import { registrarMetricaEvento } from "@/lib/metrica-evento";
import { BlocoAlbumEvento } from "./BlocoAlbumEvento";
import { BlocoCancelarEvento } from "./BlocoCancelarEvento";
import { BlocoAtracoesEvento } from "./BlocoAtracoesEvento";
import { BlocoAdminSerie } from "./BlocoAdminSerie";
import { BlocoCupomEvento } from "./BlocoCupomEvento";
import { BlocoImpulsionarEvento } from "./BlocoImpulsionarEvento";
import { BlocoAvaliacaoEvento } from "./BlocoAvaliacaoEvento";
import { BlocoSemDonoEvento } from "./BlocoSemDonoEvento";
import { BlocoDataEvento } from "./BlocoDataEvento";
import { BlocoInformacoesEvento } from "./BlocoInformacoesEvento";
import { BlocoLocalizacaoEvento } from "./BlocoLocalizacaoEvento";
import { BlocoPresencasEvento } from "./BlocoPresencasEvento";
import { BlocoPedidosEvento } from "./BlocoPedidosEvento";
import { CabecalhoDetalheEvento } from "./CabecalhoDetalheEvento";
import { EstadoCarregandoEvento, EstadoVazioEvento } from "./EstadoDetalheEvento";
import { HeroEvento } from "./HeroEvento";
import styles from "../evento-detalhe.module.css";

type Props = {
  id: string;
};

export const TelaDetalheEvento = ({ id }: Props) => {
  const searchParams = useSearchParams();
  const destacarAlbum = searchParams.get("album") === "1";
  const recemCriado = searchParams.get("novo") === "1";
  const { evento, carregando, erro, recarregar } = useDetalheEvento(id);
  const player = usePlayerDetalhe(Boolean(evento));
  const exclusao = useApagarCatalogo(
    () => eventoDetalheService.excluir(id),
    "/",
    `Apagar “${evento?.titulo ?? "este evento"}”? Some do feed, com inscrições e convites.`,
  );

  // SPEC 091 AP13: visualização no app (a API ignora quem gerencia o evento).
  const eventoCarregadoId = evento?.id;
  useEffect(() => {
    if (eventoCarregadoId) registrarMetricaEvento(eventoCarregadoId, "visualizacao", true);
  }, [eventoCarregadoId]);

  const dadosShare = useMemo<DadosImagemEvento | null>(
    () =>
      evento
        ? {
            id: evento.id,
            titulo: evento.titulo,
            tipoLabel: OPCOES_TIPO.find((t) => t.valor === (evento.tipo as string === "moto_point_semanal" ? "moto_point" : evento.tipo))?.label ?? "",
            fotoCapaUrl: evento.fotoCapaUrl,
            dataHoraAbertura: evento.dataHoraAbertura,
            dataHoraEncerramento: evento.dataHoraEncerramento,
            localNome: evento.local.nome,
            localEndereco: evento.local.endereco,
            acesso: evento.acesso,
            cancelada: evento.cancelada,
            oculto: evento.horarioOculto === true,
          }
        : null,
    [evento],
  );

  if (carregando) return <EstadoCarregandoEvento />;
  if (erro || !evento) return <EstadoVazioEvento mensagem={erro} />;

  const alvoAlbum = evento.localId
    ? { tipo: "local" as const, id: evento.localId }
    : { tipo: "evento" as const, id: evento.id };

  return (
    <div className={styles.tela}>
      {dadosShare ? (
        <CabecalhoDetalheEvento
          dados={dadosShare}
          abrirAoMontar={recemCriado && evento.possoGerenciar === true}
        />
      ) : null}
      <main className={styles.conteudo}>
        <HeroEvento
          evento={evento}
          onAbrirStories={() => player.abrir(null)}
          onStoryCriada={(story) => player.abrir(story.id, story)}
        />
        {recemCriado && evento.possoGerenciar ? (
          <div className={styles.linkAvaliacao} role="status">
            <span className="material-symbols-outlined" aria-hidden>
              celebration
            </span>
            Evento no ar! Compartilhe no story pelo botão de compartilhar acima ou
            <Link href={`/eventos/${encodeURIComponent(evento.id)}/convidar`}>convide amigos</Link>.
          </div>
        ) : null}
        <BarraVoceOrganiza evento={evento} />
        <BlocoSemDonoEvento evento={evento} />
        <BlocoDataEvento evento={evento} />
        <BlocoPresencasEvento evento={evento} onMudou={recarregar} />
        <BlocoCupomEvento evento={evento} />
        {evento.possoAprovar ? <BlocoPedidosEvento eventoId={evento.id} onMudou={recarregar} /> : null}
        <BlocoAtracoesEvento atracoes={evento.atracoes} />
        <BlocoInformacoesEvento texto={evento.informacoes} />
        <BlocoLocalizacaoEvento local={evento.local} oculto={evento.horarioOculto} />
        <BlocoAlbumEvento
          evento={evento}
          destacar={destacarAlbum}
          onMudou={recarregar}
        />
        <BlocoAvaliacaoEvento evento={evento} />
        <BlocoAdminSerie evento={evento} onSalvo={recarregar} />
        <BlocoImpulsionarEvento evento={evento} onSalvo={recarregar} />
        {evento.possoGerenciar && !evento.serieId ? (
          <Link
            href={`/eventos/${encodeURIComponent(evento.id)}/editar`}
            className={styles.linkAvaliacao}
          >
            <span className="material-symbols-outlined" aria-hidden>
              edit
            </span>
            Editar evento
          </Link>
        ) : null}
        <BlocoCancelarEvento
          evento={evento}
          apagando={exclusao.ocupado}
          erroApagar={exclusao.erro}
          onApagar={() => void exclusao.apagar()}
          onCancelado={recarregar}
        />
      </main>
      <PlayerStories
        aberto={player.aberto}
        alvo={alvoAlbum}
        destaqueId={player.destaqueId}
        inicial={player.inicial}
        onFechar={player.fechar}
      />
    </div>
  );
};
