"use client";

import Link from "next/link";
import { SecaoNotificacaoMarketplace } from "./SecaoNotificacaoMarketplace";
import { LinhaTema } from "@/components/tema/BotaoTema";
import type { Usuario } from "@/types/user";
import { CartaoPiloto } from "../[uid]/components/CartaoPiloto";
import { AbasConteudoPerfil } from "./AbasConteudoPerfil";
import { LinkBloqueados } from "@/app/(app)/moderacao/components/LinkBloqueados";
import { LinkMochilinha } from "../mochilinha/components/LinkMochilinha";
import { LinkMotoclube } from "@/app/(app)/motoclubes/components/LinkMotoclube";
import { SecaoAlertasSos } from "@/components/sos/SecaoAlertasSos";
import { BotaoCriarSenha } from "./BotaoCriarSenha";
import { BotaoExcluirConta } from "./BotaoExcluirConta";
import { BotaoInstalarApp } from "./BotaoInstalarApp";
import { AvisoRelampago } from "./AvisoRelampago";
import { BotaoSair } from "./BotaoSair";
import { CardCompletarPerfil } from "./CardCompletarPerfil";
import { FaixaMeusPontos } from "./FaixaMeusPontos";
import { GradeFotos } from "./GradeFotos";
import { LinhaAfiliados } from "./LinhaAfiliados";
import { CardOrganizadorPendente } from "@/components/organizador/CardOrganizadorPendente";
import { LinkAdminOrganizadores } from "../organizador/components/LinkAdminOrganizadores";
import { LinkOrganizador } from "../organizador/components/LinkOrganizador";
import styles from "../perfil.module.css";

type Props = {
  usuario: Usuario;
  onEditar: () => void;
};

export const VisaoPerfil = ({ usuario, onEditar }: Props) => {
  const apelido = usuario.apelido.trim() || usuario.nome.trim().split(/\s+/)[0] || "";

  return (
    <div className={styles.visao}>
      <CartaoPiloto
        perfil={{
          ...usuario,
          apelido,
          selos: usuario.selos ?? [],
          organizador: usuario.organizador?.status === "aprovado" ? usuario.organizador : null,
        }}
        proprio
      />
      <button type="button" className={styles.botaoEditar} onClick={onEditar}>
        <span className="material-symbols-outlined" aria-hidden>
          edit
        </span>
        Editar perfil
      </button>
      <AbasConteudoPerfil fotos={<GradeFotos uid={usuario.uid} propria />} />
      <div className={styles.acoes}>
        <LinhaTema />
        <CardOrganizadorPendente />
        <CardCompletarPerfil usuario={usuario} onCompletar={onEditar} />
        <FaixaMeusPontos locais={usuario.locaisComoDono ?? []} />
        {usuario.admin ? <LinhaAfiliados /> : null}
        {usuario.admin ? (
          <Link href="/moderacao/localizacao-ao-vivo">Localização ao vivo — verificados</Link>
        ) : null}
        {usuario.admin ? <Link href="/admin/motoclubes">Motoclubes — cadastro (admin)</Link> : null}
        {usuario.admin ? <LinkAdminOrganizadores /> : null}
        <SecaoAlertasSos sosSirene={usuario.sosSirene} />
        {usuario.marketplaceLiberado ? (
          <SecaoNotificacaoMarketplace ligado={usuario.marketplaceMensagens !== false} />
        ) : null}
        {usuario.admin ? <Link href="/moderacao/marketplace">Marketplace — fila de moderação</Link> : null}
        {usuario.mapaLiberado ? <AvisoRelampago /> : null}
        <BotaoInstalarApp />
        <BotaoCriarSenha />
        <LinkMochilinha tipoConta={usuario.tipoConta} />
        <LinkMotoclube />
        {usuario.admin ? null : <LinkOrganizador usuario={usuario} />}
        <LinkBloqueados />
        <BotaoSair />
        <BotaoExcluirConta />
      </div>
    </div>
  );
};
