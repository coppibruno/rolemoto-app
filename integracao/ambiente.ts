/**
 * Helpers da bateria de integração (SPECs 070–075).
 *
 * Tudo roda contra os emuladores do projeto `demo-rolemoto` definidos em
 * `firebase.integracao.json` (portas próprias, nada de produção).
 */
export const PROJETO = process.env.GCLOUD_PROJECT ?? "demo-rolemoto";
export const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9109";
export const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8181";
export const API = process.env.INTEGRACAO_API_URL ?? `http://127.0.0.1:5011/${PROJETO}/us-central1/api`;

if (!PROJETO.startsWith("demo-")) {
  throw new Error(`Integração só roda em projeto demo-*, recebeu ${PROJETO}`);
}

export type Usuario = { uid: string; token: string; nome: string };

let seq = 0;
const sufixo = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Cria conta no Auth emulator e devolve uid + idToken. */
export const criarConta = async (nome: string): Promise<Usuario> => {
  const email = `${nome.toLowerCase().replace(/\W/g, "")}-${sufixo()}@teste.local`;
  const r = await fetch(
    `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "senha-123456", returnSecureToken: true }),
    },
  );
  if (!r.ok) throw new Error(`signUp falhou: ${r.status} ${await r.text()}`);
  const j = (await r.json()) as { localId: string; idToken: string };
  return { uid: j.localId, token: j.idToken, nome };
};

export type Resposta<T = any> = { status: number; body: T };

export const api = async <T = any>(
  quem: Usuario | null,
  metodo: string,
  caminho: string,
  corpo?: unknown,
): Promise<Resposta<T>> => {
  const headers: Record<string, string> = {};
  if (quem) headers.Authorization = `Bearer ${quem.token}`;
  if (corpo !== undefined) headers["Content-Type"] = "application/json";
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  let body: any = texto;
  try {
    body = texto ? JSON.parse(texto) : null;
  } catch {
    /* corpo não-JSON */
  }
  return { status: r.status, body };
};

/** Piloto com perfil completo (POST /perfil). */
export const criarPiloto = async (nome: string): Promise<Usuario> => {
  const u = await criarConta(nome);
  const r = await api(u, "POST", "/perfil", {
    nome,
    moto: "Honda CB 500X",
    tipoMoto: "trail",
    pilotagem: "moderada",
  });
  if (r.status >= 300) throw new Error(`perfil de ${nome}: ${r.status} ${JSON.stringify(r.body)}`);
  return u;
};

// ---------- Firestore emulator (REST, com bypass das rules) ----------

const valorFs = (v: unknown): any => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valorFs) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, valorFs(x)])) } };
};

const lerFs = (v: any): any => {
  if (!v) return undefined;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("stringValue" in v) return v.stringValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(lerFs);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, lerFs(x)]));
  return undefined;
};

const docsUrl = `http://${FIRESTORE_HOST}/v1/projects/${PROJETO}/databases/(default)/documents`;
const OWNER = { Authorization: "Bearer owner", "Content-Type": "application/json" };

/** Grava (merge dos campos dados) um documento direto no emulador. */
export const gravarDoc = async (caminho: string, dados: Record<string, unknown>) => {
  const mask = Object.keys(dados).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const r = await fetch(`${docsUrl}/${caminho}?${mask}`, {
    method: "PATCH",
    headers: OWNER,
    body: JSON.stringify({ fields: valorFs(dados).mapValue.fields }),
  });
  if (!r.ok) throw new Error(`gravarDoc ${caminho}: ${r.status} ${await r.text()}`);
};

export const lerDoc = async (caminho: string): Promise<Record<string, any> | null> => {
  const r = await fetch(`${docsUrl}/${caminho}`, { headers: OWNER });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`lerDoc ${caminho}: ${r.status}`);
  const j = await r.json();
  return lerFs({ mapValue: { fields: j.fields ?? {} } });
};

/** Lista documentos de uma coleção (até 300) com filtro simples opcional. */
export const listarColecao = async (
  colecao: string,
  filtro?: { campo: string; igual: unknown },
): Promise<Record<string, any>[]> => {
  const consulta: any = { from: [{ collectionId: colecao }], limit: 300 };
  if (filtro) {
    consulta.where = {
      fieldFilter: { field: { fieldPath: filtro.campo }, op: "EQUAL", value: valorFs(filtro.igual) },
    };
  }
  const r = await fetch(`${docsUrl}:runQuery`, {
    method: "POST",
    headers: OWNER,
    body: JSON.stringify({ structuredQuery: consulta }),
  });
  if (!r.ok) throw new Error(`listarColecao ${colecao}: ${r.status} ${await r.text()}`);
  const linhas = (await r.json()) as any[];
  return linhas
    .filter((l) => l.document)
    .map((l) => ({ id: l.document.name.split("/").pop(), ...lerFs({ mapValue: { fields: l.document.fields ?? {} } }) }));
};

export const tornarAdmin = (u: Usuario) => gravarDoc(`users/${u.uid}`, { admin: true });

// ---------- Rolês ----------

const curitiba = { lat: -25.4284, lng: -49.2733, endereco: "Praça Tiradentes, Curitiba" };
const morretes = { lat: -25.4767, lng: -48.8345, endereco: "Centro, Morretes" };

/** Cria um rolê saindo daqui a `minutos` (padrão 10 min → já está ao vivo). */
export const criarRole = async (
  lider: Usuario,
  extra: Record<string, unknown> = {},
  minutos = 10,
): Promise<string> => {
  const r = await api(lider, "POST", "/roles", {
    titulo: `Rolê integração ${sufixo()}`,
    descricao: "Criado pela bateria de integração",
    ritmo: "moderada",
    dataHoraSaida: new Date(Date.now() + minutos * 60_000).toISOString(),
    localSaida: curitiba,
    destinoFinal: morretes,
    paradas: [],
    ...extra,
  });
  if (r.status >= 300) throw new Error(`criarRole: ${r.status} ${JSON.stringify(r.body)}`);
  const id = r.body?.id ?? r.body?.role?.id;
  if (!id) throw new Error(`criarRole sem id: ${JSON.stringify(r.body)}`);
  return id;
};

/** Participante pede vaga e o líder aprova (rolê aberto já entra aceito). */
export const entrarNoRole = async (lider: Usuario, roleId: string, piloto: Usuario) => {
  const pedido = await api(piloto, "POST", `/roles/${roleId}/participacao`, {});
  if (pedido.status >= 300) throw new Error(`participacao: ${pedido.status} ${JSON.stringify(pedido.body)}`);
  if (pedido.body?.aceito === true) return;
  const aprova = await api(lider, "PATCH", `/aprovacoes/${pedido.body.id}`, { decisao: "aceitar" });
  if (aprova.status >= 300) throw new Error(`aprovar: ${aprova.status} ${JSON.stringify(aprova.body)}`);
};

export const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
