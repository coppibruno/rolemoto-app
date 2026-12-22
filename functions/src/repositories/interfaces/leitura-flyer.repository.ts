/**
 * Contagem diária de leituras de flyer por pessoa
 * (`leiturasFlyer/{uid}_{yyyy-mm-dd}`, SPEC 091 AP10).
 */
export interface LeituraFlyerRepository {
  usadasNoDia(uid: string, ymd: string): Promise<number>;
  /** Soma 1 de forma atômica e devolve o total do dia. */
  registrar(uid: string, ymd: string): Promise<number>;
}
