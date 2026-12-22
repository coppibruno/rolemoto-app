"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { urlAbrirMaps } from "@/lib/maps";
import type {
  CategoriaCatalogo,
  FacilidadeLocal,
  HorarioDiaForm,
  HorarioDiaLocal,
  LocalDetalhe,
  TipoLocal,
} from "@/types/local";
import { pedidoDonoService } from "../../admin/pedidos-dono/pedidos-dono.service";
import { locaisService, type LocalParecido } from "../../locais/services/locais.service";
import { servicosService } from "../../servicos/services/servicos.service";
import { LINK_MAPS_MAX, NOME_MAX, REDIRECT_SUCESSO_MS } from "../constants";
import { horariosPadraoEspecifico } from "../horarios-padrao";
import { useCampoEnderecoLocal } from "./useCampoEnderecoLocal";
import { useFotosFachada } from "./useFotosFachada";
import { validarCriarLocal } from "./validar-criar-local";

const montarHorarios = (dias: HorarioDiaForm[]): HorarioDiaLocal[] =>
  [...dias]
    .sort((a, b) => a.dia - b.dia)
    .map((dia) => ({
      dia: dia.dia,
      fechado: dia.fechado,
      abertura: dia.fechado ? null : dia.abertura,
      fechamento: dia.fechado ? null : dia.fechamento,
    }));

const horariosDoLocal = (local: LocalDetalhe): HorarioDiaForm[] =>
  horariosPadraoEspecifico().map((padrao) => {
    const salvo = local.horarios.find((h) => h.dia === padrao.dia);
    if (!salvo) return padrao;
    return {
      dia: padrao.dia,
      fechado: salvo.fechado,
      abertura: salvo.abertura ?? padrao.abertura,
      fechamento: salvo.fechamento ?? padrao.fechamento,
    };
  });

/**
 * `tipo = servico` (SPEC 075) grava por `POST /servicos` e volta para `/servicos`.
 * `inicial` liga o modo edição (SPEC 091 AP7): `PUT` e volta para o detalhe.
 */
