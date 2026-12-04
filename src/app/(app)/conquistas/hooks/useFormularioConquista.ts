"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { ERRO_FORA_DO_SUL, pontoEstaNoSul } from "@/lib/regiao-sul";
import { haversineKm } from "@/lib/telemetria/calcular-metricas";
import type { ConquistaAdmin, ConquistaDados, TipoConquista } from "@/types/conquista";
import {
  DURACAO_MAX_MIN,
  DURACAO_MIN_MIN,
  DURACAO_PADRAO_MIN,
  ERRO_PERTO_DEMAIS,
  NOME_MAX,
  NOME_MIN,
  RAIO_PADRAO_M,
} from "../constants";
import { conquistasService } from "../services/conquistas.service";

const mensagemDe = (e: unknown): string =>
  e instanceof ApiError ? e.message : "Falha ao salvar. Tente de novo.";

export type PontoTrecho = "A" | "B";

type Coord = { lat: number | null; lng: number | null };

const temCoord = (c: Coord): c is { lat: number; lng: number } =>
  c.lat != null && c.lng != null;

export const useFormularioConquista = (
  inicial: ConquistaAdmin | null,
  onSalvo: (item: ConquistaAdmin) => void,
) => {
  const [tipo, setTipo] = useState<TipoConquista>(inicial?.tipo ?? "pino");
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [a, setA] = useState<Coord>({ lat: inicial?.lat ?? null, lng: inicial?.lng ?? null });
  const [b, setB] = useState<Coord>({
    lat: inicial?.latFim ?? null,
    lng: inicial?.lngFim ?? null,
  });
  const [pontoAtivo, setPontoAtivo] = useState<PontoTrecho>("A");
  const [vooId, setVooId] = useState(0);
  const [raioMetros, setRaioMetros] = useState(inicial?.raioMetros ?? RAIO_PADRAO_M);
  const [duracaoMin, setDuracaoMin] = useState(
    inicial?.duracaoMaxSegundos ? Math.round(inicial.duracaoMaxSegundos / 60) : DURACAO_PADRAO_MIN,
  );
  const [erroMapa, setErroMapa] = useState<string | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmandoArquivar, setConfirmandoArquivar] = useState(false);

  const trecho = tipo === "trecho";
  const ativo = trecho && pontoAtivo === "B" ? b : a;

  const atualizarDoMapa = useCallback(
    (novaLat: number, novaLng: number): boolean => {
      if (!pontoEstaNoSul(novaLat, novaLng)) {
        setErroMapa(ERRO_FORA_DO_SUL);
        return false;
      }
      setErroMapa(null);
      if (trecho && pontoAtivo === "B") {
        setB({ lat: novaLat, lng: novaLng });
        return true;
      }
      setA({ lat: novaLat, lng: novaLng });
      // Primeiro toque no A de um trecho novo: o próximo toque já marca o B.
      if (trecho && !temCoord(b)) setPontoAtivo("B");
      return true;
    },
    [trecho, pontoAtivo, b],
  );

  const escolherPonto = (ponto: PontoTrecho) => {
    setPontoAtivo(ponto);
    setVooId((v) => v + 1);
  };

  const nomeLimpo = nome.trim().replace(/\s+/g, " ");
  const nomeValido = nomeLimpo.length >= NOME_MIN && nomeLimpo.length <= NOME_MAX;
  const aValido = temCoord(a) && pontoEstaNoSul(a.lat, a.lng);
  const bValido = temCoord(b) && pontoEstaNoSul(b.lat, b.lng);
  const distanciaKm =
    temCoord(a) && temCoord(b) ? haversineKm(a.lat, a.lng, b.lat, b.lng) : null;
  const pertoDemais = trecho && distanciaKm != null && distanciaKm * 1000 <= 2 * raioMetros;
  const duracaoValida =
    Number.isInteger(duracaoMin) && duracaoMin >= DURACAO_MIN_MIN && duracaoMin <= DURACAO_MAX_MIN;
  const geometriaValida = trecho ? aValido && bValido && !pertoDemais && duracaoValida : aValido;
  const podeSalvar = nomeValido && geometriaValida && !salvando;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!podeSalvar || !temCoord(a)) return;
    setSalvando(true);
    setErroGeral(null);
    const base = { nome: nomeLimpo, lat: a.lat, lng: a.lng, raioMetros };
    const extraTrecho =
      trecho && temCoord(b)
        ? { latFim: b.lat, lngFim: b.lng, duracaoMaxSegundos: duracaoMin * 60 }
        : {};
    try {
      onSalvo(
        inicial
          ? await conquistasService.atualizar(inicial.id, { ...base, ...extraTrecho })
          : await conquistasService.criar({ ...base, tipo, ...extraTrecho } as ConquistaDados),
      );
    } catch (erro) {
      setErroGeral(mensagemDe(erro));
      setSalvando(false);
    }
  };

  const alternarAtiva = async () => {
    if (!inicial) return;
    setSalvando(true);
    setErroGeral(null);
    try {
      onSalvo(await conquistasService.atualizar(inicial.id, { ativa: !inicial.ativa }));
    } catch (erro) {
      setErroGeral(mensagemDe(erro));
      setSalvando(false);
      setConfirmandoArquivar(false);
    }
  };

  const outro = pontoAtivo === "B" ? a : b;

  return {
    editando: inicial !== null,
    ativa: inicial?.ativa ?? true,
    tipo,
    setTipo,
    trecho,
    nome,
    setNome,
    nomeValido,
    lat: ativo.lat,
    lng: ativo.lng,
    vooId,
    pontoAtivo,
    escolherPonto,
    aDefinido: aValido,
    bDefinido: bValido,
    pontoFixo:
      trecho && temCoord(outro)
        ? { lat: outro.lat, lng: outro.lng, rotulo: pontoAtivo === "B" ? "A" : "B" }
        : null,
    distanciaKm,
    erroProximidade: pertoDemais ? ERRO_PERTO_DEMAIS : null,
    duracaoMin,
    setDuracaoMin,
    duracaoValida,
    raioMetros,
    setRaioMetros,
    atualizarDoMapa,
    erroMapa,
    erroGeral,
    salvando,
    podeSalvar,
    salvar,
    confirmandoArquivar,
    pedirArquivar: () => setConfirmandoArquivar(true),
    cancelarArquivar: () => setConfirmandoArquivar(false),
    alternarAtiva,
  };
};
