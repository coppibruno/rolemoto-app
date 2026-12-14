"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/hooks/useAuth";
import { useFocoModal } from "@/hooks/useFocoModal";
import { capturarFotoStory, cameraStoryDisponivel, foiCancelamentoCaptura } from "@/lib/capturar-foto-story";
import type { RelampagoMapa } from "@/lib/mapa/tipos";
import type { LinhaPiloto } from "@/types/seguir";
import { seguirService } from "../../seguir/services/seguir.service";
import {
  LIMITE_DESCRICAO,
  LIMITE_FRASE,
  MAX_MARCADOS,
  useCriarRelampago,
} from "../hooks/useCriarRelampago";
import styles from "../relampago.module.css";

type Props = {
  onFechar: () => void;
  onCriado: (r: RelampagoMapa) => void;
};

/** Q15: bottom sheet com frase, descrição, foto, amigos e "Publicar agora". Sem tela nova. */
export const SheetCriarRelampago = ({ onFechar, onCriado }: Props) => {
  const folhaRef = useFocoModal(onFechar);
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid ?? null;
  const c = useCriarRelampago(onCriado);
  const [amigos, setAmigos] = useState<LinhaPiloto[]>([]);
  const [amigosAberto, setAmigosAberto] = useState(false);
  const [previa, setPrevia] = useState<string | null>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!c.foto) {
      setPrevia(null);
      return;
    }
    const url = URL.createObjectURL(c.foto);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [c.foto]);

  useEffect(() => {
    if (!amigosAberto || !uid || amigos.length > 0) return;
    let vivo = true;
    seguirService
      .listar(uid, "seguindo")
      .then((p) => vivo && setAmigos(p.itens))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [amigosAberto, uid, amigos.length]);

  const tirarFoto = async () => {
    if (!cameraStoryDisponivel()) {
      cameraRef.current?.click();
      return;
    }
    try {
      await c.escolherFoto(await capturarFotoStory());
    } catch (e) {
      if (!foiCancelamentoCaptura(e)) cameraRef.current?.click();
    }
  };

  const aoEscolher = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (arquivo) void c.escolherFoto(arquivo);
  };

  // Portal: o mapa cria um contexto de empilhamento abaixo do menu inferior.
  return createPortal(
    <div className={styles.overlay} onClick={onFechar} data-card-mapa>
      <div
        ref={folhaRef}
        className={styles.folha}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-relampago"
        onClick={(e) => e.stopPropagation()}
      >
        <span className={styles.grip} aria-hidden />
        <h2 id="titulo-relampago" className={styles.titulo}>
          <span className="material-symbols-outlined" aria-hidden>bolt</span>
          Rolê relâmpago
        </h2>
        <p className={styles.privacidade}>
          O pin aparece no mapa, por 3 horas, na posição em que você está agora. Quem estiver por perto vê.
        </p>

        <input
          className={styles.campo}
          placeholder="Frase (opcional): ex. Café na padaria"
          maxLength={LIMITE_FRASE}
          value={c.frase}
          onChange={(e) => c.setFrase(e.target.value)}
          aria-label="Frase"
        />
        <textarea
          className={styles.campo}
          placeholder="Descrição (opcional)"
          rows={3}
          maxLength={LIMITE_DESCRICAO}
          value={c.descricao}
          onChange={(e) => c.setDescricao(e.target.value)}
          aria-label="Descrição"
        />
        <p className={styles.contador}>{c.descricao.length}/{LIMITE_DESCRICAO}</p>

        {previa ? (
          <div className={styles.previa}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previa} alt="Prévia da foto" />
            <button type="button" className={styles.previaRemover} onClick={() => void c.escolherFoto(null)} aria-label="Remover foto">
              <span className="material-symbols-outlined" aria-hidden>close</span>
            </button>
          </div>
        ) : (
          <div className={styles.fotoLinha}>
            <button type="button" className={styles.secundario} onClick={() => void tirarFoto()}>
              <span className="material-symbols-outlined" aria-hidden>photo_camera</span>
              Câmera
            </button>
            <button type="button" className={styles.secundario} onClick={() => galeriaRef.current?.click()}>
              <span className="material-symbols-outlined" aria-hidden>image</span>
              Galeria
            </button>
          </div>
        )}
        <input ref={galeriaRef} type="file" accept="image/*" hidden onChange={aoEscolher} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={aoEscolher} />

        <button
          type="button"
          className={styles.secundario}
          style={{ width: "100%", marginBottom: 10, flex: "none" }}
          onClick={() => setAmigosAberto((v) => !v)}
          aria-expanded={amigosAberto}
        >
          <span className="material-symbols-outlined" aria-hidden>group_add</span>
          Marcar amigos{c.marcados.length > 0 ? ` (${c.marcados.length}/${MAX_MARCADOS})` : ""}
        </button>
        {amigosAberto ? (
          <ul className={styles.amigos}>
            {amigos.length === 0 ? <li className={styles.privacidade}>Você ainda não segue ninguém.</li> : null}
            {amigos.map((a) => {
              const marcado = c.marcados.includes(a.uid);
              return (
                <li key={a.uid}>
                  <button
                    type="button"
                    className={`${styles.amigo} ${marcado ? styles.amigoMarcado : ""}`}
                    aria-pressed={marcado}
                    onClick={() => c.alternarMarcado(a.uid)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={styles.avatar} src={a.fotoUrl || "/icons/icon-192.png"} alt="" />
                    <span style={{ flex: 1 }}>{a.apelido || a.nome}</span>
                    {marcado ? <span className="material-symbols-outlined" aria-hidden>check_circle</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {c.erro ? <p className={styles.erro} role="alert">{c.erro}</p> : null}
        <button type="button" className={styles.publicar} onClick={() => void c.publicar()} disabled={c.enviando}>
          {c.enviando ? "Publicando…" : "⚡ Publicar agora"}
        </button>
      </div>
    </div>,
    document.body,
  );
};
