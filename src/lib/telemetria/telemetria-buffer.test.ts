import { describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({ pausaPendente: vi.fn() }));

vi.mock("@capacitor/core", () => ({
  registerPlugin: () => plugin,
}));

import { telemetriaBuffer } from "./telemetria-buffer";

describe("telemetriaBuffer.suportaPausa (SPEC 088)", () => {

  it("build nativo novo responde à sonda: mostra Pausar", async () => {
    plugin.pausaPendente.mockImplementation(() => Promise.resolve({ pausa: false }));
    expect(await telemetriaBuffer.suportaPausa()).toBe(true);
  });

  it("app antigo não tem o método (UNIMPLEMENTED): esconde Pausar", async () => {
    plugin.pausaPendente.mockImplementation(() =>
      Promise.reject(new Error('"pausaPendente" is not implemented on android')),
    );
    expect(await telemetriaBuffer.suportaPausa()).toBe(false);
  });
});
