export type PlataformaDispositivo = "web" | "android" | "ios";

export type Dispositivo = {
  token: string;
  uid: string;
  plataforma: PlataformaDispositivo;
  sirene?: boolean;
  createdAt: string;
  updatedAt: string;
};
