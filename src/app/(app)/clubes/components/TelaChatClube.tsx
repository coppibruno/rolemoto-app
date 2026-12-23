"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type UIEvent } from "react";
import { Foto } from "@/components/fotos/Foto";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import { CabecalhoMensagens } from "@/app/(app)/mensagens/components/CabecalhoMensagens";
import { Avatar, FolhaConfirmar, MenuPontos, useToast } from "@/app/(app)/motoclubes/components/Comuns";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { urlClube } from "@/lib/motoclube";
import type { MensagemClube } from "@/types/motoclube";
import { useChatClube } from "../hooks/useChatClube";
import { guardarPosicaoChat, lerPosicaoChat } from "../posicao-chat";
import { BalaoClube } from "./BalaoClube";
import { CaixaEnvioClube } from "./CaixaEnvioClube";
import { clubeChatService } from "../services/clube-chat.service";
import mensagens from "@/app/(app)/mensagens/mensagens.module.css";
import styles from "../chat-clube.module.css";

const FOLGA_TOPO_PX = 120;
const MAX_PAGINAS_RETORNO = 20;

/** SPEC 086 §7.6 — chat fixo do clube (Motoclube ou Grupo), com AVISO. */
export const TelaChatClube = ({ clubeId }: { clubeId: string }) => {
  const { firebaseUser } = useAuth();
  const chat = useChatClube(clubeId);
  const params = useSearchParams();
  const [retorno] = useState(() => lerPosicaoChat(clubeId));
  const alvo = retorno?.mensagemId ?? params.get("mensagem");
  const toast = useToast();
  useCamadaCheia(true);
  const rolagemRef = useRef<HTMLDivElement>(null);
  const alturaAntesRef = useRef<number | null>(null);
  const jaRolouParaAlvo = useRef(false);
  const meuUid = firebaseUser?.uid ?? "";
  const total = chat.mensagens.length;
  const primeiraId = chat.mensagens[0]?.id;
  const ultimaId = chat.mensagens[total - 1]?.id;
  const [destaque, setDestaque] = useState<string | null>(null);
  const [apagando, setApagando] = useState<MensagemClube | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [listaCientes, setListaCientes] = useState<MensagemClube | null>(null);
  const [cientes, setCientes] = useState<{
    cientes: { uid: string; nome: string; apelido: string; fotoUrl: string }[];
    pendentes: { uid: string; nome: string; apelido: string; fotoUrl: string }[];
  } | null>(null);

  useLayoutEffect(() => {
    const rolagem = rolagemRef.current;
    const antes = alturaAntesRef.current;
    if (!rolagem || antes === null) return;
    rolagem.scrollTop += rolagem.scrollHeight - antes;
    alturaAntesRef.current = null;
  }, [primeiraId]);

  // Abre na mais recente (ou no AVISO do push) e desce a cada mensagem nova.
  useLayoutEffect(() => {
    const rolagem = rolagemRef.current;
    if (!rolagem || !ultimaId || (alvo && !jaRolouParaAlvo.current)) return;
    rolagem.scrollTop = rolagem.scrollHeight;
  }, [ultimaId, alvo]);

  const irPara = useCallback((id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return false;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setDestaque(id);
    window.setTimeout(() => setDestaque(null), 2500);
    return true;
  }, []);

  const tentativas = useRef(0);

  // Voltou do perfil (ou de outro link do chat): reabre no mesmo ponto da conversa.
  useLayoutEffect(() => {
    const rolagem = rolagemRef.current;
    if (!retorno || !rolagem || jaRolouParaAlvo.current) return;
    if (chat.carregando || chat.carregandoAntigas || chat.erro) return;
    const el = document.getElementById(`msg-${retorno.mensagemId}`);
    if (!el && chat.temAntigas && tentativas.current < MAX_PAGINAS_RETORNO) {
      tentativas.current += 1;
      void chat.carregarAntigas();
      return;
    }
    rolagem.scrollTop = el
      ? rolagem.scrollTop +
        el.getBoundingClientRect().top -
        rolagem.getBoundingClientRect().top -
        retorno.offset
      : rolagem.scrollHeight;
    jaRolouParaAlvo.current = true;
    guardarPosicaoChat(null);
  }, [retorno, chat, total]);

  const aoClicar = (evento: MouseEvent<HTMLDivElement>) => {
    const rolagem = rolagemRef.current;
    if (!rolagem || !(evento.target as Element).closest("a[href]")) return;
    const topo = rolagem.getBoundingClientRect().top;
    const visivel = [...rolagem.querySelectorAll('[id^="msg-"]')].find(
      (el) => el.getBoundingClientRect().bottom > topo,
    );
    if (!visivel) return;
    guardarPosicaoChat({
      clubeId,
      mensagemId: visivel.id.slice("msg-".length),
      offset: visivel.getBoundingClientRect().top - topo,
    });
  };

  // `?mensagem=`: se ainda não carregou, busca páginas antigas até achar (no máximo 5).
  useEffect(() => {
    if (retorno || !alvo || jaRolouParaAlvo.current || chat.carregando) return;
    if (irPara(alvo)) {
      jaRolouParaAlvo.current = true;
      return;
    }
    if (chat.temAntigas && tentativas.current < 5 && !chat.carregandoAntigas) {
      tentativas.current += 1;
      void chat.carregarAntigas();
    }
  }, [retorno, alvo, chat, irPara, total]);

  const carregarAntigas = () => {
    if (!chat.temAntigas || chat.carregandoAntigas) return;
    alturaAntesRef.current = rolagemRef.current?.scrollHeight ?? null;
    void chat.carregarAntigas();
  };

  const aoRolar = (evento: UIEvent<HTMLDivElement>) => {
    if (evento.currentTarget.scrollTop < FOLGA_TOPO_PX) carregarAntigas();
  };

  const apagar = async () => {
    if (!apagando) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      await chat.apagar(apagando.id);
      setApagando(null);
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível apagar.");
    } finally {
      setOcupado(false);
    }
  };

  const abrirCientes = async (m: MensagemClube) => {
    setListaCientes(m);
    setCientes(null);
    try {
      setCientes(await clubeChatService.cientes(clubeId, m.id));
    } catch {
      setListaCientes(null);
      toast.mostrar("Não foi possível carregar a lista");
    }
  };

  const clube = chat.estado?.clube;
  const titulo = clube ? (
    <Link href={urlClube(clube.slug)} className={mensagens.tituloPessoa}>
      {clube.brasaoUrl ? (
        <Foto src={clube.brasaoUrl} tamanho="mini" alt="" className={styles.brasaoTitulo} />
      ) : (
        <span className="material-symbols-outlined" aria-hidden>
          groups
        </span>
      )}
      <span className={styles.tituloClube}>
        <span className={styles.nomeClube}>{clube.nome}</span>
        <span className={styles.membrosClube}>
          {clube.totalMembros} {clube.totalMembros === 1 ? "membro" : "membros"}
        </span>
      </span>
    </Link>
  ) : (
    "Chat do clube"
  );

  const faixa = chat.estado?.ultimoAviso ?? null;

  return (
    <div className={mensagens.telaConversa} onClickCapture={aoClicar}>
      <div className={mensagens.colunaConversa}>
        <div className={styles.topo}>
          <CabecalhoMensagens titulo={titulo} hrefVoltar="/mensagens" />
          {chat.estado ? (
            <div className={styles.menu}>
              <MenuPontos
                rotulo="Opções do chat"
                itens={[
                  chat.estado.arquivado
                    ? null
                    : {
                        rotulo: chat.estado.silenciado ? "Reativar notificações" : "Silenciar mensagens",
                        icone: chat.estado.silenciado ? "notifications_active" : "notifications_off",
                        onClick: () =>
                          void chat
                            .silenciar(!chat.estado?.silenciado)
                            .then(() =>
                              toast.mostrar(
                                chat.estado?.silenciado
                                  ? "Mensagens normais voltam a notificar"
                                  : "Silenciado. Os avisos continuam chegando",
                              ),
                            )
                            .catch(() => toast.mostrar("Não foi possível alterar")),
                      },
                  chat.estado.meuPapel === "lider" && !chat.estado.arquivado
                    ? {
                        rotulo: chat.estado.chatAberto ? "Desativar chat" : "Ativar chat",
                        icone: chat.estado.chatAberto ? "speaker_notes_off" : "forum",
                        onClick: () =>
                          void chat
                            .definirChatAberto(!chat.estado?.chatAberto)
                            .then(() =>
                              toast.mostrar(
                                chat.estado?.chatAberto
                                  ? "Chat aberto para todos os membros"
                                  : "Chat fechado. Só a diretoria escreve",
                              ),
                            )
                            .catch(() => toast.mostrar("Não foi possível alterar o chat")),
                      }
                    : null,
                  { rotulo: "Ver clube", icone: "groups", href: urlClube(chat.estado.clube.slug) },
                ].filter((i): i is NonNullable<typeof i> => i !== null)}
              />
            </div>
          ) : null}
        </div>

        {faixa ? (
          <button
            type="button"
            className={styles.faixaAviso}
            onClick={() => irPara(faixa.id)}
            aria-label="Ir para o último aviso"
          >
            <span className={`material-symbols-outlined ${styles.iconeAviso}`} aria-hidden>
              campaign
            </span>
            <span className={styles.faixaTexto}>
              <strong>Aviso</strong> {faixa.texto}
            </span>
            <span className={`material-symbols-outlined ${styles.faixaSeta}`} aria-hidden>
              chevron_right
            </span>
          </button>
        ) : null}

        <div className={mensagens.rolagemConversa} ref={rolagemRef} onScroll={aoRolar}>
          <div className={mensagens.mensagensConversa}>
            {chat.temAntigas ? (
              <button
                type="button"
                className={mensagens.botaoMais}
                onClick={carregarAntigas}
                disabled={chat.carregandoAntigas}
              >
                {chat.carregandoAntigas ? "Carregando…" : "Mensagens anteriores"}
              </button>
            ) : null}
            {chat.carregando ? <p className={mensagens.aviso}>Carregando…</p> : null}
            {chat.erro ? (
              <div className={mensagens.erro}>
                <p>{chat.erro}</p>
                <button type="button" onClick={() => void chat.recarregar()}>
                  Tentar de novo
                </button>
              </div>
            ) : null}
            {!chat.carregando && !chat.erro && total === 0 ? (
              <p className={mensagens.avisoCentro}>Ainda não há mensagens neste chat.</p>
            ) : null}
            {chat.mensagens.map((m) => (
              <BalaoClube
                key={m.id}
                mensagem={m}
                minha={m.autor?.uid === meuUid}
                destacada={destaque === m.id}
                diretoria={chat.estado?.podeGerir === true}
                podeApagar={
                  !chat.estado?.arquivado &&
                  m.tipo !== "sistema" &&
                  !m.apagada &&
                  (m.autor?.uid === meuUid || chat.estado?.podeGerir === true)
                }
                podeCiente={!chat.estado?.arquivado}
                onApagar={() => {
                  setErroAcao(null);
                  setApagando(m);
                }}
                onCiente={() => void chat.confirmarCiente(m.id)}
                onVerCientes={() => void abrirCientes(m)}
              />
            ))}
          </div>
        </div>

        {chat.estado ? (
          <CaixaEnvioClube
            clubeId={clubeId}
            estado={chat.estado}
            enviando={chat.enviando}
            erro={chat.erroEnvio}
            onEnviar={chat.enviar}
          />
        ) : null}
      </div>

      {apagando ? (
        <FolhaConfirmar
          titulo="Apagar mensagem?"
          texto="No lugar fica “Mensagem apagada” para todos os membros."
          confirmar="Apagar"
          perigo
          ocupado={ocupado}
          onConfirmar={() => void apagar()}
          onFechar={() => setApagando(null)}
        >
          {erroAcao ? <p className={styles.erroAcao}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}

      {listaCientes ? (
        <FolhaConfirmar
          titulo={`Ciente: ${cientes?.cientes.length ?? listaCientes.totalCientes ?? 0} de ${
            (cientes ? cientes.cientes.length + cientes.pendentes.length : null) ??
            Math.max((listaCientes.totalMembros ?? 1) - 1, 0)
          }`}
          texto=""
          confirmar="Fechar"
          ocupado={false}
          onConfirmar={() => setListaCientes(null)}
          onFechar={() => setListaCientes(null)}
        >
          {cientes ? (
            <div className={styles.listaCientes}>
              {[
                { rotulo: "Confirmaram", itens: cientes.cientes },
                { rotulo: "Ainda não confirmaram", itens: cientes.pendentes },
              ].map((grupo) => (
                <section key={grupo.rotulo}>
                  <h3 className={styles.tituloLista}>
                    {grupo.rotulo} ({grupo.itens.length})
                  </h3>
                  <ul>
                    {grupo.itens.map((p) => (
                      <li key={p.uid}>
                        <Link href={`/perfil/${p.uid}`} className={styles.pessoaCiente}>
                          <Avatar fotoUrl={p.fotoUrl} />
                          <span>{p.nome || p.apelido}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <p className={styles.erroAcao} style={{ color: "inherit" }}>
              Carregando…
            </p>
          )}
        </FolhaConfirmar>
      ) : null}
      {toast.elemento}
    </div>
  );
};
