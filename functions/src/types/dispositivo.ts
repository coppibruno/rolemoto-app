/** Token FCM de um aparelho. Datas em ISO. */
export type PlataformaDispositivo = "web" | "android" | "ios";

export const PLATAFORMAS_DISPOSITIVO: readonly PlataformaDispositivo[] = [
  "web",
  "android",
  "ios",
];

export const ehPlataformaDispositivo = (
  value: unknown,
): value is PlataformaDispositivo =>
  typeof value === "string" &&
  (PLATAFORMAS_DISPOSITIVO as readonly string[]).includes(value);

export type Dispositivo = {
  token: string;
  uid: string;
  plataforma: PlataformaDispositivo;
  /** SPEC 079 — o app tem o canal `sos_alerta` (Android) ou `sirene.caf` (iOS). Ausente = false. */
  sirene?: boolean;
  /** O app tem o serviço nativo que toca a sirene como alarme: o SOS vai só com dados. */
  sireneNativa?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DispositivoCreate = {
  token: string;
  /** Default `"web"` se omitido — docs antigos sem campo continuam válidos. */
  plataforma?: PlataformaDispositivo;
};
