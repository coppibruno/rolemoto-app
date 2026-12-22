"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { podeCriarEvento } from "@/lib/permissao-evento";
import { useEventosOrganizados } from "@/app/(app)/meus-eventos/hooks/useEventosOrganizados";
import { ListaEventosOrganizados } from "@/app/(app)/meus-eventos/components/ListaEventosOrganizados";
import meusEventos from "@/app/(app)/meus-eventos/meus-eventos.module.css";

/** SPEC 091 AP9/AP12 — pílula "Organizo": reaproveita a lista de `/meus-eventos`. */
export const VisaoOrganizo = () => {
  const { dados, erro, carregando, vazio } = useEventosOrganizados();
  const { usuario } = useAuth();
  return (
    <div className={meusEventos.dentroDaAgenda}>
      {carregando ? <p className={meusEventos.apoio}>Carregando...</p> : null}
      {erro ? (
        <p className={meusEventos.erro} role="alert">
          {erro}
        </p>
      ) : null}
      {vazio ? (
        <div className={meusEventos.vazio}>
          <p>Você ainda não organiza nenhum evento.</p>
          {/* Só quem tem permissão cria evento; os demais pedem a liberação. */}
          <Link
            href={podeCriarEvento(usuario) ? "/criar-evento" : "/perfil/organizador"}
            className={meusEventos.cta}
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
