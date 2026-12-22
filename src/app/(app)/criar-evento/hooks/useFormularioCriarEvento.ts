"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { temPermissao } from "@/lib/organizador";
import { clubeLideradoDe } from "@/lib/permissao-evento";
import type {
  AcessoEvento,
  AtracaoEvento,
  EventoDetalhe,
  ParticipacaoEvento,
  TipoEvento,
} from "@/types/evento";
import { opcoesParticipacao } from "../components/SeletorParticipacao";
import type { SerieEvento } from "@/types/serie-evento";
import { seriesEventoService } from "@/app/(app)/series-evento/services/series-evento.service";
import { ACESSO_PADRAO, HORA_PADRAO, REDIRECT_SUCESSO_MS } from "../constants";
import { horaSaoPaulo, ymdSaoPaulo } from "../datas-sao-paulo";
import { montarIsoEncerramento, montarIsoEvento } from "../montar-iso-evento";
import { eventosService } from "../services/eventos.service";
import type { ErrosCriarEvento } from "../types";
import type { CupomEventoForm } from "../components/CampoCupomEvento";
import { useCampoLocalEvento } from "./useCampoLocalEvento";
import { useFotoFlyer } from "./useFotoFlyer";
import { useLerFlyer } from "./useLerFlyer";
import type { RascunhoFlyer } from "../services/eventos.service";
import { validarCriarEvento } from "./validar-criar-evento";

const tipoDoForm = (tipo: SerieEvento["tipo"] | undefined): TipoEvento | null => {
  if (
    tipo === "moto_point" ||
    tipo === "track_day" ||
    tipo === "cafe_pilotos" ||
    tipo === "exposicao_custom" ||
    tipo === "festival" ||
    tipo === "beneficente" ||
    tipo === "festa_clube"
  ) {
    return tipo;
  }
  return tipo ? "moto_point" : null;
};

