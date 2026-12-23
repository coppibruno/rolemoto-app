"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { urlClube } from "@/lib/motoclube";
import { SeloMotoclube } from "@/components/motoclube/SeloMotoclube";
import type { ConviteMotoclubeItem } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Avatar, Cabecalho, FolhaConfirmar, useToast } from "./Comuns";
import styles from "../motoclubes.module.css";

/** SPEC 078 (§7.4) — `/perfil/motoclube`: meus convites ou o meu clube atual. */
export const TelaMeuMotoclube = () => {
  const router = useRouter();
  const { usuario, recarregarPerfil } = useAuth();
  const [convites, setConvites] = useState<ConviteMotoclubeItem[]>([]);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const toast = useToast();
  const clube = usuario?.motoclube ?? null;

  const carregar = useCallback(async () => {
    try {
      const r = await motoclubeService.meusConvites();
      setConvites(r.itens);
      setEstado("ok");
    } catch {
      setEstado("erro");
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const responder = async (c: ConviteMotoclubeItem, acao: "aceitar" | "recusar") => {
    setOcupado(c.id);
    try {
      const r = await motoclubeService.responderConvite(c.id, acao);
      if (acao === "aceitar") {
        await recarregarPerfil();
        router.push(urlClube(r.slug ?? c.motoclube.slug));
        return;
      }
      setConvites((a) => a.filter((x) => x.id !== c.id));
      toast.mostrar("Convite recusado");
    } catch (e) {
      toast.mostrar(e instanceof ApiError ? e.message : "Não foi possível responder.");
      await carregar();
    } finally {
      setOcupado(null);
    }
  };

  const sair = async () => {
    if (!clube || !usuario) return;
    setOcupado("sair");
    setErroAcao(null);
    try {
      await motoclubeService.remover(clube.slug, usuario.uid);
      await recarregarPerfil();
      setConfirmarSaida(false);
      toast.mostrar("Você saiu do clube");
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível sair.");
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className={styles.tela}>
      <Cabecalho titulo="Motoclube" fallback="/perfil" />

      {clube ? (
        <section className={styles.secao} aria-label="Meu clube">
          <h2 className={styles.tituloSecao}>Seu clube</h2>
          <SeloMotoclube motoclube={clube} />
          <div className={styles.acoes}>
            <Link href={urlClube(clube.slug)} className={styles.botaoSecundario}>
              Abrir página do clube
            </Link>
            <button type="button" className={styles.botaoPerigo} onClick={() => setConfirmarSaida(true)}>
              Sair do clube
            </button>
          </div>
        </section>
      ) : null}

      <section className={styles.secao} aria-label="Convites">
        <h2 className={styles.tituloSecao}>Convites recebidos</h2>
        {convites.length > 1 && !clube ? (
          <p className={`${styles.aviso} ${styles.avisoAlerta}`}>
            Você pode ser membro de um clube só. Aceitar um convite cancela os outros.
          </p>
        ) : null}
        {clube && convites.length > 0 ? (
          <p className={styles.aviso}>Para aceitar outro convite, saia do clube atual antes.</p>
        ) : null}
        {estado === "carregando" ? (
          <div className={styles.esqueleto} style={{ height: 140 }} />
        ) : estado === "erro" ? (
          <p className={styles.vazio}>Não foi possível carregar os convites.</p>
        ) : convites.length === 0 ? (
          <p className={styles.vazio}>
            Nenhum convite agora. A entrada em motoclube é só por convite do líder.
          </p>
        ) : (
          <ul className={styles.listaRoles}>
            {convites.map((c) => (
              <li key={c.id} className={styles.cardConvite}>
                <Link href={urlClube(c.motoclube.slug)} className={styles.cardLiderLink}>
                  <Foto src={c.motoclube.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoCard} />
                  <span className={styles.pessoaTextos}>
                    <span className={styles.clubeNome}>{c.motoclube.nome}</span>
                    <span className={styles.pessoaMeta}>
                      {c.motoclube.sigla} · {c.motoclube.cidade}/{c.motoclube.uf} ·{" "}
                      {c.motoclube.totalMembros} {c.motoclube.totalMembros === 1 ? "membro" : "membros"}
                    </span>
                  </span>
                </Link>
                {c.convidadoPor ? (
                  <span className={styles.cardLiderLink}>
                    <Avatar fotoUrl={c.convidadoPor.fotoUrl} />
                    <span className={styles.pessoaMeta}>
                      Convite de <strong>@{c.convidadoPor.apelido}</strong>, líder do clube
                    </span>
                  </span>
                ) : null}
                <div className={styles.acoes}>
                  <button
                    type="button"
                    className={styles.botaoSecundario}
                    disabled={ocupado === c.id}
                    onClick={() => void responder(c, "recusar")}
                  >
                    Recusar
                  </button>
                  <button
                    type="button"
                    className={styles.botaoPrimario}
                    disabled={ocupado === c.id || Boolean(clube)}
                    onClick={() => void responder(c, "aceitar")}
                  >
                    Aceitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/motoclubes" className={styles.linkSecao}>
        Ver motoclubes perto de você
      </Link>

      {confirmarSaida && clube ? (
        <FolhaConfirmar
          titulo="Sair do clube?"
          texto={
            clube.papel === "lider"
              ? "Se houver outros membros, transfira a liderança antes. Se você for o último, o clube é arquivado."
              : `Você deixa de ser membro do ${clube.nome}. Para voltar, só com novo convite.`
          }
          confirmar="Sair do clube"
          perigo
          ocupado={ocupado === "sair"}
          onConfirmar={() => void sair()}
          onFechar={() => setConfirmarSaida(false)}
        >
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {toast.elemento}
    </div>
  );
};
