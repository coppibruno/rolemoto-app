"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { centavosParaTexto, precoParaCentavos } from "@/lib/marketplace/formato";
import {
  comprimirFoto,
  uploadFotoAnuncio,
  type FotoComprimida,
} from "@/lib/marketplace/fotos";
import type { CidadeAnuncio } from "@/lib/marketplace/localizacao";
import {
  MAX_FOTOS_ANUNCIO,
  type Anuncio,
  type Categoria,
  type Condicao,
  type Documentacao,
  type EnvioAnuncio,
  type FotoAnuncio,
} from "@/types/marketplace";
import { marketplaceService } from "../services/marketplace.service";

export const PASSOS = ["Categoria", "Fotos", "Detalhes", "Preço e local", "Revisar"] as const;
export const MARCA_OUTRA = "outro";

/** Foto já enviada (edição) ou nova, comprimida no aparelho e ainda não enviada. */
export type FotoForm = { chave: string; previa: string; enviada?: FotoAnuncio; nova?: FotoComprimida };

export type EstadoForm = {
  categoria: string;
  subcategoria: string;
  fotos: FotoForm[];
  titulo: string;
  condicao: Condicao | "";
  tamanho: string;
  marcaItem: string;
  marcaId: string;
  marcaNome: string;
  modeloId: string;
  modeloNome: string;
  ano: string;
  km: string;
  cilindrada: string;
  cor: string;
  documentacao: Documentacao | "";
  unicoDono: boolean;
  revisoesConcessionaria: boolean;
  complementoTitulo: string;
  preco: string;
  negociavel: boolean;
  aceitaTroca: boolean;
  enviaBrasil: boolean;
  descricao: string;
  local: CidadeAnuncio | null;
  aceiteTermo: boolean;
};

const VAZIO: EstadoForm = {
  categoria: "",
  subcategoria: "",
  fotos: [],
  titulo: "",
  condicao: "",
  tamanho: "",
  marcaItem: "",
  marcaId: "",
  marcaNome: "",
  modeloId: "",
  modeloNome: "",
  ano: "",
  km: "",
  cilindrada: "",
  cor: "",
  documentacao: "",
  unicoDono: false,
  revisoesConcessionaria: false,
  complementoTitulo: "",
  preco: "",
  negociavel: false,
  aceitaTroca: false,
  enviaBrasil: false,
  descricao: "",
  local: null,
  aceiteTermo: false,
};

const doAnuncio = (a: Anuncio): EstadoForm => {
  const base = a.moto
    ? `${a.moto.marcaNome} ${a.moto.modeloNome} ${a.moto.ano}`.replace(/\s+/g, " ")
    : "";
  return {
    ...VAZIO,
    categoria: a.categoria,
    subcategoria: a.subcategoria,
    fotos: a.fotos.map((f) => ({ chave: f.path, previa: f.url, enviada: f })),
    titulo: a.moto ? "" : a.titulo,
    condicao: a.condicao ?? "",
    tamanho: a.tamanho ?? "",
    marcaItem: a.marcaItem ?? "",
    marcaId: a.moto?.marcaId ?? "",
    marcaNome: a.moto?.marcaNome ?? "",
    modeloId: a.moto?.modeloId ?? "",
    modeloNome: a.moto?.modeloNome ?? "",
    ano: a.moto ? String(a.moto.ano) : "",
    km: a.moto ? String(a.moto.km) : "",
    cilindrada: a.moto?.cilindrada ? String(a.moto.cilindrada) : "",
    cor: a.moto?.cor ?? "",
    documentacao: a.moto?.documentacao ?? "",
    unicoDono: a.moto?.unicoDono ?? false,
    revisoesConcessionaria: a.moto?.revisoesConcessionaria ?? false,
    complementoTitulo: a.moto ? a.titulo.slice(base.length).trim() : "",
    preco: centavosParaTexto(a.preco),
    negociavel: a.negociavel,
    aceitaTroca: a.aceitaTroca,
    enviaBrasil: a.enviaBrasil,
    descricao: a.descricao ?? "",
    local: { cidade: a.cidade, uf: a.uf, lat: a.lat, lng: a.lng },
    aceiteTermo: true,
  };
};

