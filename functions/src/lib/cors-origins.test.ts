import express from "express";
import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {corsDaApi} from "./cors-origins";

describe("corsDaApi (SPEC 095 PF7)", () => {
  let servidor: Server;
  let base = "";
  let chamadas = 0;

  beforeAll(async () => {
    const app = express();
    app.use(corsDaApi());
    app.use((_req, res) => {
      chamadas += 1;
      res.json({ok: true});
    });
    await new Promise<void>((resolve) => {
      servidor = app.listen(0, "127.0.0.1", () => resolve());
    });
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    servidor.close();
  });

  const checar = (origem: string) =>
    fetch(`${base}/perfil`, {
      method: "OPTIONS",
      headers: {
        "Origin": origem,
        "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });

  it("a checagem vale por 2 h e não chega na rota", async () => {
    const res = await checar("https://www.rolemoto.com.br");
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-max-age")).toBe("7200");
    expect(res.headers.get("access-control-allow-origin")).toBe("https://www.rolemoto.com.br");
    expect(res.headers.get("access-control-allow-methods")).toContain("PATCH");
    expect(res.headers.get("access-control-allow-headers")).toBe("authorization,content-type");
    expect(chamadas).toBe(0);
  });

  it("origem de fora continua sem permissão", async () => {
    const res = await checar("https://outro-site.com");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("a resposta normal leva a origem permitida", async () => {
    const res = await fetch(`${base}/perfil`, {headers: {Origin: "capacitor://localhost"}});
    expect(res.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
  });
});
