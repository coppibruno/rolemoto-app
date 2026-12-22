import type { MotoclubeUsuario } from "./motoclube";
import type { ConquistaPerfil } from "./conquista";
import type { BandeirasPerfil } from "./bandeira";
import type { RoleFixadoResumo } from "./role";
import type { SeloPublico } from "./selo";
import type { TipoConta, VinculoPublico } from "./vinculo-mochilinha";
import type { Organizador, PermissaoOrganizador } from "./organizador";

export type { TipoConta } from "./vinculo-mochilinha";

export type Pilotagem = "agressiva" | "moderada" | "tranquila";

export type TipoMoto = "trail" | "speed" | "custom" | "naked";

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
  /** SPEC 070. Ausente (conta antiga) = `piloto`. */
  tipoConta?: TipoConta;
  /** SPEC 070 — `GET /perfil`: vínculos `ativo` desta conta. */
  vinculos?: VinculoPublico[];
  /** SPEC 078 — clube ativo (sempre visível). */
  motoclube?: MotoclubeUsuario | null;
  /** SPEC 086 — Grupos em que a pessoa está. */
  grupos?: MotoclubeUsuario[];
  admin: boolean;
  /** @deprecated SPEC 085 — o Mapa é de todos; sem uso no front. */
  mapaLiberado?: boolean;
  /** SPEC 084 — `config/marketplace.ativo` ou admin. */
  marketplaceLiberado?: boolean;
  /** SPEC 084 — push de mensagens do marketplace. Ausente = ligado. */
  marketplaceMensagens?: boolean;
  /** SPEC 092 AM16 — push de álbum de fotos dos meus eventos. Ausente = ligado. */
  fotosEventos?: boolean;
  aparecerNosRankings?: boolean;
  /** SPEC 079 (sirene) — ausente = true. */
  sosSirene?: boolean;
  /** SPEC 080 — pedido, aprovação e permissões de organizador. */
  organizador?: Organizador | null;
  /** SPEC 076 — só o admin liga. Libera criar rolê com localização ao vivo. */
  verificadoLocalizacaoAoVivo?: boolean;
  selos: SeloPublico[];
  /** `GET /perfil` — com a velocidade de cada conquista. */
  conquistas?: ConquistaPerfil[];
  /** SPEC 090 — `GET /perfil`: bandeiras de estados e países. */
  bandeiras?: BandeirasPerfil;
  seguindo: number;
  seguidores: number;
  /** Docs em `userspostfoto` deste uid. */
  totalFotos?: number;
  createdAt: string;
  /** `GET /perfil` — pontos em que esta conta cuida do balcão. */
  locaisComoDono?: { id: string; nome: string; tipo?: "local" | "servico" }[];
  /** `GET /perfil` — os rolês que esta conta fixou. */
  rolesFixados?: RoleFixadoResumo[];
}

export type UsuarioForm = Omit<
  Usuario,
  | "uid"
  | "createdAt"
  | "admin"
  | "selos"
  | "conquistas"
  | "seguindo"
  | "seguidores"
  | "locaisComoDono"
  | "rolesFixados"
  | "tipoConta"
  | "vinculos"
  | "motoclube"
  | "organizador"
>;

export type ErrosPrimeiroAcesso = {
  nome?: string;
  empresa?: string;
  instagram?: string;
  moto?: string;
  foto?: string;
  pilotagem?: string;
  codigoAfiliado?: string;
};

/** Body do POST /perfil — apelido, tipo, garupa e cidade completam depois no perfil. */
export type UsuarioPrimeiroAcesso = {
  nome: string;
  moto: string;
  pilotagem: Pilotagem;
  fotoUrl: string;
  /** SPEC 070 — mochilinha conclui sem moto. Ausente = piloto. */
  tipoConta?: TipoConta;
  /** Link de afiliado guardado na página `/i/{codigo}`. */
  codigoAfiliado?: string;
  /** SPEC 080 — só para `tipoConta = organizador`. */
  empresa?: string;
  instagram?: string;
  /** SPEC 091 AP5 — o que a pessoa quer publicar (ex.: `["fotografo"]`). */
  permissoes?: PermissaoOrganizador[];
  /** Caixa "Mostrar no meu perfil" (ligada por padrão). */
  instagramPublico?: boolean;
};

/** Payload de edição de perfil. */
export type UsuarioEdicao = {
  nome: string;
  apelido: string;
  fotoUrl: string;
  pilotagem: Pilotagem;
  moto: string;
  tipoMoto: TipoMoto | null;
  garupaFrequente: boolean;
  cidade: string;
  /** SPEC 070 — enviar só para trocar o tipo de conta. */
  tipoConta?: TipoConta;
};