/** Validação por passo (espelha a do servidor; o servidor tem a palavra final). */
export const erroDoPasso = (passo: number, f: EstadoForm, categoria?: Categoria): string | null => {
  const motos = f.categoria === "motos";
  if (passo === 0) {
    if (!f.categoria) return "Escolha a categoria";
    if (!f.subcategoria) return "Escolha a subcategoria";
  }
  if (passo === 1 && f.fotos.length === 0) return "Inclua pelo menos 1 foto";
  if (passo === 2) {
    if (motos) {
      if (!f.marcaId || !f.marcaNome.trim()) return "Escolha a marca da moto";
      if (!f.modeloNome.trim()) return "Escolha ou digite o modelo";
      const ano = Number(f.ano);
      if (!ano || ano < 1950 || ano > new Date().getFullYear() + 1) return "Informe o ano da moto";
      if (f.km.trim() === "" || Number.isNaN(Number(f.km.replace(/\D/g, "")))) {
        return "Informe a quilometragem";
      }
      if (!f.documentacao) return "Informe a situação da documentação";
    } else {
      const titulo = f.titulo.trim();
      if (titulo.length < 5 || titulo.length > 80) return "O título precisa ter de 5 a 80 caracteres";
      if (!f.condicao) return "Informe a condição do item";
      if (categoria && categoria.tamanhos.length > 0 && f.tamanho &&
        !categoria.tamanhos.includes(f.tamanho)) {
        return "Tamanho inválido";
      }
    }
  }
  if (passo === 3) {
    if (!precoParaCentavos(f.preco)) return "Informe o preço";
    if (!f.local) return "Informe a cidade";
  }
  if (passo === 4 && !f.aceiteTermo) return "Aceite o termo de anúncio para publicar";
  return null;
};

export const montarEnvio = (f: EstadoForm, fotos: FotoAnuncio[]): EnvioAnuncio => {
  const motos = f.categoria === "motos";
  const local = f.local ?? { cidade: "", uf: "", lat: 0, lng: 0 };
  return {
    categoria: f.categoria,
    subcategoria: f.subcategoria,
    preco: precoParaCentavos(f.preco) ?? 0,
    negociavel: f.negociavel,
    aceitaTroca: f.aceitaTroca,
    enviaBrasil: f.enviaBrasil,
    descricao: f.descricao.trim() || undefined,
    fotos,
    cidade: local.cidade,
    uf: local.uf,
    lat: local.lat,
    lng: local.lng,
    aceiteTermo: f.aceiteTermo,
    ...(motos
      ? {
          complementoTitulo: f.complementoTitulo.trim(),
          moto: {
            marcaId: f.marcaId,
            marcaNome: f.marcaNome.trim(),
            ...(f.modeloId ? { modeloId: f.modeloId } : {}),
            modeloNome: f.modeloNome.trim(),
            ano: Number(f.ano),
            km: Number(f.km.replace(/\D/g, "")),
            ...(f.cilindrada ? { cilindrada: Number(f.cilindrada) } : {}),
            ...(f.cor.trim() ? { cor: f.cor.trim() } : {}),
            documentacao: f.documentacao as Documentacao,
            unicoDono: f.unicoDono,
            revisoesConcessionaria: f.revisoesConcessionaria,
          },
        }
      : {
          titulo: f.titulo.trim(),
          condicao: f.condicao as Condicao,
          ...(f.tamanho ? { tamanho: f.tamanho } : {}),
          ...(f.marcaItem.trim() ? { marcaItem: f.marcaItem.trim() } : {}),
        }),
  };
};