export const useFormularioCriarEvento = (
  serieInicial?: SerieEvento,
  eventoInicial?: EventoDetalhe,
) => {
  const router = useRouter();
  const { firebaseUser, usuario } = useAuth();
  const admin = usuario?.admin === true;
  const clubeDoLider = clubeLideradoDe(usuario);
  // SPEC 092 AM3: líder com `criarEvento` escolhe entre o clube e evento aberto.
  const liderPodeAberto = Boolean(clubeDoLider) && !admin && temPermissao(usuario, "criarEvento");
  const editandoEvento = Boolean(eventoInicial);
  const editando = Boolean(serieInicial) || editandoEvento;
  const origem = serieInicial ?? eventoInicial;
  const foto = useFotoFlyer(origem?.fotoCapaUrl ?? "", firebaseUser?.uid);
  const local = useCampoLocalEvento(
    origem
      ? {
          endereco: origem.local.endereco,
          lat: origem.local.lat,
          lng: origem.local.lng,
          nome: origem.local.nome,
        }
      : undefined,
  );

  const [titulo, setTitulo] = useState(origem?.titulo ?? "");
  const [tipo, setTipo] = useState<TipoEvento | null>(tipoDoForm(origem?.tipo));
  const [todaSemana, setTodaSemana] = useState(Boolean(serieInicial));
  // SPEC 091 AM14: `/criar-evento?semanal=1` já abre em "toda semana".
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("semanal") === "1") setTodaSemana(true);
  }, []);
  const [diaSemana, setDiaSemana] = useState<number | null>(serieInicial?.diaSemana ?? null);
  const [aPartirDe, setAPartirDe] = useState(serieInicial?.aPartirDe ?? "");
  const [dataEvento, setDataEvento] = useState(
    eventoInicial ? (eventoInicial.ocorrenciaYmd ?? ymdSaoPaulo(eventoInicial.dataHoraAbertura)) : "",
  );
  const [horaAbertura, setHoraAbertura] = useState(
    serieInicial?.horaAbertura ??
      (eventoInicial ? horaSaoPaulo(eventoInicial.dataHoraAbertura) : HORA_PADRAO),
  );
  const [dataEncerramento, setDataEncerramento] = useState(
    eventoInicial?.dataHoraEncerramento ? ymdSaoPaulo(eventoInicial.dataHoraEncerramento) : "",
  );
  const [horaEncerramento, setHoraEncerramento] = useState(
    serieInicial?.horaEncerramento ??
      (eventoInicial?.dataHoraEncerramento ? horaSaoPaulo(eventoInicial.dataHoraEncerramento) : ""),
  );
  const [acesso, setAcesso] = useState<AcessoEvento>(origem?.acesso ?? ACESSO_PADRAO);
  const [linkIngresso, setLinkIngresso] = useState(origem?.linkIngresso ?? "");
  const [atracoes, setAtracoes] = useState<AtracaoEvento[]>(origem?.atracoes ?? []);
  const [informacoes, setInformacoes] = useState(origem?.informacoes ?? "");
  const [pontoOficialId, setPontoOficialId] = useState<string | null>(
    origem?.localId ?? null,
  );
  const [cupomEvento, setCupomEvento] = useState<CupomEventoForm>(eventoInicial?.cupomConfig ?? null);
  const [motoclubeId, setMotoclubeId] = useState<string | null>(
    origem ? (origem.motoclubeId ?? null) : admin ? null : (clubeDoLider?.id ?? null),
  );
  const [participacaoEscolhida, setParticipacao] = useState<ParticipacaoEvento>(
    origem?.participacao ?? "aberto",
  );
  // Trocar o clube pode invalidar o modo (ex.: "Fechado" só existe sem clube).
  const participacao = opcoesParticipacao(Boolean(motoclubeId)).includes(participacaoEscolhida)
    ? participacaoEscolhida
    : "aberto";
  const acessoEfetivo: AcessoEvento = participacao === "aberto" ? acesso : "gratis";
  const [erros, setErros] = useState<ErrosCriarEvento>({});
  const [publicando, setPublicando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const redirectRef = useRef<number | null>(null);

  const aoMudarDataInicio = (valor: string) => {
    setDataEvento(valor);
    setDataEncerramento((atual) => {
      if (!atual || atual < valor) return valor;
      return atual;
    });
  };

  useEffect(() => {
    return () => {
      if (redirectRef.current) window.clearTimeout(redirectRef.current);
    };
  }, []);

  // SPEC 091 AP10 — leitura do flyer: preenche só o que está vazio, nada é publicado.
  const atualRef = useRef({
    titulo, tipo, todaSemana, dataEvento, horaEncerramento, linkIngresso, enderecoVazio: true,
  });
  useEffect(() => {
    atualRef.current = {
      titulo, tipo, todaSemana, dataEvento, horaEncerramento, linkIngresso,
      enderecoVazio: local.valor.lat == null && !local.valor.endereco.trim(),
    };
  });

  const aplicarRascunho = (r: RascunhoFlyer): string[] => {
    const a = atualRef.current;
    const preenchidos: string[] = [];
    const marcar = (campo: string, valor: string, rotulo: string) => {
      lerFlyer.lembrarPreenchido(campo, valor);
      if (!preenchidos.includes(rotulo)) preenchidos.push(rotulo);
    };
    if (r.titulo && !a.titulo.trim()) {
      setTitulo(r.titulo);
      marcar("titulo", r.titulo, "Nome");
    }
    if (r.abertura && !a.todaSemana && !a.dataEvento) {
      const dia = ymdSaoPaulo(r.abertura);
      const hora = horaSaoPaulo(r.abertura);
      setDataEvento(dia);
      setHoraAbertura(hora);
      setDataEncerramento((atual) => atual || dia);
      marcar("dataEvento", dia, "Data e hora");
      marcar("horaAbertura", hora, "Data e hora");
    }
    if (r.encerramento && !a.todaSemana && !a.horaEncerramento) {
      setDataEncerramento(ymdSaoPaulo(r.encerramento));
      setHoraEncerramento(horaSaoPaulo(r.encerramento));
      marcar("horaEncerramento", horaSaoPaulo(r.encerramento), "Encerramento");
    }
    if (r.tipo && !a.tipo) {
      setTipo(r.tipo);
      marcar("tipo", r.tipo, "Tipo");
    }
    if (r.acesso) {
      setAcesso(r.acesso);
      marcar("acesso", r.acesso, "Acesso");
    }
    if (r.linkIngresso && !a.linkIngresso) {
      setLinkIngresso(r.linkIngresso);
      marcar("linkIngresso", r.linkIngresso, "Link do ingresso");
    }
    const lugar = [r.lugar, r.cidade].filter(Boolean).join(", ");
    if (lugar && a.enderecoVazio) {
      // Só o texto da busca: a coordenada vem da sugestão que a pessoa confirmar.
      local.aoDigitar(lugar);
      preenchidos.push("Endereço (escolha na lista)");
    }
    return preenchidos;
  };

  const lerFlyer = useLerFlyer({ subir: foto.subirArquivo, aplicar: aplicarRascunho });

  const selecionarFlyer = (file: File | undefined) => {
    const aceito = foto.aoSelecionarArquivo(file);
    if (aceito && !editando) lerFlyer.ler(aceito);
  };

  const removerFlyer = () => {
    foto.remover();
    lerFlyer.limpar();
  };

  const alternarAtracao = (valor: AtracaoEvento) => {
    setAtracoes((atuais) =>
      atuais.includes(valor)
        ? atuais.filter((item) => item !== valor)
        : [...atuais, valor],
    );
  };

  const publicar = async (e: FormEvent) => {
    e.preventDefault();
    if (publicando) return;
    setSucesso(false);
    setErroGeral(null);
    setPublicando(true);

    try {
      const localResolvido = await local.resolverPontoPendente();
      const errosAtuais = validarCriarEvento({
        titulo,
        tipo,
        local: localResolvido,
        dataEvento,
        horaAbertura,
        dataEncerramento,
        horaEncerramento,
        acesso: acessoEfetivo,
        linkIngresso,
        photoFile: foto.arquivo,
        informacoes,
        fotoJaExiste: Boolean(foto.previewUrl),
        aberturaOriginalIso: eventoInicial?.dataHoraAbertura,
        semanal: todaSemana
          ? { ativo: true, diaSemana, aPartirDe }
          : undefined,
      });
      setErros(errosAtuais);
      if (Object.keys(errosAtuais).length > 0) {
        setPublicando(false);
        window.requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>("[role='alert']")
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
        return;
      }
      if (!firebaseUser || !tipo || (todaSemana && diaSemana === null)) {
        setErroGeral("Sessão expirada. Entre de novo para publicar.");
        setPublicando(false);
        return;
      }

      const fotoCapaUrl = await foto.enviar(firebaseUser.uid, origem?.fotoCapaUrl ?? "");
      const localPayload = {
        lat: localResolvido.lat as number,
        lng: localResolvido.lng as number,
        endereco: localResolvido.endereco.trim(),
        nome: localResolvido.nome.trim(),
      };

      if (todaSemana && diaSemana !== null) {
        const payload = {
          titulo: titulo.trim(),
          tipo,
          local: localPayload,
          localId: pontoOficialId,
          diaSemana,
          horaAbertura,
          horaEncerramento: horaEncerramento.trim(),
          aPartirDe: aPartirDe.trim() || null,
          acesso: acessoEfetivo,
          linkIngresso: acessoEfetivo === "ingresso" ? linkIngresso.trim() : null,
          atracoes,
          fotoCapaUrl,
          informacoes: informacoes.trim(),
          motoclubeId: admin || liderPodeAberto ? motoclubeId : (clubeDoLider?.id ?? null),
          participacao,
        };
        if (serieInicial) {
          await seriesEventoService.atualizar(serieInicial.id, payload);
          router.push(`/series-evento/${serieInicial.id}`);
        } else {
          const criada = await seriesEventoService.criar(payload);
          router.push(`/series-evento/${criada.serie.id}?novo=1`);
        }
        return;
      }

      if (eventoInicial) {
        await eventosService.atualizar(eventoInicial.id, {
          titulo: titulo.trim(),
          tipo,
          local: localPayload,
          dataHoraAbertura: montarIsoEvento(dataEvento, horaAbertura),
          dataHoraEncerramento: horaEncerramento.trim()
            ? montarIsoEncerramento(dataEncerramento.trim() || dataEvento, horaEncerramento)
            : null,
          acesso: acessoEfetivo,
          linkIngresso: acessoEfetivo === "ingresso" ? linkIngresso.trim() : null,
          atracoes,
          fotoCapaUrl,
          informacoes: informacoes.trim(),
          localId: pontoOficialId,
          cupomEvento: cupomEvento && pontoOficialId ? cupomEvento : null,
          participacao,
        });
        router.push(`/eventos/${eventoInicial.id}`);
        return;
      }

      const criado = await eventosService.criar({
        titulo: titulo.trim(),
        tipo,
        local: localPayload,
        dataHoraAbertura: montarIsoEvento(dataEvento, horaAbertura),
        dataHoraEncerramento: horaEncerramento.trim()
          ? montarIsoEncerramento(
              dataEncerramento.trim() || dataEvento,
              horaEncerramento,
            )
          : null,
        acesso: acessoEfetivo,
        linkIngresso: acessoEfetivo === "ingresso" ? linkIngresso.trim() : null,
        atracoes,
        fotoCapaUrl,
        informacoes: informacoes.trim(),
        localId: pontoOficialId,
        ...(cupomEvento && pontoOficialId ? { cupomEvento } : {}),
        motoclubeId: admin || liderPodeAberto ? motoclubeId : (clubeDoLider?.id ?? null),
        participacao,
      });
      lerFlyer.medir({
        titulo: titulo.trim(),
        dataEvento,
        horaAbertura,
        horaEncerramento: horaEncerramento.trim(),
        tipo: tipo ?? "",
        acesso: acessoEfetivo,
        linkIngresso: linkIngresso.trim(),
      });
      setSucesso(true);
      redirectRef.current = window.setTimeout(() => {
        // SPEC 091 AP11: vai para o evento, com a folha "Evento no ar!".
        router.push(`/eventos/${encodeURIComponent(criado.id)}?novo=1`);
      }, REDIRECT_SUCESSO_MS);
    } catch (erro) {
      console.error(erro);
      const mensagem =
        erro instanceof ApiError
          ? erro.message
          : "Erro ao publicar o evento. Tente novamente.";
      setErroGeral(mensagem);
      setPublicando(false);
    }
  };

  return {
    titulo,
    setTitulo,
    tipo,
    setTipo,
    local,
    todaSemana,
    setTodaSemana,
    diaSemana,
    setDiaSemana,
    aPartirDe,
    setAPartirDe,
    editando,
    dataEvento,
    setDataEvento: aoMudarDataInicio,
    dataEncerramento,
    setDataEncerramento,
    horaAbertura,
    setHoraAbertura,
    horaEncerramento,
    setHoraEncerramento,
    acesso,
    setAcesso,
    linkIngresso,
    setLinkIngresso,
    atracoes,
    alternarAtracao,
    informacoes,
    setInformacoes,
    foto,
    pontoOficialId,
    setPontoOficialId,
    cupomEvento,
    setCupomEvento,
    admin,
    clubeDoLider,
    lerFlyer,
    selecionarFlyer,
    removerFlyer,
    liderPodeAberto,
    motoclubeId,
    setMotoclubeId,
    participacao,
    setParticipacao,
    erros,
    publicando,
    sucesso,
    erroGeral,
    publicar,
  };
};
