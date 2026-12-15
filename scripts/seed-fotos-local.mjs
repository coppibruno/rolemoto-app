#!/usr/bin/env node
/**
 * SPEC 087 — seed da aba Fotos SÓ para emuladores isolados (demo-rolemoto).
 * Para o celular: auth 9199, firestore 8181, functions 5001.
 *   node scripts/seed-fotos-local.mjs
 * Contas (senha senha-123456): foto@fotos.local (fotógrafo aprovado),
 * piloto@fotos.local (sem permissão), admin@fotos.local, outro@fotos.local (fotógrafo).
 */
import {createRequire} from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8181";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9199";
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue, Timestamp} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");
initializeApp({projectId: "demo-rolemoto"});
const db = getFirestore();
const auth = getAuth();
const SENHA = "senha-123456";
const DIA = 86400000;

const org = (permissoes) => ({
  status: "aprovado", empresa: "Fotos Moto", instagram: null, permissoes, motivo: null,
  pedidoEm: Timestamp.now(), decididoEm: Timestamp.now(), decididoPor: "script", origemLider: false,
});
const contas = [
  {uid: "foto-087", email: "foto@fotos.local", nome: "Fabio Fotografo", apelido: "fabiofoto", organizador: org(["fotografo"])},
  {uid: "outro-087", email: "outro@fotos.local", nome: "Olga Lente", apelido: "olgalente", organizador: org(["fotografo"])},
  {uid: "piloto-087", email: "piloto@fotos.local", nome: "Paulo Piloto", apelido: "paulop"},
  {uid: "admin-087", email: "admin@fotos.local", nome: "Admin Fotos", apelido: "adminfotos", admin: true},
];
await fetch(`http://127.0.0.1:9199/emulator/v1/projects/demo-rolemoto/accounts`, {method: "DELETE"});
for (const c of contas) {
  await auth.createUser({uid: c.uid, email: c.email, password: SENHA, displayName: c.nome});
  await db.collection("users").doc(c.uid).set({
    nome: c.nome, apelido: c.apelido, moto: "MT-07", tipoMoto: null, pilotagem: "moderada", fotoUrl: "",
    cidade: "Florianópolis", garupaFrequente: false, tipoConta: "piloto", admin: c.admin === true,
    ...(c.organizador ? {organizador: c.organizador} : {}),
    verificadoLocalizacaoAoVivo: false, locaisVisitadosUnicos: 0, locaisVisitadosIds: [], selos: [],
    seguindo: 0, seguidores: 0, nomeBusca: c.nome.toLowerCase(), primeiroNomeBusca: c.nome.split(" ")[0].toLowerCase(),
    ultimoNomeBusca: c.nome.split(" ").at(-1).toLowerCase(), apelidoBusca: c.apelido,
    createdAt: FieldValue.serverTimestamp(),
  });
}
const antigos = await db.collection("eventos").where("criadorId", "==", "admin-087").get();
for (const d of antigos.docs) await d.ref.delete();

const evento = (id, titulo, dias, albuns) => ({
  titulo, tipo: "moto_point", local: {lat: -27.5954, lng: -48.548, endereco: "Av. Beira-Mar, Florianópolis", nome: "Florianópolis"},
  localId: null, dataHoraAbertura: Timestamp.fromMillis(Date.now() + dias * DIA),
  dataHoraEncerramento: Timestamp.fromMillis(Date.now() + dias * DIA + 4 * 3600_000),
  acesso: "gratis", linkIngresso: null, atracoes: [], fotoCapaUrl: "", informacoes: "Encontro de teste",
  criadorId: "admin-087", motoclubeId: null, participacao: "aberto", serieId: null, ocorrenciaYmd: null,
  ocorrenciaAjustada: false, cancelada: false, fotografoId: null,
  albuns: albuns.map(([aid, por, horas]) => ({id: aid, url: `https://photos.example.com/${aid}`, createdAt: new Date(Date.now() - horas * 3600_000).toISOString(), criadoPor: por})),
  albumNotificado: albuns.length > 0,
  ultimoAlbumEm: albuns.length ? new Date(Date.now() - Math.min(...albuns.map((a) => a[2])) * 3600_000).toISOString() : null,
  notaMedia: 0, totalAvaliacoes: 0, recomendacoesComboio: 0,
  createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
});
await db.collection("eventos").doc("ev-087-a").set(evento("a", "Moto Point da Beira-Mar", -10, [["alb1", "foto-087", 200], ["alb2", "outro-087", 100]]));
await db.collection("eventos").doc("ev-087-b").set(evento("b", "Track Day Antigo", -90, [["alb3", "outro-087", 2000]]));
await db.collection("eventos").doc("ev-087-c").set(evento("c", "Café de Pilotos Sem Álbum", -20, []));
await db.collection("eventos").doc("ev-087-d").set(evento("d", "Encontro Futuro", 5, []));
const ponto = (nome) => ({lat: -27.5954, lng: -48.548, endereco: `${nome}, SC`, nome});
const role = (titulo, dias, acesso, albuns) => ({
  titulo, descricao: "Rolê de teste", fotoCapaUrl: "", ritmo: "tranquila",
  dataHoraSaida: Timestamp.fromMillis(Date.now() + dias * DIA),
  localSaida: ponto("Praça central"), paradas: [], destinoFinal: ponto("Mirante"),
  acesso, fixado: false, localizacaoAoVivo: false, criadorId: "admin-087", encerradoEm: null,
  albuns: albuns.map(([aid, por, horas]) => ({id: aid, url: `https://photos.example.com/${aid}`, createdAt: new Date(Date.now() - horas * 3600_000).toISOString(), criadoPor: por})),
  ultimoAlbumEm: albuns.length ? new Date(Date.now() - Math.min(...albuns.map((a) => a[2])) * 3600_000).toISOString() : null,
  createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
});
for (const d of (await db.collection("roles").where("criadorId", "==", "admin-087").get()).docs) await d.ref.delete();
await db.collection("roles").doc("rl-087-a").set(role("Motociata de Natal", -3, "aberto", [["alr1", "foto-087", 30]]));
await db.collection("roles").doc("rl-087-b").set(role("Rolê Fechado Secreto", -3, "fechado", []));
await db.collection("roles").doc("rl-087-c").set(role("Rolê Aberto Sem Álbum", -6, "aberto", []));
console.log("seed ok");
