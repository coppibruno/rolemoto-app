/** SPEC 090 — bandeiras de estados e países (sem km: ver Q11). */
export type BandeiraEstado = {
  codigo: string;
  nome: string;
  pais: string;
  primeiraVezEm: string;
};

export type BandeiraPais = {
  codigo: string;
  nome: string;
  primeiraVezEm: string;
};

export type BandeirasPerfil = {
  estados: BandeiraEstado[];
  paises: BandeiraPais[];
};

/** `bandeirasNovas` do `POST /telemetria`. */
export type BandeiraNova = {
  tipo: "estado" | "pais";
  codigo: string;
  nome: string;
  pais: string;
};
