"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "@/app/(app)/marketplace/marketplace.module.css";
import { useAuth } from "@/hooks/useAuth";
import { urlLoginComNext } from "@/lib/destino-pos-auth";
import { formatarKm, formatarPreco } from "@/lib/marketplace/formato";
import { URL_PLAY_STORE } from "@/lib/versao-app/versao-app";
import { AVISO_SEGURANCA, ROTULO_CONDICAO, type Condicao } from "@/types/marketplace";
import type { AnuncioPublico } from "./servico";

type Props = { id: string; dados: AnuncioPublico };

/** SPEC 084 (E3) — `/m/[id]`: preview do anúncio para quem não tem o app ou não está logado. */
export const TelaAnuncioPublico = ({ id, dados }: Props) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const destino = `/marketplace/${id}`;

  if (dados.indisponivel) {
    return (
      <div className={styles.tela} style={{ paddingTop: 48 }}>
        <div className={styles.vazio}>
          <span className="material-symbols-outlined" aria-hidden>block</span>
          <h1 className={styles.secaoTitulo}>Anúncio indisponível</h1>
          <p>Este anúncio saiu do ar ou não existe mais.</p>
          <Link href="/" className={styles.botaoPrimario}>Conhecer o Rolemoto</Link>
        </div>
      </div>
    );
  }

  const { anuncio, vendedor } = dados;
  const vendido = anuncio.estado === "vendido";

  const tenhoInteresse = () => {
    if (firebaseUser) router.push(destino);
    else router.push(urlLoginComNext(destino));
  };

  return (
    <div className={styles.tela} style={{ paddingTop: "calc(12px + env(safe-area-inset-top, 0px))" }}>
      <div className={styles.carrossel} aria-label="Fotos do anúncio">
        {anuncio.fotos.map((f, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.url} src={f.url} alt={`Foto ${i + 1}`} />
        ))}
      </div>
      <div className={styles.selos}>
        {anuncio.estado !== "ativo" ? (
          <span className={styles.seloInfo} style={{ background: "var(--secondary-container)", color: "#1c1917" }}>
            {vendido ? "Vendido" : "Reservado"}
          </span>
        ) : null}
        {anuncio.negociavel ? <span className={styles.seloInfo}>Negociável</span> : null}
        {anuncio.aceitaTroca ? <span className={styles.seloInfo}>Aceita troca</span> : null}
        {anuncio.enviaBrasil ? <span className={styles.seloInfo}>Envia para todo o Brasil</span> : null}
      </div>
      <p className={styles.precoGrande}>{formatarPreco(anuncio.preco)}</p>
      <h1 className={styles.tituloAnuncio}>{anuncio.titulo}</h1>
      <span className={styles.meta}>
        {anuncio.cidade}/{anuncio.uf}
        {anuncio.moto ? ` · ${anuncio.moto.ano} · ${formatarKm(anuncio.moto.km)}` : ""}
        {anuncio.condicao ? ` · ${ROTULO_CONDICAO[anuncio.condicao as Condicao] ?? ""}` : ""}
      </span>
      {anuncio.descricao ? <p className={styles.descricao}>{anuncio.descricao}</p> : null}

      <div className={styles.vendedor}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={vendedor.fotoUrl || "/icons/icon-192.png"} alt="" className={styles.avatar} />
        <span className={styles.vendedorInfo}>
          <span className={styles.vendedorNome}>{vendedor.nome}</span>
          <span className={styles.meta}>Vendedor no Rolemoto</span>
        </span>
      </div>

      <div className={styles.avisoCaixa}>
        <span className="material-symbols-outlined" aria-hidden>shield</span>
        <span>{AVISO_SEGURANCA}</span>
      </div>

      <div className={styles.rodapeFixo} style={{ flexDirection: "column" }}>
        {vendido ? (
          <p className={styles.aviso}>Este item já foi vendido.</p>
        ) : (
          <button type="button" className={styles.botaoPrimario} onClick={tenhoInteresse}>
            Tenho interesse
          </button>
        )}
        <a href={URL_PLAY_STORE} className={styles.botaoSecundario} target="_blank" rel="noreferrer">
          Baixar o app do Rolemoto
        </a>
      </div>
    </div>
  );
};
