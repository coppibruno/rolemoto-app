import type { MotoclubeUsuario } from "./motoclube";
import type { ItemHistoricoPista, ItemHistoricoRole } from "./historico-pistas";
import type { ConquistaPerfil } from "./conquista";
import type { RoleFixadoResumo } from "./role";
import type { SeloPublico } from "./selo";
import type { Pilotagem, TipoMoto } from "./user";
import type { TipoConta, VinculoPublico } from "./vinculo-mochilinha";
import type { OrganizadorPublico } from "./organizador";
import type { BandeirasPerfil } from "./bandeira";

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
  /** Público: só id e nome. No próprio `/perfil`, também a velocidade. */
  conquistas?: ConquistaPerfil[];
  seguindo: number;
  seguidores: number;
  /** Docs em `userspostfoto` deste uid. */
  totalFotos?: number;
  /** Só no perfil de outra pessoa. Ausente no próprio GET /perfil. */
  seguidoPorMim?: boolean;
  segueVoce?: boolean;
  /** Faixa Rotas: até 12, `dataHoraSaida` desc. */
  rolesFixados?: RoleFixadoResumo[];
  /** SPEC 070. Ausente = piloto. */
  tipoConta?: TipoConta;
  /** SPEC 070 — só vínculos `ativo`. */
  vinculos?: VinculoPublico[];
  /** SPEC 078 — clube ativo (sempre visível). */
  motoclube?: MotoclubeUsuario | null;
  /** SPEC 086 — Grupos em que a pessoa está. */
  grupos?: MotoclubeUsuario[];
  /** SPEC 080 — organizador aprovado: vira a tag "Organizador". */
  organizador?: OrganizadorPublico | null;
  /** Perfil de quem faleceu: "Em memória de", sem seguir nem mensagem. */
  emMemoria?: boolean;
  /** SPEC 090 — estados e países por onde a pessoa rodou com telemetria. */
  bandeiras?: BandeirasPerfil;
};

export type AbaHistoricoPublico = "concluidos" | "comoLider";

export type HistoricoPublico = {
  concluidos: ItemHistoricoPista[];
  comoLider: ItemHistoricoRole[];
  contagens: {
    concluidos: number;
    comoLider: number;
  };
};
