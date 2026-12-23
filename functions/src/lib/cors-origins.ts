import cors from "cors";
import type {RequestHandler} from "express";
import {origemApp} from "./origem";

const ORIGENS_FIXAS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://192.168.1.15:3000",
  "https://localhost",
  "capacitor://localhost",
  "ionic://localhost",
  "https://rolemoto-bc47f.web.app",
  "https://rolemoto-bc47f.firebaseapp.com",
  "https://rolemoto.com.br",
  "https://www.rolemoto.com.br",
] as const;

/** Origins permitidos no CORS da function `api`. */
export const corsOrigins = (): string[] => {
  const set = new Set<string>(ORIGENS_FIXAS);
  const app = origemApp();
  if (app) {
    set.add(app);
  }
  // Ambiente 100% local (`npm run dev:local`) roda o Next na 3001.
  if (process.env.FUNCTIONS_EMULATOR === "true") {
    set.add("http://localhost:3001");
    set.add("http://127.0.0.1:3001");
  }
  return [...set];
};

/** 2 h: o máximo que o Chrome (e o WebView do Android) aceita. */
export const VALIDADE_CHECAGEM_S = 7200;

/** Mesma regra de antes (só as origens da lista), com a checagem reaproveitada por 2 h. */
export const corsDaApi = (): RequestHandler =>
  cors({
    // O emulador aceitava qualquer origem (portas 3002/3003, celular pelo IP): continua assim.
    origin: process.env.FUNCTIONS_EMULATOR === "true" ? true : corsOrigins(),
    maxAge: VALIDADE_CHECAGEM_S,
  });
