import type {EstadoCalculo} from "../../lib/calcular-metricas-telemetria";
import type {
  TelemetriaSessao,
  TelemetriaSessaoNovo,
} from "../../types/telemetria-sessao";

export type TelemetriaSessaoInterna = TelemetriaSessao & {
  tokenHash: string;
  velocidadesRecentesKmh: number[];
  /** SPEC 072. */
  roleId: string | null;
  /** SPEC 072: ms do último repasse ao comboio (limita a 1 por intervalo). */
  comboioEnviadoEm: number | null;
};

export interface TelemetriaSessaoRepository {
  criar(dados: TelemetriaSessaoNovo): Promise<TelemetriaSessao>;
  buscarPorId(id: string): Promise<TelemetriaSessaoInterna | null>;
  aplicarPontoTransacao(
    id: string,
    tokenHash: string,
    aplicar: (estado: EstadoCalculo) => EstadoCalculo,
  ): Promise<boolean>;
  /** SPEC 072: marca o repasse do ponto ao comboio. */
  marcarComboioEnviado(id: string, ms: number): Promise<void>;
  excluir(id: string): Promise<void>;
  excluirPorUsuario(usuarioId: string): Promise<void>;
}
