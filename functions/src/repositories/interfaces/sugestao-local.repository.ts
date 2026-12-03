import type {Local, LocalCreate, TipoLocal} from "../../types/local";
import type {
  FotoSugestaoGravada,
  StatusSugestaoLocal,
  SugestaoLocal,
  SugestaoLocalNova,
  SugestaoServicoNova,
} from "../../types/sugestao-local";

export interface SugestaoLocalRepository {
  /** Sem `tipo`, traz os dois (SPEC 075). */
  listarPorStatus(status: StatusSugestaoLocal, tipo?: TipoLocal): Promise<SugestaoLocal[]>;
  listarIds(): Promise<string[]>;
  buscarPorId(id: string): Promise<SugestaoLocal | null>;
  /** `false` quando o `placeId` já estava na fila. */
  criar(dados: SugestaoLocalNova): Promise<boolean>;
  /** Sugestão de serviço por um piloto. Devolve o id do documento. */
  criarSugestaoServico(dados: SugestaoServicoNova): Promise<string>;
  gravarFoto(id: string, foto: FotoSugestaoGravada): Promise<void>;
  aprovar(id: string, dados: LocalCreate): Promise<Local>;
  recusar(id: string): Promise<void>;
  lerProximoIndice(): Promise<number>;
  gravarProximoIndice(indice: number): Promise<void>;
}
