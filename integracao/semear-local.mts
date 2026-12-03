/**
 * Semeia dados de demonstração no ambiente `npm run emulators:local`.
 * Uso: npx tsx integracao/semear-local.mts
 * Contas: <nome>@demo.local / senha-123456
 */
process.env.GCLOUD_PROJECT = "demo-rolemoto";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9109";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8181";

const { api, gravarDoc, tornarAdmin, criarRole, entrarNoRole } = await import("./ambiente.ts");
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST!;

const conta = async (email: string) => {
  const url = `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts`;
  const corpo = JSON.stringify({ email, password: "senha-123456", returnSecureToken: true });
  const h = { "Content-Type": "application/json" };
  let r = await fetch(`${url}:signUp?key=fake`, { method: "POST", headers: h, body: corpo });
  if (!r.ok) r = await fetch(`${url}:signInWithPassword?key=fake`, { method: "POST", headers: h, body: corpo });
  const j: any = await r.json();
  return { uid: j.localId as string, token: j.idToken as string, nome: email };
};

const lider = await conta("lider@demo.local");
const piloto = await conta("piloto@demo.local");
const moch = await conta("mochilinha@demo.local");
const admin = await conta("admin@demo.local");

await api(lider, "POST", "/perfil", { nome: "Lider Demo", moto: "BMW GS 1250", tipoMoto: "trail", pilotagem: "moderada" });
await api(piloto, "POST", "/perfil", { nome: "Piloto Demo", moto: "Honda CB 500X", tipoMoto: "trail", pilotagem: "tranquila" });
await api(moch, "POST", "/perfil", { nome: "Mochilinha Demo", tipoConta: "mochilinha" });
await api(admin, "POST", "/perfil", { nome: "Admin Demo", moto: "Yamaha MT-07", tipoMoto: "speed", pilotagem: "moderada" });
await tornarAdmin(admin);

// flags ligadas para demonstrar comboio e SOS
await gravarDoc("config/comboio", { ativo: true, intervaloEnvioSeg: 12, semSinalSeg: 120, distanciaAfastadoM: 3000, semSinalAlertaSeg: 300, intervaloAvaliacaoSeg: 60 });
await gravarDoc("config/sos", { ativo: true, intervaloMinSeg: 120, maxPorRoleUsuario: 5, mensagemMax: 280 });

// rolê ao vivo agora, com o piloto dentro
const roleId = await criarRole(lider, { titulo: "Serra do Rio do Rastro (demo)", acesso: "aberto" }, 10);
await entrarNoRole(lider, roleId, piloto);

// vínculo pendente: a mochilinha pede o piloto
await api(moch, "POST", "/mochilinha/vinculos", { pilotoId: piloto.uid, relacao: "namorada" });

// serviços
const base = { endereco: "Av. das Oficinas 100, Curitiba", lat: -25.43, lng: -49.27, aberto24h: true, facilidades: [] as string[] };
await api(admin, "POST", "/servicos", { ...base, nome: "Oficina do Bruno", categoria: "oficina_mecanica" });
await api(admin, "POST", "/servicos", { ...base, nome: "Pneus Serra Azul", categoria: "pneus", lat: -25.44, lng: -49.25 });
await api(admin, "POST", "/servicos", { ...base, nome: "Guincho 24h Sul", categoria: "guincho_socorro", lat: -25.41, lng: -49.3 });

console.log(JSON.stringify({ roleId, contas: "lider|piloto|mochilinha|admin @demo.local / senha-123456" }));
