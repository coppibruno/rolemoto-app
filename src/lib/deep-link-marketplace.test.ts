import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/app", () => ({ App: {} }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => false } }));

const { rotaNoApp } = await import("./deep-link-nativo");

describe("SPEC 084 — link mágico", () => {
  it("abre /m/{id} no anúncio dentro do app", () => {
    expect(rotaNoApp("/m/abc123")).toBe("/marketplace/abc123");
    expect(rotaNoApp("/m/abc123?utm=wa")).toBe("/marketplace/abc123?utm=wa");
    expect(rotaNoApp("/e/abc123")).toBe("/e/abc123");
    expect(rotaNoApp("/marketplace/abc")).toBe("/marketplace/abc");
  });
});
