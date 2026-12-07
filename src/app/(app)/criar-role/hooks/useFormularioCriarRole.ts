"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { ERRO_FORA_DO_SUL, pontoEstaNoSul } from "@/lib/regiao-sul";
import { useAuth } from "@/hooks/useAuth";
import type { AcessoRole, Localizacao, RitmoRole, RoleModelo } from "@/types/role";
import {
  DESCRICAO_MAX,
  ENDERECO_MIN,
  HORA_PADRAO,
  REDIRECT_SUCESSO_MS,
  RITMO_PADRAO,
  TITULO_MAX,
  TITULO_MIN,
} from "../constants";
import { montarIsoSaida, ymdSaoPauloDeIso } from "../montar-iso-saida";
import { rolesService } from "../services/roles.service";
import type { ErrosCriarRole, LocalizacaoForm, ModoCriarRole } from "../types";
import { pedirPermissaoERegistrar } from "../../hooks/useRegistroFcm";
import { useCampoLocalizacao } from "./useCampoLocalizacao";
import { useFotoCapa } from "./useFotoCapa";
import { useParadasRole } from "./useParadasRole";

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const HORA_RE = /^\d{2}:\d{2}$/;
const RITMOS: RitmoRole[] = ["tranquila", "moderada", "agressiva"];

const dataCalendarioValida = (ymd: string): boolean => {
  if (!DATA_RE.test(ymd)) return false;
  const [ano, mes, dia] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    dt.getUTCFullYear() === ano &&
    dt.getUTCMonth() === mes - 1 &&
    dt.getUTCDate() === dia
  );
};

const coordsValidas = (campo: LocalizacaoForm): boolean =>
  typeof campo.lat === "number" &&
  Number.isFinite(campo.lat) &&
  typeof campo.lng === "number" &&
  Number.isFinite(campo.lng);

const validar = (campos: {
  titulo: string;
  partida: LocalizacaoForm;
  destino: LocalizacaoForm;
  dataSaida: string;
  horaSaida: string;
  ritmo: RitmoRole;
  descricao: string;
}): ErrosCriarRole => {
  const erros: ErrosCriarRole = {};
  const titulo = campos.titulo.trim();

  if (!titulo) erros.titulo = "Informe o título do rolê";
  else if (titulo.length < TITULO_MIN) erros.titulo = "Mínimo 3 caracteres";
  else if (titulo.length > TITULO_MAX) erros.titulo = "Máximo 80 caracteres";

  if (campos.partida.endereco.trim().length < ENDERECO_MIN) {
    erros.partida = "Informe o ponto de partida";
  } else if (!coordsValidas(campos.partida)) {
    erros.partida = "Escolha um endereço da lista, toque no mapa ou use o GPS";
  } else if (!pontoEstaNoSul(campos.partida.lat as number, campos.partida.lng as number)) {
    erros.partida = ERRO_FORA_DO_SUL;
  }

  if (campos.destino.endereco.trim().length < ENDERECO_MIN) {
    erros.destino = "Informe o destino";
  } else if (!coordsValidas(campos.destino)) {
    erros.destino = "Escolha um endereço da lista ou toque no mapa";
  } else if (!pontoEstaNoSul(campos.destino.lat as number, campos.destino.lng as number)) {
    erros.destino = ERRO_FORA_DO_SUL;
  }

  if (!campos.dataSaida.trim() || !dataCalendarioValida(campos.dataSaida)) {
    erros.dataHora = "Informe a data de partida";
  } else if (!HORA_RE.test(campos.horaSaida)) {
    erros.dataHora = "Informe o horário de partida";
  } else {
    const iso = montarIsoSaida(campos.dataSaida, campos.horaSaida);
    if (Number.isNaN(Date.parse(iso)) || Date.parse(iso) <= Date.now()) {
      erros.dataHora = "A partida precisa ser no futuro";
    }
  }

  if (!RITMOS.includes(campos.ritmo)) {
    erros.ritmo = "Selecione o ritmo da tocada";
  }

  if (campos.descricao.trim().length > DESCRICAO_MAX) {
    erros.descricao = "Máximo 2000 caracteres";
  }

  return erros;
};

