import { ERRO_FORA_DO_SUL, pontoEstaNoSul } from "@/lib/regiao-sul";
import type { AcessoEvento, TipoEvento } from "@/types/evento";
import {
  ENDERECO_MIN,
  INFORMACOES_MAX,
  LINK_INGRESSO_MAX,
  TITULO_MAX,
  TITULO_MIN,
} from "../constants";
import {
  MAX_DURACAO_EVENTO_MS,
  hojeYmdSaoPaulo,
  montarIsoEncerramento,
  montarIsoEvento,
} from "../montar-iso-evento";
import type { ErrosCriarEvento, LocalizacaoForm } from "../types";

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
const HORA_RE = /^\d{2}:\d{2}$/;
const TIPOS: TipoEvento[] = [
  "moto_point",
  "track_day",
  "cafe_pilotos",
  "exposicao_custom",
  "festival",
  "beneficente",
  "festa_clube",
];
const ACESSOS: AcessoEvento[] = ["gratis", "ingresso"];

const urlIngressoValida = (valor: string): boolean => {
  try {
    const url = new URL(valor);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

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

export const validarCriarEvento = (campos: {
  titulo: string;
  tipo: TipoEvento | null;
  local: LocalizacaoForm;
  dataEvento: string;
  horaAbertura: string;
  dataEncerramento: string;
  horaEncerramento: string;
  acesso: AcessoEvento;
  linkIngresso: string;
  photoFile: File | null;
  informacoes: string;
  semanal?: {
    ativo: boolean;
    diaSemana: number | null;
    aPartirDe: string;
  };
  fotoJaExiste?: boolean;
  /** Edição: a abertura só precisa ser futura se mudou. */
  aberturaOriginalIso?: string;
}): ErrosCriarEvento => {
  const erros: ErrosCriarEvento = {};
  const titulo = campos.titulo.trim();

  if (!titulo) erros.titulo = "Informe o nome do evento";
  else if (titulo.length < TITULO_MIN) erros.titulo = "Mínimo 3 caracteres";
  else if (titulo.length > TITULO_MAX) erros.titulo = "Máximo 80 caracteres";

  if (!campos.tipo || !TIPOS.includes(campos.tipo)) {
    erros.tipo = "Selecione o tipo de evento";
  }

  if (campos.local.endereco.trim().length < ENDERECO_MIN) {
    erros.local = "Informe o local do evento";
  } else if (!coordsValidas(campos.local)) {
    erros.local = "Escolha um endereço da lista, use o GPS ou o mapa";
  } else if (!pontoEstaNoSul(campos.local.lat as number, campos.local.lng as number)) {
    erros.local = ERRO_FORA_DO_SUL;
  }

  let aberturaIso = "";
  if (campos.semanal?.ativo) {
    if (campos.semanal.diaSemana === null) {
      erros.diaSemana = "Escolha o dia da semana";
    }
    if (!HORA_RE.test(campos.horaAbertura)) {
      erros.horaAbertura = "Informe o horário de abertura";
    }
    if (!HORA_RE.test(campos.horaEncerramento.trim())) {
      erros.horaEncerramento = "Informe o horário de encerramento";
    } else if (campos.horaAbertura === campos.horaEncerramento.trim()) {
      erros.horaEncerramento = "A abertura e o encerramento não podem ser iguais";
    }
    const aPartirDe = campos.semanal.aPartirDe.trim();
    if (aPartirDe) {
      if (!dataCalendarioValida(aPartirDe)) {
        erros.aPartirDe = "Informe uma data válida";
      } else if (aPartirDe < hojeYmdSaoPaulo()) {
        erros.aPartirDe = "A data não pode estar no passado";
      } else if (
        campos.semanal.diaSemana !== null &&
        new Date(
          Date.UTC(
            Number(aPartirDe.slice(0, 4)),
            Number(aPartirDe.slice(5, 7)) - 1,
            Number(aPartirDe.slice(8, 10)),
          ),
        ).getUTCDay() !== campos.semanal.diaSemana
      ) {
        erros.aPartirDe = "A data precisa cair no dia escolhido";
      }
    }
  } else if (!campos.dataEvento.trim() || !dataCalendarioValida(campos.dataEvento)) {
    erros.dataEvento = "Informe a data do evento";
  } else if (!HORA_RE.test(campos.horaAbertura)) {
    erros.horaAbertura = "Informe o horário de abertura";
  } else {
    aberturaIso = montarIsoEvento(campos.dataEvento, campos.horaAbertura);
    const mantida =
      campos.aberturaOriginalIso !== undefined &&
      Date.parse(aberturaIso) === Date.parse(campos.aberturaOriginalIso);
    if (Number.isNaN(Date.parse(aberturaIso)) || (!mantida && Date.parse(aberturaIso) <= Date.now())) {
      erros.horaAbertura = "A abertura precisa ser no futuro";
    }
  }

  const horaFim = campos.horaEncerramento.trim();
  const dataFim = campos.dataEncerramento.trim() || campos.dataEvento;
  // SPEC 092 AM2: o encerramento é opcional. Sem a hora, a data de encerramento é ignorada
  // (o evento vale até o fim do dia da abertura).
  if (!campos.semanal?.ativo && horaFim) {
    if (!HORA_RE.test(horaFim)) {
      erros.horaEncerramento = "Informe o horário de encerramento";
    } else if (!dataCalendarioValida(dataFim)) {
      erros.dataEncerramento = "Informe a data de encerramento";
    } else if (aberturaIso) {
      const isoFim = montarIsoEncerramento(dataFim, horaFim);
      const delta = Date.parse(isoFim) - Date.parse(aberturaIso);
      if (delta <= 0) {
        erros.horaEncerramento = "O encerramento precisa ser depois da abertura";
      } else if (delta > MAX_DURACAO_EVENTO_MS) {
        erros.dataEncerramento = "O evento pode durar no máximo 7 dias";
      }
    }
  }

  if (!ACESSOS.includes(campos.acesso)) {
    erros.acesso = "Selecione a modalidade de acesso";
  } else if (campos.acesso === "ingresso") {
    const link = campos.linkIngresso.trim();
    if (!link) erros.linkIngresso = "Informe o link da compra do ingresso";
    else if (link.length > LINK_INGRESSO_MAX) {
      erros.linkIngresso = `Máximo ${LINK_INGRESSO_MAX} caracteres`;
    } else if (!urlIngressoValida(link)) {
      erros.linkIngresso = "Informe um link válido (http ou https)";
    }
  }

  if (!campos.photoFile && !campos.fotoJaExiste) {
    erros.foto = "Inclua o flyer ou a foto de capa";
  }

  if (campos.informacoes.trim().length > INFORMACOES_MAX) {
    erros.informacoes = "Máximo 2000 caracteres";
  }

  return erros;
};
