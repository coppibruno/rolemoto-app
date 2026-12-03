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
