import {describe, expect, it} from "vitest";
import {
  ehTipoPedidoDono,
  eventoAceitaPedidoDono,
  permissaoDoPedido,
  validarDadosEndereco,
} from "./pedido-dono";

describe("pedido de dono (regras puras)", () => {
  it("tipos e permissão exigida (Q6)", () => {
    expect(ehTipoPedidoDono("local")).toBe(true);
    expect(ehTipoPedidoDono("hack")).toBe(false);
    expect(permissaoDoPedido("local")).toBe("criarLocal");
    expect(permissaoDoPedido("servico")).toBe("criarServico");
    expect(permissaoDoPedido("evento")).toBe("criarEvento");
    expect(permissaoDoPedido("endereco")).toBeNull();
  });
  it("evento só aceita pedido se veio da fila e não tem dono (Q19)", () => {
    const origem = {fonte: "instagram", urlOrigem: "https://instagram.com/p/x"};
    expect(eventoAceitaPedidoDono({organizadorId: null, origemSugestao: origem})).toBe(true);
    expect(eventoAceitaPedidoDono({organizadorId: "ana", origemSugestao: origem})).toBe(false);
    expect(eventoAceitaPedidoDono({organizadorId: null, origemSugestao: null})).toBe(false);
  });
  it("endereço novo exige texto, coordenada e o Sul", () => {
    const ok = validarDadosEndereco({endereco: "Rua A, 10", lat: -26.9, lng: -49.07});
    expect(ok).toEqual({ok: true, valor: {endereco: "Rua A, 10", lat: -26.9, lng: -49.07}});
    expect(validarDadosEndereco({endereco: "", lat: -26.9, lng: -49.07}).ok).toBe(false);
    expect(validarDadosEndereco({endereco: "Rua A", lat: -3, lng: -60}).ok).toBe(false);
    expect(validarDadosEndereco(null).ok).toBe(false);
  });
});
