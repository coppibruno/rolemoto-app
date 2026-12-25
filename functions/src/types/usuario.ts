import type {ConquistaPerfil, ConquistaPublica} from "./conquista";
import type {RoleFixadoResumo} from "./role";
import type {SeloPublico} from "./selo";
import type {TipoConta, VinculoPublico} from "./vinculo-mochilinha";
import type {MotoclubeUsuario} from "./motoclube";
import type {Organizador, OrganizadorPublico, PedidoOrganizador} from "./organizador";

export type {TipoConta} from "./vinculo-mochilinha";

export type Pilotagem = "agressiva" | "moderada" | "tranquila";

export type TipoMoto = "trail" | "speed" | "custom" | "naked";

/** Perfil do motociclista — sem tipos do Firebase. */
export interface Usuario {
  uid: string;
  nome: string;
  apelido: string;
  moto: string;
  /** Legado sem campo → null até o próximo save. */
  tipoMoto: TipoMoto | null;
  pilotagem: Pilotagem;
  fotoUrl: string;
  cidade: string;
  garupaFrequente: boolean;
  /** SPEC 070. Ausente (conta antiga) = `piloto`; o repositório sempre preenche. */
  tipoConta?: TipoConta;
  admin: boolean;
  /** SPEC 079 (sirene) — ausente = true. */
  sosSirene?: boolean;
  /** SPEC 084 — push de mensagens do marketplace. Ausente = true. */
  marketplaceMensagens?: boolean;
  /** SPEC 092 AM16 — push de álbum de fotos dos meus eventos. Ausente = true. */
  fotosEventos?: boolean;
  /** Ranking público (km, países, cidades). Ausente = true. */
  aparecerNosRankings?: boolean;
  /** SPEC 076 — ligado só pelo admin. Libera criar rolê com localização ao vivo. */
  verificadoLocalizacaoAoVivo?: boolean;
  verificadoLocalizacaoAoVivoEm?: string | null;
  verificadoLocalizacaoAoVivoPor?: string | null;
  /** SPEC 078 — resumo denormalizado do clube ativo. */
  motoclube?: MotoclubeUsuario | null;
  /** SPEC 086 — resumos dos Grupos em que a pessoa está. */
  grupos?: MotoclubeUsuario[];
  /** SPEC 080 — papel de organizador (pedido, aprovação e permissões). */
  organizador?: Organizador | null;
  /** Conta de quem faleceu: perfil vira homenagem. Só o script `marcar-em-memoria` grava. */
  emMemoria?: boolean;
  locaisVisitadosUnicos: number;
  selos: SeloPublico[];
  /** Pessoas que este uid segue. Doc antigo sem o campo vale 0. */
  seguindo: number;
  /** Pessoas que seguem este uid. Doc antigo sem o campo vale 0. */
  seguidores: number;
  createdAt: string;
}

/** `GET /perfil` — o próprio piloto, com a velocidade das conquistas. */
export type PerfilCliente = Usuario & {
  conquistas: ConquistaPerfil[];
  /** SPEC 090 — estados e países por onde a pessoa rodou com telemetria. */
  bandeiras: PerfilPublico["bandeiras"];
  /** Pontos em que este uid é `locais.donoId`, por nome. Só em `/perfil`. */
  locaisComoDono: {id: string; nome: string; tipo?: "local" | "servico"}[];
  rolesFixados: RoleFixadoResumo[];
  /** Docs em `userspostfoto` deste uid. */
  totalFotos: number;
  /** SPEC 070 — vínculos `ativo` deste uid. */
  vinculos: VinculoPublico[];
  /** @deprecated SPEC 085 — o Mapa é de todos; sempre `true`, só p/ front em cache. */
  mapaLiberado: boolean;
  /** SPEC 084 — `config/marketplace.ativo` ou admin. */
  marketplaceLiberado: boolean;
};

/** DTO público — sem admin, e-mail, ids de local ou dados sensíveis. */
export type PerfilPublico = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  moto: string;
  tipoMoto: TipoMoto | null;
  pilotagem: Pilotagem;
  cidade: string;
  garupaFrequente: boolean;
  selos: SeloPublico[];
  /** Sem velocidade, mesmo quando o uid é o do token. */
  conquistas: ConquistaPublica[];
  seguindo: number;
  seguidores: number;
  seguidoPorMim: boolean;
  segueVoce: boolean;
  rolesFixados: RoleFixadoResumo[];
  /** Docs em `userspostfoto` deste uid. */
  totalFotos: number;
  /** SPEC 070 — ausente no doc = `piloto`. */
  tipoConta: TipoConta;
  /** SPEC 070 — só vínculos `ativo`. */
  vinculos: VinculoPublico[];
  /** SPEC 078 — clube ativo (sempre visível). */
  motoclube: MotoclubeUsuario | null;
  /** SPEC 086 — Grupos (lista menor no perfil). */
  grupos: MotoclubeUsuario[];
  /** SPEC 080 — só organizador aprovado; vira a tag "Organizador". */
  organizador: OrganizadorPublico | null;
  /** Perfil de quem faleceu: "Em memória de". */
  emMemoria: boolean;
  /** SPEC 090 — estados e países por onde a pessoa rodou com telemetria (sem km). */
  bandeiras: {
    estados: Array<{codigo: string; nome: string; pais: string; primeiraVezEm: string}>;
    paises: Array<{codigo: string; nome: string; primeiraVezEm: string}>;
  };
};

export type UsuarioCreate = Omit<
  Usuario,
  | "uid"
  | "createdAt"
  | "locaisVisitadosUnicos"
  | "selos"
  | "seguindo"
  | "seguidores"
  | "sosSirene"
  | "verificadoLocalizacaoAoVivo"
  | "verificadoLocalizacaoAoVivoEm"
  | "verificadoLocalizacaoAoVivoPor"
  | "motoclube"
  | "grupos"
  | "emMemoria"
>;

export type UsuarioUpdate = Partial<Omit<UsuarioCreate, "admin" | "organizador">>;

/**
 * Body de POST /perfil — uid só do token; cidade nasce vazia.
 * Só nome, moto e pilotagem são obrigatórios; o resto completa no perfil.
 */
export type UsuarioPrimeiroAcesso = {
  nome: string;
  apelido: string;
  moto: string;
  tipoMoto: TipoMoto | null;
  pilotagem: Pilotagem;
  fotoUrl: string;
  garupaFrequente: boolean;
  /** SPEC 070 — mochilinha conclui sem moto. */
  tipoConta: TipoConta;
  /** SPEC 080 — só quando `tipoConta = organizador`. */
  pedidoOrganizador: PedidoOrganizador | null;
};

/** Edição autenticada do próprio perfil — moto obrigatória só para piloto. */
export type UsuarioEdicao = {
  nome: string;
  apelido: string;
  fotoUrl: string;
  pilotagem: Pilotagem;
  moto: string;
  tipoMoto: TipoMoto | null;
  garupaFrequente: boolean;
  cidade: string;
  /** SPEC 070 — ausente no body mantém o tipo atual. */
  tipoConta?: TipoConta;
};
