import { defineConfig } from "vitest/config";

/**
 * Bateria de integração: fala por HTTP com a function `api` rodando no
 * emulador (projeto demo-rolemoto, nunca produção). Rode com
 * `npm run test:integracao`, que sobe e derruba os emuladores.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["integracao/**/*.int.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
