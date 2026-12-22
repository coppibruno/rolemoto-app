"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { LinhaTema } from "@/components/tema/BotaoTema";
import { SecaoAlertasSos } from "@/components/sos/SecaoAlertasSos";
import { LinkBloqueados } from "@/app/(app)/moderacao/components/LinkBloqueados";
import { LinkMotoclube } from "@/app/(app)/motoclubes/components/LinkMotoclube";
import { AvisoRelampago } from "../../components/AvisoRelampago";
import { BotaoCriarSenha } from "../../components/BotaoCriarSenha";
import { BotaoExcluirConta } from "../../components/BotaoExcluirConta";
import { BotaoInstalarApp } from "../../components/BotaoInstalarApp";
import { BotaoSair } from "../../components/BotaoSair";
import { SecaoNotificacaoMarketplace } from "../../components/SecaoNotificacaoMarketplace";
import { SecaoNotificacaoFotos } from "../../components/SecaoNotificacaoFotos";
import { SecaoAparecerRankings } from "../../components/SecaoAparecerRankings";
import { LinkMochilinha } from "../../mochilinha/components/LinkMochilinha";
import styles from "../../perfil.module.css";

/** SPEC 092 AM11 — engrenagem do Perfil: ajustes, tema (só aqui), sair e excluir conta. */
export const TelaConfiguracoes = () => {
  const { usuario } = useAuth();
  if (!usuario) return null;

  return (
    <div className={styles.configuracoes}>
      <header className={styles.configuracoesCabecalho}>
        <Link href="/perfil" className={styles.configuracoesVoltar} aria-label="Voltar ao perfil">
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </Link>
        <h1 className={styles.configuracoesTitulo}>Configurações</h1>
      </header>
      <div className={styles.acoes}>
        <SecaoAlertasSos sosSirene={usuario.sosSirene} />
        <AvisoRelampago />
        <SecaoNotificacaoFotos ligado={usuario.fotosEventos !== false} />
        <SecaoAparecerRankings ligado={usuario.aparecerNosRankings !== false} />
        {usuario.marketplaceLiberado ? (
          <SecaoNotificacaoMarketplace ligado={usuario.marketplaceMensagens !== false} />
        ) : null}
        <LinkMochilinha tipoConta={usuario.tipoConta} />
        <LinkMotoclube />
        <LinkBloqueados />
        <BotaoInstalarApp />
        <BotaoCriarSenha />
        <LinhaTema />
        <BotaoSair />
        <BotaoExcluirConta />
      </div>
    </div>
  );
};
