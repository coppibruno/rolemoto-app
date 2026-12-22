/**
 * Contadores diários de evento e de negócio (SPEC 091 AP13, SPEC 092 AM15).
 * Um documento por dia em `{colecao}/{id}/metricas/{yyyy-mm-dd}`, com os tipos
 * como campos numéricos.
 */
export type AlvoContador = {colecao: "eventos" | "locais" | "roles" | "albuns"; id: string};

export type DiaContador = {ymd: string; contagens: Record<string, number>};

export interface ContadorDiarioRepository {
  /**
   * Soma 1 em `tipo` no dia. Com `chaveUnica`, só conta na primeira vez
   * (documento de controle). `true` quando contou.
   */
  registrar(
    alvo: AlvoContador,
    tipo: string,
    ymd: string,
    chaveUnica?: string | null,
  ): Promise<boolean>;
  /** Dias com `ymd >= desdeYmd`, do mais antigo ao mais novo. */
  listar(alvo: AlvoContador, desdeYmd: string): Promise<DiaContador[]>;
}
