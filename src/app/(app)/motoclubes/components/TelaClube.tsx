"use client";

import { Foto } from "@/components/fotos/Foto";
import { SeloCarrossel } from "@/app/(app)/components/SeloCarrossel";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { paramsMotoclube } from "@/lib/compartilhar/params";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { formatarKm, rotuloPapel, urlClube } from "@/lib/motoclube";
import { podeCriarEvento } from "@/lib/permissao-evento";
import { BotaoSeguir } from "@/app/(app)/seguir/components/BotaoSeguir";
import { SheetDenuncia } from "@/app/(app)/moderacao/components/SheetDenuncia";
import type { ItemGradeFoto, PaginaMotoclube, RoleMotoclubeResumo } from "@/types/motoclube";
import { motoclubeService } from "../services/motoclube.service";
import { Avatar, Cabecalho, FolhaConfirmar, MenuPontos, useToast, type ItemMenu } from "./Comuns";
import { CardRoleClube } from "./CardRoleClube";
import styles from "../motoclubes.module.css";

type Props = { slug: string };

/** SPEC 078 (MC6/MC16/MC20) — página pública do motoclube. */
export const TelaClube = ({ slug }: Props) => {
  const router = useRouter();
  const { usuario, recarregarPerfil } = useAuth();
  const [pagina, setPagina] = useState<PaginaMotoclube | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "404" | "erro">("carregando");
  const [fotos, setFotos] = useState<ItemGradeFoto[]>([]);
  const [cursorFotos, setCursorFotos] = useState<string | null>(null);
  const [possoPublicar, setPossoPublicar] = useState(false);
  const [realizados, setRealizados] = useState<RoleMotoclubeResumo[] | null>(null);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [denunciar, setDenunciar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const [mensagemPedido, setMensagemPedido] = useState("");
  const toast = useToast();

  const carregar = useCallback(async () => {
    try {
      const [p, f] = await Promise.all([
        motoclubeService.pagina(slug),
        motoclubeService.fotos(slug).catch(() => null),
      ]);
      setPagina(p);
      if (f) {
        setFotos(f.itens);
        setCursorFotos(f.proximoCursor);
        setPossoPublicar(f.possoPublicar);
      }
      setEstado("ok");
    } catch (e) {
      setEstado(e instanceof ApiError && e.status === 404 ? "404" : "erro");
    }
  }, [slug]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const maisFotos = async () => {
    if (!cursorFotos) return;
    const f = await motoclubeService.fotos(slug, cursorFotos);
    setFotos((atual) => [...atual, ...f.itens]);
    setCursorFotos(f.proximoCursor);
  };

  const verRealizados = async () => {
    const r = await motoclubeService.roles(slug, "realizados");
    setRealizados(r.itens);
  };

  // SPEC 094 CP6: o clube usa a folha única, com o texto padrão do molde.
  const compartilhar = useCompartilhar(
    pagina
      ? paramsMotoclube({
          id: pagina.id,
          slug: pagina.slug,
          nome: pagina.nome,
          sigla: pagina.sigla,
          cidade: pagina.cidade ? `${pagina.cidade}${pagina.uf ? `, ${pagina.uf}` : ""}` : "",
          capaUrl: pagina.capaUrl ?? undefined,
          brasaoUrl: pagina.brasaoUrl,
        })
      : null,
  );

  const solicitar = async () => {
    setOcupado(true);
    setErroAcao(null);
    try {
      await motoclubeService.solicitar(slug, mensagemPedido);
      setPedindo(false);
      setMensagemPedido("");
      toast.mostrar("Solicitação enviada");
      await carregar();
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível enviar a solicitação.");
    } finally {
      setOcupado(false);
    }
  };

  const cancelarPedido = async () => {
    if (!pagina) return;
    try {
      await motoclubeService.cancelarSolicitacao(pagina.id);
      toast.mostrar("Solicitação cancelada");
      await carregar();
    } catch {
      toast.mostrar("Não foi possível cancelar");
    }
  };

  const sair = async () => {
    if (!usuario) return;
    setOcupado(true);
    setErroAcao(null);
    try {
      await motoclubeService.remover(slug, usuario.uid);
      await recarregarPerfil();
      setConfirmarSaida(false);
      toast.mostrar("Você saiu do clube");
      await carregar();
    } catch (e) {
      setErroAcao(e instanceof ApiError ? e.message : "Não foi possível sair.");
    } finally {
      setOcupado(false);
    }
  };

  if (estado === "carregando") {
    return (
      <div className={styles.tela}>
        <Cabecalho fallback="/motoclubes" />
        <div className={styles.esqueleto} style={{ height: 220 }} />
        <div className={styles.esqueleto} style={{ height: 80 }} />
        <div className={styles.esqueleto} style={{ height: 80 }} />
      </div>
    );
  }
  if (estado === "404" || !pagina) {
    return (
      <div className={styles.tela}>
        <Cabecalho fallback="/motoclubes" titulo="Motoclube" />
        <p className={styles.vazio}>
          {estado === "404" ? "Este motoclube não existe ou foi arquivado." : "Não foi possível abrir o clube."}
        </p>
        {estado === "erro" ? (
          <button type="button" className={styles.botaoSecundario} onClick={() => void carregar()}>
            Tentar de novo
          </button>
        ) : null}
      </div>
    );
  }

  const lider = pagina.meuPapel === "lider";
  const diretoria = pagina.meuPapel === "lider" || pagina.meuPapel === "admin";
  const membro = pagina.meuPapel !== null;
  const grupo = pagina.tipo === "grupo";
  const dataLiberada = pagina.minhaSolicitacao?.podeSolicitarEm
    ? new Date(pagina.minhaSolicitacao.podeSolicitarEm).toLocaleDateString("pt-BR")
    : null;
  const itensMenu: ItemMenu[] = [
    { rotulo: "Compartilhar", icone: "share", onClick: compartilhar.abrir },
  ];
  if (lider) {
    itensMenu.push({ rotulo: "Editar clube", icone: "edit", href: `${urlClube(slug)}/editar` });
  }
  if (diretoria) {
    itensMenu.push({
      rotulo: "Gerenciar membros",
      icone: "manage_accounts",
      href: `${urlClube(slug)}/membros`,
    });
    if (grupo) {
      itensMenu.push({
        rotulo: `Solicitações${pagina.solicitacoesPendentes ? ` (${pagina.solicitacoesPendentes})` : ""}`,
        icone: "how_to_reg",
        href: `${urlClube(slug)}/solicitacoes`,
      });
    }
  }
  if (membro) {
    itensMenu.push({
      rotulo: "Sair do clube",
      icone: "logout",
      perigo: true,
      onClick: () => setConfirmarSaida(true),
    });
  }
  if (!lider) {
    itensMenu.push({
      rotulo: "Denunciar clube",
      icone: "flag",
      perigo: true,
      onClick: () => setDenunciar(true),
    });
  }

  return (
    <div className={styles.tela}>
      <section className={styles.hero}>
        <div className={styles.capa}>{pagina.capaUrl ? <Foto src={pagina.capaUrl} tamanho="media" prioridade alt="" /> : null}</div>
        <Cabecalho
          fallback="/motoclubes"
          sobreCapa
          direita={<MenuPontos itens={itensMenu} sobreCapa />}
        />
        <div className={styles.identidade}>
          {pagina.brasaoUrl ? (
            <Foto src={pagina.brasaoUrl} tamanho="mini" alt={`Brasão do ${pagina.sigla}`} className={styles.brasaoGrande} />
          ) : null}
          <h1 className={styles.nomeClube}>
            {pagina.nome}
            <span className={styles.seloCargo} style={{ marginLeft: 8, verticalAlign: "middle" }}>
              {grupo ? "Grupo" : "Motoclube"}
            </span>
          </h1>
          <div className={styles.linhaSigla}>
            <span className={styles.sigla}>{pagina.sigla}</span>
            <span>
              {pagina.cidade}/{pagina.uf}
            </span>
            {pagina.anoFundacao ? <span>· Fundado em {pagina.anoFundacao}</span> : null}
          </div>
        </div>
      </section>

      <div className={styles.numeros}>
        <div className={styles.numero}>
          <span className={styles.numeroValor}>{pagina.totalMembros}</span>
          <span className={styles.numeroRotulo}>motociclistas</span>
        </div>
        <div className={styles.numero}>
          <span className={styles.numeroValor}>{pagina.totalRolesRealizados}</span>
          <span className={styles.numeroRotulo}>rolês realizados</span>
        </div>
        <div className={styles.numero}>
          <span className={styles.numeroValor}>{formatarKm(pagina.kmJuntos)}</span>
          <span className={styles.numeroRotulo}>km juntos</span>
        </div>
      </div>

      {membro ? (
        <div className={styles.acoes}>
          <Link href={`/clubes/${pagina.id}/chat`} className={styles.botaoPrimario}>
            <span className="material-symbols-outlined" aria-hidden>
              forum
            </span>
            Chat do clube
          </Link>
          <Link href={`${urlClube(slug)}/destaques`} className={styles.botaoSecundario}>
            <span className="material-symbols-outlined" aria-hidden>
              emoji_events
            </span>
            Destaques
          </Link>
        </div>
      ) : grupo ? (
        <div className={styles.acoes}>
          {pagina.minhaSolicitacao?.status === "pendente" ? (
            <>
              <p className={styles.aviso}>Solicitação enviada. Aguarde a resposta da diretoria.</p>
              <button type="button" className={styles.botaoSecundario} onClick={() => void cancelarPedido()}>
                Cancelar solicitação
              </button>
            </>
          ) : dataLiberada ? (
            <p className={styles.aviso}>Você poderá solicitar de novo em {dataLiberada}.</p>
          ) : (
            <button
              type="button"
              className={styles.botaoPrimario}
              onClick={() => {
                setErroAcao(null);
                setPedindo(true);
              }}
            >
              <span className="material-symbols-outlined" aria-hidden>
                how_to_reg
              </span>
              Solicitar participação
            </button>
          )}
        </div>
      ) : (
        <div className={styles.acoes}>
          <p className={styles.aviso}>Entrada só por convite</p>
        </div>
      )}

      {diretoria ? (
        <div className={styles.acoes}>
          <Link href={`${urlClube(slug)}/convidar`} className={styles.botaoSecundario}>
            <span className="material-symbols-outlined" aria-hidden>
              person_add
            </span>
            Convidar membros
          </Link>
          {grupo ? (
            <Link href={`${urlClube(slug)}/solicitacoes`} className={styles.botaoSecundario}>
              <span className="material-symbols-outlined" aria-hidden>
                how_to_reg
              </span>
              Solicitações{pagina.solicitacoesPendentes ? ` (${pagina.solicitacoesPendentes})` : ""}
            </Link>
          ) : null}
          {lider ? (
            <Link href={`${urlClube(slug)}/editar`} className={styles.botaoSecundario}>
              <span className="material-symbols-outlined" aria-hidden>
                edit
              </span>
              Editar clube
            </Link>
          ) : null}
          {lider && podeCriarEvento(usuario) ? (
            <Link href="/criar-evento" className={styles.botaoSecundario}>
              <span className="material-symbols-outlined" aria-hidden>
                flag
              </span>
              Criar evento
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className={styles.acoes}>
        <button type="button" className={styles.botaoSecundario} onClick={compartilhar.abrir}>
          <span className="material-symbols-outlined" aria-hidden>
            share
          </span>
          Compartilhar
        </button>
      </div>

      <section className={styles.secao} aria-label="Líder">
        <h2 className={styles.tituloSecao}>Líder</h2>
        {pagina.lider ? (
          <div className={styles.cardLider}>
            <Link href={`/perfil/${pagina.lider.uid}`} className={styles.cardLiderLink}>
              <Avatar fotoUrl={pagina.lider.fotoUrl} tamanho={56} />
              <span className={styles.pessoaTextos}>
                <span className={styles.seloLider}>
                  <span className="material-symbols-outlined" aria-hidden>
                    workspace_premium
                  </span>
                  {rotuloPapel("lider", pagina.lider.cargo)}
                </span>
                <span className={styles.pessoaNome}>{pagina.lider.nome}</span>
                <span className={styles.pessoaMeta}>
                  @{pagina.lider.apelido}
                  {pagina.lider.moto ? ` · ${pagina.lider.moto}` : ""}
                </span>
              </span>
            </Link>
            {pagina.lider.uid !== usuario?.uid ? (
              <BotaoSeguir
                uid={pagina.lider.uid}
                apelido={pagina.lider.apelido}
                seguido={pagina.lider.seguidoPorMim}
              />
            ) : null}
          </div>
        ) : (
          <p className={`${styles.aviso} ${styles.avisoAlerta}`}>Clube sem líder no momento.</p>
        )}
      </section>

      <section className={styles.secao} aria-label="Membros">
        <div className={styles.secaoTopo}>
          <h2 className={styles.tituloSecao}>Membros</h2>
          <Link href={`${urlClube(slug)}/membros`} className={styles.linkSecao}>
            Ver todos ({pagina.totalMembros})
          </Link>
        </div>
        {pagina.membrosAmostra.length > 0 ? (
          <ul className={styles.gradeMembros}>
            {pagina.membrosAmostra.map((m) => (
              <li key={m.uid}>
                <Link href={`/perfil/${m.uid}`} className={styles.membroMini}>
                  <Avatar fotoUrl={m.fotoUrl} tamanho={56} />
                  <span className={styles.membroMiniNome}>{m.apelido}</span>
                  {m.cargo ? <span className={styles.membroMiniCargo}>{m.cargo}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.vazio}>
            {lider ? "Convide os primeiros membros do clube." : "Só o líder por enquanto."}
          </p>
        )}
      </section>

      <section className={styles.secao} aria-label="Próximos rolês">
        <div className={styles.secaoTopo}>
          <h2 className={styles.tituloSecao}>Próximos rolês do clube</h2>
          {lider ? (
            <Link href={`/criar-role?motoclube=${pagina.id}`} className={styles.linkSecao}>
              + Criar
            </Link>
          ) : null}
        </div>
        {pagina.proximosRoles.length > 0 ? (
          <ul className={styles.listaRoles}>
            {pagina.proximosRoles.map((r) => (
              <li key={r.id}>
                <CardRoleClube role={r} sigla={pagina.sigla} />
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.vazio}>Nenhum rolê marcado.</p>
        )}
        {realizados === null ? (
          <button type="button" className={styles.linkSecao} onClick={() => void verRealizados()}>
            Ver rolês realizados
          </button>
        ) : realizados.length > 0 ? (
          <>
            <h3 className={styles.tituloSecao} style={{ fontSize: 15 }}>
              Rolês realizados
            </h3>
            <ul className={styles.listaRoles}>
              {realizados.map((r) => (
                <li key={r.id}>
                  <CardRoleClube role={r} sigla={pagina.sigla} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className={styles.texto}>Ainda não há rolês realizados.</p>
        )}
      </section>

      <section className={styles.secao} id="fotos" aria-label="Fotos">
        <div className={styles.secaoTopo}>
          <h2 className={styles.tituloSecao}>Fotos</h2>
          {possoPublicar ? (
            <button
              type="button"
              className={styles.linkSecao}
              onClick={() =>
                router.push(
                  `/perfil/fotos/nova?motoclube=${encodeURIComponent(pagina.id)}&nome=${encodeURIComponent(pagina.nome)}&slug=${encodeURIComponent(slug)}`,
                )
              }
            >
              + Publicar foto
            </button>
          ) : null}
        </div>
        {fotos.length > 0 ? (
          <ul className={styles.gradeFotos}>
            {fotos.map((f) => (
              <li key={f.id}>
                <Link href={`/perfil/${f.autorUid}/fotos/${f.id}`} aria-label="Ver foto">
                  <Foto src={f.fotoUrl} tamanho="media" alt="" loading="lazy" />
                  <SeloCarrossel total={f.totalFotos} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.vazio}>
            {possoPublicar ? "Publique a primeira foto do clube." : "Nenhuma foto ainda."}
          </p>
        )}
        {cursorFotos ? (
          <button type="button" className={styles.botaoSecundario} onClick={() => void maisFotos()}>
            Ver mais fotos
          </button>
        ) : null}
      </section>

      {pagina.descricao || pagina.instagram ? (
        <section className={styles.secao} aria-label="Sobre">
          <h2 className={styles.tituloSecao}>Sobre</h2>
          {pagina.descricao ? <p className={styles.texto}>{pagina.descricao}</p> : null}
          {pagina.instagram ? (
            <a
              href={`https://instagram.com/${pagina.instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.instagram}
            >
              <span className="material-symbols-outlined" aria-hidden>
                photo_camera
              </span>
              @{pagina.instagram}
            </a>
          ) : null}
        </section>
      ) : null}

      {pedindo ? (
        <FolhaConfirmar
          titulo="Solicitar participação"
          texto={`A diretoria do ${pagina.nome} vai analisar seu pedido. Você recebe um aviso só se for aprovado.`}
          confirmar="Enviar solicitação"
          ocupado={ocupado}
          onConfirmar={() => void solicitar()}
          onFechar={() => setPedindo(false)}
        >
          <textarea
            className={styles.textarea}
            value={mensagemPedido}
            maxLength={200}
            placeholder="Conte quem você é (opcional)"
            aria-label="Mensagem para a diretoria"
            onChange={(e) => setMensagemPedido(e.target.value)}
          />
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {confirmarSaida ? (
        <FolhaConfirmar
          titulo="Sair do clube?"
          texto={
            lider
              ? pagina.totalMembros <= 1
                ? "Você é o último membro. Sair exclui o clube e cancela os eventos futuros."
                : "Transfira a liderança antes de sair."
              : `Você deixa de ser membro do ${pagina.nome}. Para voltar, só com novo convite do líder.`
          }
          confirmar="Sair do clube"
          perigo
          ocupado={ocupado}
          onConfirmar={() => void sair()}
          onFechar={() => setConfirmarSaida(false)}
        >
          {erroAcao ? <p className={styles.erro}>{erroAcao}</p> : null}
        </FolhaConfirmar>
      ) : null}
      {denunciar ? (
        <SheetDenuncia
          alvoTipo="motoclube"
          alvoId={pagina.id}
          onFechar={() => setDenunciar(false)}
          onEnviado={(m) => toast.mostrar(m)}
        />
      ) : null}
      <FolhaCompartilhar controle={compartilhar} />
      {toast.elemento}
    </div>
  );
};
