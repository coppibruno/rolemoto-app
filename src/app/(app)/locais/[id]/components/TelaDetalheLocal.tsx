"use client";

import { useEffect } from "react";
import { api } from "@/lib/api";
import { usePlayerDetalhe } from "@/app/(app)/stories/hooks/usePlayerDetalhe";
import { PlayerStories } from "@/app/(app)/components/PlayerStories";
import { BotaoApagarCatalogo } from "@/components/catalogo/BotaoApagarCatalogo";
import { useApagarCatalogo } from "@/components/catalogo/useApagarCatalogo";
import { useAuth } from "@/hooks/useAuth";
import { temPermissao } from "@/lib/organizador";
import type { TipoLocal } from "@/types/local";
import { servicosService } from "@/app/(app)/servicos/services/servicos.service";
import {
  APAGAR_ROTULO,
  DETALHE_TITULO,
  DETALHE_VAZIO_CORPO,
  DETALHE_VAZIO_TITULO,
} from "@/app/(app)/servicos/constants";
import { useDetalheLocal } from "../hooks/useDetalheLocal";
import { localDetalheService } from "../services/local-detalhe.service";
import { BlocoAvaliacaoLocal } from "./BlocoAvaliacaoLocal";
import { BlocoCheckinLocal } from "./BlocoCheckinLocal";
import { BlocoEhMeuNegocio } from "./BlocoEhMeuNegocio";
import { CardPrimeiraOferta } from "./CardPrimeiraOferta";
import { BlocoDonoBalcao } from "./BlocoDonoBalcao";
import { BlocoLiberarPainelNegocio } from "./BlocoLiberarPainelNegocio";
import { BlocoOfertasLocal } from "./BlocoOfertasLocal";
import { LinkBalcao } from "./LinkBalcao";
import { BlocoFacilidadesLocal } from "./BlocoFacilidadesLocal";
import { BlocoHorariosLocal } from "./BlocoHorariosLocal";
import { BlocoLocalizacaoLocal } from "./BlocoLocalizacaoLocal";
import { CabecalhoDetalheLocal } from "./CabecalhoDetalheLocal";
import { EstadoCarregandoLocal, EstadoVazioLocal } from "./EstadoDetalheLocal";
import { HeroLocal } from "./HeroLocal";
import styles from "../local-detalhe.module.css";

type Props = {
  id: string;
  /** SPEC 075: o detalhe de serviço reaproveita esta tela com textos próprios. */
  tipo?: TipoLocal;
};

export const TelaDetalheLocal = ({ id, tipo = "local" }: Props) => {
  const servico = tipo === "servico";
  const { local, carregando, erro } = useDetalheLocal(id, tipo);
  const player = usePlayerDetalhe(Boolean(local));
  const { usuario } = useAuth();
  const admin = usuario?.admin === true;
  // SPEC 092 AM15 (Q17): 1 visita por pessoa e dia; a API ignora o dono. Falha não atrapalha.
  const localCarregadoId = local?.id;
  useEffect(() => {
    if (!localCarregadoId) return;
    void api(`/locais/${encodeURIComponent(localCarregadoId)}/visita`, {
      method: "POST",
      keepalive: true,
    }).catch(() => undefined);
  }, [localCarregadoId]);

  const exclusao = useApagarCatalogo(
    () => (servico ? servicosService.excluir(id) : localDetalheService.excluir(id)),
    servico ? "/servicos" : "/locais",
    `Apagar “${local?.nome ?? (servico ? "este serviço" : "este local")}”? Some do catálogo, dos favoritos e das ofertas.`,
  );

  if (carregando) {
    return <EstadoCarregandoLocal {...(servico ? { texto: "Carregando serviço…" } : {})} />;
  }
  if (erro || !local) {
    return (
      <EstadoVazioLocal
        mensagem={erro}
        {...(servico
          ? {
              titulo: DETALHE_VAZIO_TITULO,
              corpo: DETALHE_VAZIO_CORPO,
              hrefVoltar: "/servicos",
              rotuloVoltar: "Voltar a Serviços",
            }
          : {})}
      />
    );
  }

  return (
    <div className={styles.tela}>
      <CabecalhoDetalheLocal
        {...(servico ? { titulo: DETALHE_TITULO } : {})}
        servico={servico}
        convite={{
          fotoUrl: local.fotoFachadaUrl,
          id: local.id,
          nome: local.nome,
          endereco: local.endereco,
          categoria: local.categoria,
          aberto24h: local.aberto24h,
          horarios: local.horarios,
        }}
      />
      <main className={styles.conteudo}>
        <HeroLocal local={local} onAbrirStories={() => player.abrir(null)} />
        {local.ofertaVigente ? (
          <p className={styles.linhaDesconto}>
            <span className="material-symbols-outlined" aria-hidden>
              local_offer
            </span>
            Tem desconto para piloto · {local.ofertaVigente.titulo}
          </p>
        ) : null}
        <CardPrimeiraOferta localId={local.id} souDono={local.souDono} />
        <BlocoOfertasLocal localId={local.id} />
        {local.souDono || admin ? <LinkBalcao localId={local.id} tipo={tipo} /> : null}
        <BlocoEhMeuNegocio local={local} tipo={tipo} />
        <BlocoCheckinLocal local={local} />
        <BlocoHorariosLocal local={local} />
        {servico && local.facilidades.length === 0 ? null : (
          <BlocoFacilidadesLocal facilidades={local.facilidades} />
        )}
        <BlocoLocalizacaoLocal local={local} />
        <BlocoAvaliacaoLocal local={local} />
        {admin ? <BlocoDonoBalcao localId={local.id} donoInicial={local.dono ?? null} /> : null}
        {admin ? <BlocoLiberarPainelNegocio localId={local.id} /> : null}
        <BotaoApagarCatalogo
          permitido={
            admin ||
            (local.criadorId === usuario?.uid &&
              temPermissao(usuario, servico ? "criarServico" : "criarLocal"))
          }
          rotulo={servico ? APAGAR_ROTULO : "Apagar local"}
          ocupado={exclusao.ocupado}
          erro={exclusao.erro}
          onApagar={() => void exclusao.apagar()}
        />
      </main>
      <PlayerStories
        aberto={player.aberto}
        alvo={{ tipo: "local", id: local.id }}
        destaqueId={player.destaqueId}
        inicial={player.inicial}
        onFechar={player.fechar}
      />
    </div>
  );
};
