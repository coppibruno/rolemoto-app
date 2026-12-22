"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { BotaoFotoAmpliavel } from "@/components/fotos/BotaoFotoAmpliavel";
import { SheetDenuncia } from "@/app/(app)/moderacao/components/SheetDenuncia";
import { useCamadaCheia } from "@/app/(app)/stories/camada-cheia";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { formatarPreco, quandoCurto } from "@/lib/marketplace/formato";
import { ROTULO_ESTADO, type EstadoAnuncio } from "@/types/marketplace";
import { useConversaMarketplace } from "../hooks/useConversaMarketplace";
import { marketplaceService } from "../services/marketplace.service";
import { CabecalhoMarketplace } from "./CabecalhoMarketplace";
import styles from "../marketplace.module.css";

type Props = { conversaId: string };

const FAIXA: Partial<Record<EstadoAnuncio | "removido", string>> = {
  vendido: "Este anúncio foi vendido.",
  pausado: "O vendedor pausou este anúncio.",
  expirado: "Este anúncio expirou.",
  reservado: "Este anúncio está reservado.",
  removido: "Este anúncio foi removido.",
  recusado: "Este anúncio saiu do ar.",
};

/** SPEC 084 (E2) — `/marketplace/mensagens/[conversaId]`. */
export const TelaChatMarketplace = ({ conversaId }: Props) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const chat = useConversaMarketplace(conversaId);
  useCamadaCheia(true);
  const [texto, setTexto] = useState("");
  const [menu, setMenu] = useState(false);
  const [denunciando, setDenunciando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const rolagemRef = useRef<HTMLDivElement>(null);
  const fotoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [escolherFoto, setEscolherFoto] = useState(false);
  const meuUid = firebaseUser?.uid ?? "";
  const ultimaId = chat.mensagens[chat.mensagens.length - 1]?.id;
  const conversa = chat.conversa;

  useLayoutEffect(() => {
    const r = rolagemRef.current;
    if (r && ultimaId) r.scrollTop = r.scrollHeight;
  }, [ultimaId]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    if (await chat.enviar({ texto })) setTexto("");
  };

  const acaoVendedor = async (estado: EstadoAnuncio) => {
    if (!conversa) return;
    try {
      await marketplaceService.mudarEstado(
        conversa.anuncioId,
        estado,
        estado === "vendido" ? conversa.outro.uid : undefined,
      );
      await chat.recarregar();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "Não foi possível mudar o anúncio.");
    }
  };

  const bloquear = async () => {
    setMenu(false);
    // Deixa a folha fechar antes do diálogo nativo.
    await new Promise((r) => window.setTimeout(r, 60));
    if (!window.confirm("Bloquear esta pessoa? Vocês não vão mais conseguir trocar mensagens.")) return;
    try {
      await marketplaceService.bloquear(conversaId);
      await chat.recarregarCabecalho();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "Não foi possível bloquear.");
    }
  };

  const apagar = async () => {
    setMenu(false);
    await new Promise((r) => window.setTimeout(r, 60));
    if (!window.confirm("Apagar esta conversa só para você? Ela volta se chegar mensagem nova.")) return;
    try {
      await marketplaceService.apagarConversa(conversaId);
      router.replace("/mensagens?secao=anuncios");
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "Não foi possível apagar.");
    }
  };

  const estado = conversa?.anuncio.estado;
  const faixa = conversa?.bloqueada ? null : estado ? FAIXA[estado] : null;

  return (
    <div className={styles.telaConversa}>
      <div style={{ padding: "0 var(--gutter-md)" }}>
        <CabecalhoMarketplace
          titulo={conversa?.outro.nome ?? "Conversa"}
          hrefVoltar="/mensagens?secao=anuncios"
          acoes={
            <button
              type="button"
              className={styles.botaoRedondo}
              aria-label="Mais opções"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <span className="material-symbols-outlined" aria-hidden>more_vert</span>
            </button>
          }
        />
      </div>

      {conversa ? (
        <Link href={`/marketplace/${conversa.anuncioId}`} className={styles.cartaoAnuncioChat}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={conversa.anuncio.capaUrl || "/icons/icon-192.png"} alt="" className={`${styles.miniatura} ${styles.miniaturaPequena}`} />
          <span className={styles.linhaInfo}>
            <span className={styles.linhaTitulo}>{conversa.anuncio.titulo}</span>
            <span className={styles.meta}>
              {formatarPreco(conversa.anuncio.preco)}
              {estado && estado !== "ativo" && estado !== "removido" ? ` · ${ROTULO_ESTADO[estado]}` : ""}
            </span>
          </span>
          <span className="material-symbols-outlined" aria-hidden>chevron_right</span>
        </Link>
      ) : null}

      {conversa?.bloqueada ? (
        <div className={`${styles.faixa} ${styles.faixaBloqueio}`}>
          Conversa bloqueada. Não é possível enviar mensagens.
        </div>
      ) : faixa ? (
        <div className={styles.faixa}>{faixa}</div>
      ) : null}

      {conversa?.souVendedor && !conversa.bloqueada && (estado === "ativo" || estado === "reservado") ? (
        <div className={styles.atalhosVendedor}>
          {estado === "ativo" ? (
            <button type="button" className={styles.chip} onClick={() => void acaoVendedor("reservado")}>
              Marcar como reservado
            </button>
          ) : (
            <button type="button" className={styles.chip} onClick={() => void acaoVendedor("ativo")}>
              Tirar a reserva
            </button>
          )}
          <button type="button" className={styles.chip} onClick={() => void acaoVendedor("vendido")}>
            Vendi para {conversa.outro.nome}
          </button>
        </div>
      ) : null}

      <div className={styles.rolagem} ref={rolagemRef}>
        <div className={styles.mensagens}>
          {chat.temAntigas ? (
            <button type="button" className={styles.botaoTexto} onClick={() => void chat.carregarAntigas()}>
              Mensagens anteriores
            </button>
          ) : null}
          {chat.carregando && chat.mensagens.length === 0 ? <p className={styles.aviso}>Carregando…</p> : null}
          {chat.erro ? <p className={styles.erroTexto}>{chat.erro}</p> : null}
          {chat.mensagens.map((m) =>
            m.tipo === "sistema" ? (
              <span key={m.id} className={styles.sistema}>{m.texto}</span>
            ) : (
              <div
                key={m.id}
                className={`${styles.balao} ${m.autorId === meuUid ? styles.balaoMeu : ""} ${
                  m.foto ? styles.balaoFoto : ""
                }`}
              >
                {m.foto ? (
                  <BotaoFotoAmpliavel
                    src={m.foto.url}
                    rotulo="foto enviada"
                    className={styles.fotoChatBotao}
                    imgClassName={styles.fotoChatImg}
                  />
                ) : (
                  m.texto
                )}
                <span className={styles.balaoHora}>{quandoCurto(m.criadoEm)}</span>
              </div>
            ),
          )}
        </div>
      </div>

      {aviso ? (
        <p className={styles.ajuda} role="status" style={{ padding: "4px var(--gutter-md)" }}>{aviso}</p>
      ) : null}
      {chat.erroEnvio ? (
        <p className={styles.erroTexto} role="alert" style={{ padding: "0 var(--gutter-md)" }}>{chat.erroEnvio}</p>
      ) : null}

      {conversa && !conversa.bloqueada ? (
        <form className={styles.caixaEnvio} onSubmit={(e) => void enviar(e)}>
          <button
            type="button"
            className={styles.botaoRedondo}
            aria-label="Enviar foto"
            disabled={chat.enviando}
            onClick={() => setEscolherFoto(true)}
          >
            <span className="material-symbols-outlined" aria-hidden>photo_camera</span>
          </button>
          {[fotoRef, cameraRef].map((ref, i) => (
            <input
              key={i}
              ref={ref}
              type="file"
              accept="image/*"
              capture={i === 1 ? "environment" : undefined}
              hidden
              onChange={(e) => {
                const arquivo = e.target.files?.[0];
                e.target.value = "";
                if (arquivo) void chat.enviar({ arquivo });
              }}
            />
          ))}
          <textarea
            rows={1}
            value={texto}
            maxLength={1000}
            placeholder="Mensagem"
            aria-label="Mensagem"
            onChange={(e) => setTexto(e.target.value)}
          />
          <button
            type="submit"
            className={styles.botaoRedondo}
            aria-label="Enviar"
            disabled={chat.enviando || !texto.trim()}
            style={{ background: "var(--primary-container)", color: "#fff" }}
          >
            <span className="material-symbols-outlined" aria-hidden>send</span>
          </button>
        </form>
      ) : null}

      {menu ? (
        <div className={styles.folhaFundo} onClick={() => setMenu(false)}>
          <div className={styles.folha} role="menu" onClick={(e) => e.stopPropagation()}>
            {conversa ? (
              <Link href={`/perfil/${conversa.outro.uid}`} className={styles.itemMenu} role="menuitem">
                <span className="material-symbols-outlined" aria-hidden>person</span>
                Ver perfil
              </Link>
            ) : null}
            {!conversa?.bloqueada ? (
              <button type="button" role="menuitem" className={styles.itemMenu} onClick={() => void bloquear()}>
                <span className="material-symbols-outlined" aria-hidden>block</span>
                Bloquear
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              className={styles.itemMenu}
              onClick={() => {
                setMenu(false);
                setDenunciando(true);
              }}
            >
              <span className="material-symbols-outlined" aria-hidden>flag</span>
              Denunciar
            </button>
            <button
              type="button"
              role="menuitem"
              className={`${styles.itemMenu} ${styles.itemMenuPerigo}`}
              onClick={() => void apagar()}
            >
              <span className="material-symbols-outlined" aria-hidden>delete</span>
              Apagar conversa
            </button>
          </div>
        </div>
      ) : null}

      {escolherFoto ? (
        <div className={styles.folhaFundo} onClick={() => setEscolherFoto(false)}>
          <div className={styles.folha} role="menu" aria-label="Enviar foto" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              role="menuitem"
              className={styles.itemMenu}
              onClick={() => {
                setEscolherFoto(false);
                cameraRef.current?.click();
              }}
            >
              <span className="material-symbols-outlined" aria-hidden>photo_camera</span>
              Tirar foto
            </button>
            <button
              type="button"
              role="menuitem"
              className={styles.itemMenu}
              onClick={() => {
                setEscolherFoto(false);
                fotoRef.current?.click();
              }}
            >
              <span className="material-symbols-outlined" aria-hidden>photo_library</span>
              Escolher da galeria
            </button>
          </div>
        </div>
      ) : null}

      {denunciando ? (
        <SheetDenuncia
          alvoTipo="marketplace_conversa"
          alvoId={conversaId}
          onFechar={() => setDenunciando(false)}
          onEnviado={(mensagem) => {
            setDenunciando(false);
            setAviso(mensagem);
          }}
        />
      ) : null}
    </div>
  );
};