export const useFormularioCriarLocal = (tipo: TipoLocal = "local", inicial?: LocalDetalhe) => {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const endereco = useCampoEnderecoLocal(
    inicial ? { endereco: inicial.endereco, lat: inicial.lat, lng: inicial.lng } : undefined,
  );
  const foto = useFotosFachada(
    inicial ? (inicial.fotosUrls.length > 0 ? inicial.fotosUrls : [inicial.fotoFachadaUrl].filter(Boolean)) : [],
  );

  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [categoria, setCategoria] = useState<CategoriaCatalogo | null>(inicial?.categoria ?? null);
  const [facilidades, setFacilidades] = useState<FacilidadeLocal[]>(inicial?.facilidades ?? []);
  const [aberto24h, setAberto24h] = useState(inicial?.aberto24h ?? true);
  const [horarios, setHorarios] = useState<HorarioDiaForm[]>(() =>
    inicial ? horariosDoLocal(inicial) : horariosPadraoEspecifico(),
  );
  const [erros, setErros] = useState<ReturnType<typeof validarCriarLocal>>({});
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const redirectRef = useRef<number | null>(null);
  /** SPEC 091 AP6 — alerta de local parecido a até 300 m (só na criação). */
  const [duplicados, setDuplicados] = useState<LocalParecido[]>([]);
  const [pedidoEnviadoId, setPedidoEnviadoId] = useState<string | null>(null);
  const ignorarDuplicadosRef = useRef(false);

  useEffect(() => {
    return () => {
      if (redirectRef.current) window.clearTimeout(redirectRef.current);
    };
  }, []);

  const alternarFacilidade = (item: FacilidadeLocal) => {
    setFacilidades((atual) =>
      atual.includes(item) ? atual.filter((v) => v !== item) : [...atual, item],
    );
  };

  const atualizarHorario = (dia: HorarioDiaForm["dia"], patch: Partial<HorarioDiaForm>) => {
    setHorarios((atual) =>
      atual.map((item) => (item.dia === dia ? { ...item, ...patch } : item)),
    );
  };

  /** SPEC 091 AP7 — "Repetir para todos os dias": copia o horário do primeiro dia aberto. */
  const repetirParaTodosOsDias = () => {
    setHorarios((atual) => {
      const modelo = atual.find((d) => !d.fechado);
      if (!modelo) return atual;
      return atual.map((d) => ({
        ...d,
        fechado: false,
        abertura: modelo.abertura,
        fechamento: modelo.fechamento,
      }));
    });
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    await executarSalvar();
  };

  /** "Não é, criar novo": segue a criação ignorando o aviso. */
  const criarMesmoAssim = async () => {
    ignorarDuplicadosRef.current = true;
    setDuplicados([]);
    await executarSalvar();
  };

  /** "É o meu": pede o dono do item que já existe, em vez de criar outro. */
  const pedirDonoDoExistente = async (item: LocalParecido) => {
    setErroGeral(null);
    try {
      await pedidoDonoService.pedir(item.tipo, item.id);
      setPedidoEnviadoId(item.id);
    } catch (erro) {
      setErroGeral(erro instanceof ApiError ? erro.message : "Não deu para enviar o pedido.");
    }
  };

  const executarSalvar = async () => {
    if (salvando) return;
    setSucesso(false);
    setErroGeral(null);
    setSalvando(true);

    try {
      const ponto = await endereco.resolverPontoPendente();
      const errosAtuais = validarCriarLocal({
        nome,
        endereco: ponto.endereco,
        lat: ponto.lat,
        lng: ponto.lng,
        categoria,
        aberto24h,
        horarios,
        fotoErro: foto.fotos.length > 0 ? undefined : foto.erro,
      });
      setErros(errosAtuais);
      if (Object.keys(errosAtuais).length > 0) {
        setSalvando(false);
        window.requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>("[role='alert']")
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
        return;
      }
      if (!firebaseUser || !categoria || ponto.lat == null || ponto.lng == null) {
        setErroGeral("Sessão expirada. Entre de novo para salvar.");
        setSalvando(false);
        return;
      }

      if (!inicial && !ignorarDuplicadosRef.current) {
        const parecidos = await locaisService
          .duplicados(ponto.lat, ponto.lng, tipo)
          .then((r) => r.itens)
          .catch(() => [] as LocalParecido[]);
        if (parecidos.length > 0) {
          setDuplicados(parecidos);
          setSalvando(false);
          return;
        }
      }

      const fotosUrls = await foto.enviar(firebaseUser.uid);

      const linkMaps = urlAbrirMaps({
        lat: ponto.lat,
        lng: ponto.lng,
        endereco: ponto.endereco.trim(),
        nome: nome.trim(),
      }).slice(0, LINK_MAPS_MAX);

      const criar = tipo === "servico" ? servicosService.criar : locaisService.criar;
      const dados = {
        nome: nome.trim().slice(0, NOME_MAX),
        endereco: ponto.endereco.trim(),
        lat: ponto.lat,
        lng: ponto.lng,
        categoria,
        facilidades: tipo === "servico" ? [] : facilidades,
        aberto24h,
        horarios: aberto24h ? [] : montarHorarios(horarios),
        linkMaps,
        fotoFachadaUrl: fotosUrls[0] ?? "",
        fotosUrls,
      };
      const base = tipo === "servico" ? "/servicos" : "/locais";
      if (inicial) {
        const atualizar =
          tipo === "servico" ? servicosService.atualizar : locaisService.atualizar;
        await atualizar(inicial.id, dados);
        setSucesso(true);
        redirectRef.current = window.setTimeout(() => {
          router.push(`${base}/${encodeURIComponent(inicial.id)}`);
        }, REDIRECT_SUCESSO_MS);
        return;
      }
      const criado = await criar(dados);

      setSucesso(true);
      redirectRef.current = window.setTimeout(() => {
        // SPEC 091 AP11: depois de publicar, vai para o item criado, com o próximo passo.
        router.push(`${base}/${encodeURIComponent(criado.id)}?novo=1`);
      }, REDIRECT_SUCESSO_MS);
    } catch (erro) {
      const mensagem =
        erro instanceof ApiError
          ? erro.message
          : tipo === "servico"
            ? "Erro ao salvar o serviço. Tente novamente."
            : "Erro ao salvar o local. Tente novamente.";
      setErroGeral(mensagem);
      setSalvando(false);
    }
  };

  return {
    nome,
    setNome,
    endereco,
    categoria,
    setCategoria,
    facilidades,
    alternarFacilidade,
    aberto24h,
    setAberto24h,
    horarios,
    atualizarHorario,
    repetirParaTodosOsDias,
    duplicados,
    pedidoEnviadoId,
    criarMesmoAssim,
    pedirDonoDoExistente,
    foto,
    erros,
    salvando,
    sucesso,
    erroGeral,
    salvar,
  };
};
