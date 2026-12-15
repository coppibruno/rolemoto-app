"use client";

import Link from "next/link";
import type { PontoFeed, RaioKm } from "../types";
import type { ItemFoto } from "../services/fotos.service";
import { AlbumCard } from "./AlbumCard";
import { EstadoCarregando } from "./EstadoCarregando";
import { EstadoVazio } from "./EstadoVazio";
import styles from "../feed.module.css";

type Props = {
  itens: ItemFoto[];
  carregando: boolean;
  carregandoMais: boolean;
  erro: string | null;
  semPonto: boolean;
  raioKm: RaioKm;
  podePublicar: boolean;
  temMais: boolean;
  onCarregarMais: () => void;
  onTentarDeNovo: () => void;
  ponto?: PontoFeed | null;
};

export const ListaFotos = ({
  itens,
  carregando,
  carregandoMais,
  erro,
  semPonto,
  raioKm,
  podePublicar,
  temMais,
  onCarregarMais,
  onTentarDeNovo,
}: Props) => {
  const mostrarVazio = !semPonto && !carregando && !erro && itens.length === 0;
  return (
    <section
      id="painel-fotos"
      role="tabpanel"
      aria-labelledby="tab-fotos"
      className={styles.lista}
      aria-busy={carregando}
    >
      <div className={styles.fotosTopo}>
        {podePublicar ? (
          <Link href="/fotos/publicar" className={styles.botaoPublicarAlbum}>
            <span className="material-symbols-outlined" aria-hidden>
              add_a_photo
            </span>
            Publicar álbum
          </Link>
        ) : (
          <Link href="/perfil/organizador?fotografo=1" className={styles.linkPecaAcesso}>
            É fotógrafo? Peça acesso
          </Link>
        )}
      </div>

      {erro ? (
        <div className={styles.erro} role="alert">
          <span className="material-symbols-outlined">wifi_off</span>
          <p className={styles.erroTitulo}>{erro}</p>
          <button type="button" className={styles.botaoTentar} onClick={onTentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      ) : null}

      {carregando && itens.length === 0 ? <EstadoCarregando /> : null}
      {mostrarVazio ? <EstadoVazio aba="fotos" raioKm={raioKm} /> : null}
      {!erro ? itens.map((item) => <AlbumCard key={item.albumId} item={item} />) : null}
      {!erro && temMais ? (
        <button
          type="button"
          className={styles.botaoTentar}
          disabled={carregandoMais}
          onClick={onCarregarMais}
        >
          {carregandoMais ? "Carregando…" : "Ver mais álbuns"}
        </button>
      ) : null}
    </section>
  );
};
