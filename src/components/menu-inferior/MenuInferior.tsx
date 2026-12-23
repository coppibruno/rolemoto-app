"use client";

import { useAuth } from "@/hooks/useAuth";
import { useTecladoAberto } from "@/hooks/useTecladoAberto";
import { ehLiderDeClube } from "@/lib/permissao-evento";
import { ItemMenu } from "./ItemMenu";
import { BotaoIncluir } from "./BotaoIncluir";
import { ITENS_MENU } from "./itens-menu";
import { permissoesPendentesDe, type ContextoMenuAtalhos } from "./itens-menu-incluir";
import { useItemMenuAtivo } from "./hooks/useItemMenuAtivo";
import styles from "./menu-inferior.module.css";

const IDADE_MIN_RELAMPAGO_MS = 24 * 60 * 60 * 1000;

export const MenuInferior = () => {
  const { estaAtivo } = useItemMenuAtivo();
  const { usuario } = useAuth();
  const teclado = useTecladoAberto();
  const [inicio, explorar, atalhos, agenda, perfil] = ITENS_MENU;

  // SPEC 091 AP2: com o teclado aberto o menu não cobre o formulário.
  if (teclado) return null;

  const org = usuario?.organizador;
  const criadaEm = usuario?.createdAt ? Date.parse(usuario.createdAt) : Number.NaN;
  const contexto: ContextoMenuAtalhos = {
    admin: usuario?.admin === true,
    lider: ehLiderDeClube(usuario),
    permissoes: org?.status === "aprovado" ? org.permissoes : [],
    pendentes: permissoesPendentesDe(org),
    marketplace: usuario?.marketplaceLiberado === true,
    // Sem a data da conta, não bloqueia: a API é quem decide (relampago.ts).
    contaComMaisDe24h: Number.isNaN(criadaEm) ? true : Date.now() - criadaEm >= IDADE_MIN_RELAMPAGO_MS,
  };

  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      <div className={styles.inner}>
        <div className={styles.grupo}>
          <ItemMenu item={inicio} ativo={estaAtivo(inicio.href)} />
          <ItemMenu item={explorar} ativo={estaAtivo(explorar.href)} />
        </div>
        <BotaoIncluir item={atalhos} destacado={estaAtivo(atalhos.href)} contexto={contexto} />
        <div className={styles.grupo}>
          <ItemMenu item={agenda} ativo={estaAtivo(agenda.href)} />
          <ItemMenu item={perfil} ativo={estaAtivo(perfil.href)} fotoUrl={usuario?.fotoUrl} />
        </div>
      </div>
    </nav>
  );
};
