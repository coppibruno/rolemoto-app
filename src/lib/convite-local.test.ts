import { describe, expect, it } from "vitest";
import { urlConviteLocal } from "./convite-local";

describe("convite de local", () => {
  it("usa o www para o app abrir o link", () => {
    expect(urlConviteLocal("abc123")).toBe("https://www.rolemoto.com.br/l/abc123");
  });
});