export const useFormularioCriarRole = (
  modelo: RoleModelo | null,
  modo: ModoCriarRole,
  destinoInicial?: Localizacao,
) => {
  const router = useRouter();
  const { firebaseUser, usuario } = useAuth();
  const verificado = usuario?.verificadoLocalizacaoAoVivo === true;
  const foto = useFotoCapa();
  const partida = useCampoLocalizacao();
  const destino = useCampoLocalizacao(
    modo === "criar" ? destinoInicial : undefined,
  );
  const paradas = useParadasRole();

  const [titulo, setTitulo] = useState("");
  const [dataSaida, setDataSaida] = useState("");
  const [horaSaida, setHoraSaida] = useState(HORA_PADRAO);
  const [localizacaoAoVivo, setLocalizacaoAoVivo] = useState(false);
  /** SPEC 078 — só o líder do clube marca "Rolê do {sigla}". */
  const clubeLider = usuario?.motoclube?.papel === "lider" ? usuario.motoclube : null;
  const [doClube, setDoClube] = useState(false);
  const [soMembros, setSoMembros] = useState(false);

  useEffect(() => {
    if (modo !== "criar" || !clubeLider) return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("motoclube") === clubeLider.id) setDoClube(true);
  }, [modo, clubeLider]);
  const [ritmo, setRitmo] = useState<RitmoRole>(RITMO_PADRAO);
  const [acesso, setAcesso] = useState<AcessoRole>("aberto");
  const [descricao, setDescricao] = useState("");
  const [erros, setErros] = useState<ErrosCriarRole>({});
  const [publicando, setPublicando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [origemHidratada, setOrigemHidratada] = useState<string | null>(null);
  const redirectRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectRef.current) window.clearTimeout(redirectRef.current);
    };
  }, []);

  useEffect(() => {
    if (!modelo) {
      setOrigemHidratada(null);
      return;
    }
    setTitulo(modelo.titulo);
    setDescricao(modelo.descricao);
    setRitmo(modelo.ritmo);
    setAcesso(modelo.acesso ?? "fechado");
    setHoraSaida(HORA_RE.test(modelo.horaSaida) ? modelo.horaSaida : HORA_PADRAO);
    setDataSaida(
      modo === "editar" ? ymdSaoPauloDeIso(modelo.dataHoraSaida) : "",
    );
    setLocalizacaoAoVivo(modelo.localizacaoAoVivo === true);
    setDoClube(Boolean(modelo.motoclubeId));
    setSoMembros(modelo.soMembros === true);
    partida.preencher(modelo.localSaida);
    destino.preencher(modelo.destinoFinal);
    paradas.preencher(modelo.paradas ?? []);
    foto.usarUrlExistente(modelo.fotoCapaUrl);
    setOrigemHidratada(modelo.roleIdOrigem);
  }, [
    modelo,
    modo,
    partida.preencher,
    destino.preencher,
    paradas.preencher,
    foto.usarUrlExistente,
  ]);

  const publicar = async (e: FormEvent) => {
    e.preventDefault();
    setSucesso(false);
    setErroGeral(null);
    const [partidaResolvida, destinoResolvido] = await Promise.all([
      partida.resolverPontoPendente(),
      destino.resolverPontoPendente(),
    ]);
    const errosAtuais = validar({
      titulo,
      partida: partidaResolvida,
      destino: destinoResolvido,
      dataSaida,
      horaSaida,
      ritmo,
      descricao,
    });
    setErros(errosAtuais);
    if (Object.keys(errosAtuais).length > 0) return;
    if (!firebaseUser) return;

    void pedirPermissaoERegistrar();
    setPublicando(true);
    try {
      const fotoCapaUrl = await foto.enviar(firebaseUser.uid);
      const dados = {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        fotoCapaUrl,
        ritmo,
        dataHoraSaida: montarIsoSaida(dataSaida, horaSaida),
        localizacaoAoVivo: verificado && localizacaoAoVivo,
        ...(clubeLider
          ? {
              motoclubeId: doClube ? clubeLider.id : null,
              soMembros: doClube && soMembros,
            }
          : {}),
        localSaida: {
          lat: partidaResolvida.lat as number,
          lng: partidaResolvida.lng as number,
          endereco: partidaResolvida.endereco.trim(),
          nome: partidaResolvida.nome.trim(),
        },
        paradas: paradas.paradas,
        destinoFinal: {
          lat: destinoResolvido.lat as number,
          lng: destinoResolvido.lng as number,
          endereco: destinoResolvido.endereco.trim(),
          nome: destinoResolvido.nome.trim(),
        },
      };
      if (modo === "editar" && modelo) {
        await rolesService.atualizar(modelo.roleIdOrigem, dados);
      } else {
        await rolesService.criar({ ...dados, acesso });
      }
      setSucesso(true);
      redirectRef.current = window.setTimeout(() => {
        router.push(modo === "editar" ? "/meus-roles" : "/");
      }, REDIRECT_SUCESSO_MS);
    } catch (erro) {
      console.error(erro);
      const mensagem =
        erro instanceof ApiError
          ? erro.message
          : modo === "editar"
            ? "Erro ao salvar o rolê. Tente novamente."
            : "Erro ao publicar o rolê. Tente novamente.";
      setErroGeral(mensagem);
      setPublicando(false);
    }
  };

  return {
    titulo,
    setTitulo,
    partida,
    paradas,
    destino,
    dataSaida,
    setDataSaida,
    horaSaida,
    setHoraSaida,
    localizacaoAoVivo,
    setLocalizacaoAoVivo,
    verificado,
    clubeLider,
    doClube,
    setDoClube,
    soMembros,
    setSoMembros,
    ritmo,
    setRitmo,
    acesso,
    setAcesso,
    descricao,
    setDescricao,
    foto,
    erros,
    publicando,
    sucesso,
    erroGeral,
    hidratando: modelo != null && origemHidratada !== modelo.roleIdOrigem,
    publicar,
  };
};