/** Formulário em passos de criar/editar anúncio (SPEC 084 §6). */
export const useFormAnuncio = (anuncioId: string | null) => {
  const { firebaseUser } = useAuth();
  const [form, setForm] = useState<EstadoForm>(VAZIO);
  const [passo, setPasso] = useState(0);
  const [carregando, setCarregando] = useState(Boolean(anuncioId));
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [concluido, setConcluido] = useState<Anuncio | null>(null);
  const [estadoOriginal, setEstadoOriginal] = useState<Anuncio["estado"] | null>(null);

  useEffect(() => {
    if (!anuncioId) return;
    let vivo = true;
    marketplaceService
      .detalhe(anuncioId)
      .then((d) => {
        if (!vivo) return;
        setForm(doAnuncio(d.anuncio));
        setEstadoOriginal(d.anuncio.estado);
      })
      .catch((e) => vivo && setErro(e instanceof ApiError ? e.message : "Anúncio indisponível"))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [anuncioId]);

  const mudar = useCallback((parcial: Partial<EstadoForm>) => {
    setForm((atual) => ({ ...atual, ...parcial }));
    setErro(null);
  }, []);

  const adicionarFotos = async (arquivos: FileList | File[]) => {
    const lista = Array.from(arquivos).slice(0, MAX_FOTOS_ANUNCIO - form.fotos.length);
    if (lista.length === 0) {
      setErro(`No máximo ${MAX_FOTOS_ANUNCIO} fotos`);
      return;
    }
    setProgresso("Preparando fotos…");
    const novas: FotoForm[] = [];
    for (const arquivo of lista) {
      try {
        const nova = await comprimirFoto(arquivo);
        novas.push({ chave: crypto.randomUUID(), previa: nova.previa, nova });
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não foi possível ler a foto");
      }
    }
    setProgresso(null);
    setForm((atual) => ({ ...atual, fotos: [...atual.fotos, ...novas].slice(0, MAX_FOTOS_ANUNCIO) }));
  };

  const moverFoto = (indice: number, delta: number) =>
    setForm((atual) => {
      const fotos = [...atual.fotos];
      const destino = indice + delta;
      if (destino < 0 || destino >= fotos.length) return atual;
      [fotos[indice], fotos[destino]] = [fotos[destino], fotos[indice]];
      return { ...atual, fotos };
    });

  const removerFoto = (indice: number) =>
    setForm((atual) => ({ ...atual, fotos: atual.fotos.filter((_, i) => i !== indice) }));

  const avancar = (categoria?: Categoria) => {
    const problema = erroDoPasso(passo, form, categoria);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setPasso((p) => Math.min(PASSOS.length - 1, p + 1));
  };

  const voltar = () => {
    setErro(null);
    setPasso((p) => Math.max(0, p - 1));
  };

  const publicar = async (categoria?: Categoria) => {
    for (let p = 0; p < PASSOS.length; p++) {
      const problema = erroDoPasso(p, form, categoria);
      if (problema) {
        setPasso(p);
        setErro(problema);
        return;
      }
    }
    const uid = firebaseUser?.uid;
    if (!uid || enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const fotos: FotoAnuncio[] = [];
      const novas = form.fotos.filter((f) => f.nova).length;
      let enviadas = 0;
      for (const f of form.fotos) {
        if (f.enviada) {
          fotos.push(f.enviada);
          continue;
        }
        if (!f.nova) continue;
        enviadas++;
        setProgresso(`Enviando foto ${enviadas} de ${novas}…`);
        const enviada = await uploadFotoAnuncio(uid, f.nova);
        // Guarda a foto enviada: se o POST falhar, não sobe de novo.
        f.enviada = enviada;
        f.nova = undefined;
        fotos.push(enviada);
      }
      setProgresso("Publicando…");
      const envio = montarEnvio(form, fotos);
      const resposta = anuncioId
        ? await marketplaceService.editar(anuncioId, envio)
        : await marketplaceService.criar(envio);
      setConcluido(resposta.anuncio);
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível publicar. Tente de novo.");
    } finally {
      setEnviando(false);
      setProgresso(null);
    }
  };

  return {
    form,
    mudar,
    passo,
    setPasso,
    avancar,
    voltar,
    erro,
    setErro,
    carregando,
    enviando,
    progresso,
    concluido,
    estadoOriginal,
    adicionarFotos,
    moverFoto,
    removerFoto,
    publicar,
  };
};
