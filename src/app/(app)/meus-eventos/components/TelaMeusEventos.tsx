"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { podeCriarEvento } from "@/lib/permissao-evento";
import { useEventosOrganizados } from "../hooks/useEventosOrganizados";
import { ListaEventosOrganizados } from "./ListaEventosOrganizados";
import styles from "../meus-eventos.module.css";

export const TelaMeusEventos = () => {
  const { dados, erro, carregando, vazio } = useEventosOrganizados();
  const { usuario } = useAuth();
  return (
    <div className={styles.tela}>
      <header className={styles.cabecalho}>
        <Link href="/perfil" className={styles.voltar} aria-label="Voltar">
          <span className="material-symbols-outlined" aria-hidden>
            arrow_back
          </span>
        </Link>
        <h1 className={styles.titulo}>Meus eventos</h1>
      </header>
      {carregando ? <p className={styles.apoio}>Carregando...</p> : null}
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
      {vazio ? (
        <div className={styles.vazio}>
          <p>Você ainda não organiza nenhum evento.</p>
          {/* Só quem tem permissão cria evento; os demais pedem a liberação. */}
          <Link
            href={podeCriarEvento(usuario) ? "/criar-evento" : "/perfil/organizador"}
            className={styles.cta}
          >
            {podeCriarEvento(usuario) ? "Criar evento" : "Quero publicar no app"}
          </Link>
        </div>
      ) : null}
      {dados ? (
        <>
          <ListaEventosOrganizados titulo="Próximos" itens={dados.proximos} />
          <ListaEventosOrganizados titulo="Encontros semanais" itens={dados.semanais} />
          <ListaEventosOrganizados titulo="Passados" itens={dados.passados} />
        </>
      ) : null}
    </div>
  );
};
