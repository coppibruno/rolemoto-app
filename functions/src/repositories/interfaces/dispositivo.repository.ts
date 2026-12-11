import type {Dispositivo, PlataformaDispositivo} from "../../types/dispositivo";

/**
 * Contrato de persistência de tokens FCM (coleção `dispositivos`).
 * Id do documento = o próprio token.
 */
export interface DispositivoRepository {
  upsert(
    uid: string,
    token: string,
    plataforma?: PlataformaDispositivo,
    sirene?: boolean,
    sireneNativa?: boolean,
  ): Promise<Dispositivo>;
  buscarPorToken(token: string): Promise<Dispositivo | null>;
  listarPorUid(uid: string): Promise<Dispositivo[]>;
  /** Uids com pelo menos um token. Quem não aceitou o push não entra. */
  listarUids(): Promise<string[]>;
  removerPorToken(token: string): Promise<boolean>;
  removerPorUid(uid: string): Promise<void>;
}
