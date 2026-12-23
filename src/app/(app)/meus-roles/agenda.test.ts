import { describe, expect, it } from "vitest";
import type { MeuEventoGaragemItem, MeuRoleItem } from "@/types/meus-roles";
import { montarAgenda, rotuloDiaAgenda } from "./agenda";

const agora = new Date("2026-12-18T15:00:00.000Z"); // sexta, 12h em São Paulo

const role = (extra: Partial<MeuRoleItem>): MeuRoleItem =>
  ({
    roleId: "r1",
    titulo: "Serra",
    status: "confirmado",
    statusAoVivo: "agendado",
    dataHoraSaida: "2026-12-19T09:00:00.000Z",
    saidaOculta: false,
    ...extra,
  }) as MeuRoleItem;

const evento = (extra: Partial<MeuEventoGaragemItem>): MeuEventoGaragemItem =>
  ({
    eventoId: "e1",
    titulo: "Moto Fest",
    status: "confirmado",
    dataHoraAbertura: "2026-12-19T20:00:00.000Z",
    ...extra,
  }) as MeuEventoGaragemItem;

describe("rotuloDiaAgenda", () => {
  it("chama hoje e amanhã pelo nome", () => {
    expect(rotuloDiaAgenda("2026-12-18", agora)).toBe("Hoje");
    expect(rotuloDiaAgenda("2026-12-19", agora)).toBe("Amanhã");
    expect(rotuloDiaAgenda("2026-12-22", agora)).toMatch(/^Ter, 22\/12$/);
  });
});

describe("montarAgenda", () => {
  it("agrupa por dia e ordena pelo horário", () => {
    const dias = montarAgenda(
      [role({ roleId: "r2", dataHoraSaida: "2026-12-19T12:00:00.000Z" }), role({})],
      [evento({})],
      agora,
    );
    expect(dias).toHaveLength(1);
    expect(dias[0].rotulo).toBe("Amanhã");
    expect(dias[0].linhas.map((l) => l.chave)).toEqual(["role-r1", "role-r2", "evento-e1"]);
  });

  it("pedido aguardando entra com o próprio tipo", () => {
    const dias = montarAgenda([role({ status: "pendente" })], [], agora);
    expect(dias[0].linhas[0].tipo).toBe("aguardando");
  });

  it("deixa de fora recusado, concluído, evento cancelado e o que já passou", () => {
    const dias = montarAgenda(
      [
        role({ roleId: "a", status: "recusado" }),
        role({ roleId: "b", status: "concluido" }),
        role({ roleId: "c", dataHoraSaida: "2026-12-10T09:00:00.000Z" }),
      ],
      [evento({ status: "cancelado" }), evento({ eventoId: "e2", status: "concluido" })],
      agora,
    );
    expect(dias).toEqual([]);
  });

  it("rolê ao vivo continua na lista mesmo depois da saída", () => {
    const dias = montarAgenda(
      [role({ dataHoraSaida: "2026-12-17T09:00:00.000Z", statusAoVivo: "ao_vivo" })],
      [],
      agora,
    );
    expect(dias[0].linhas).toHaveLength(1);
    expect(dias[0].linhas[0].aoVivo).toBe(true);
  });
});

describe("montarAgenda: depois da saída", () => {
  const saiu = "2026-12-18T14:50:00.000Z";

  it("concluído pela API mas ao vivo segue na lista", () => {
    const dias = montarAgenda(
      [role({ status: "concluido", dataHoraSaida: saiu, statusAoVivo: "ao_vivo" })],
      [],
      agora,
    );
    expect(dias[0].rotulo).toBe("Hoje");
    expect(dias[0].linhas[0]).toMatchObject({ tipo: "role", aoVivo: true });
  });

  it("concluído e encerrado sai da lista", () => {
    const dias = montarAgenda(
      [role({ status: "concluido", dataHoraSaida: saiu, statusAoVivo: "encerrado" })],
      [],
      agora,
    );
    expect(dias).toEqual([]);
  });
});

describe("montarAgenda: ingressos (AP9)", () => {
  it("evento com ingresso vira linha com selo próprio", () => {
    const dias = montarAgenda([], [evento({ acesso: "ingresso" }), evento({ eventoId: "e2" })], agora);
    const tipos = dias.flatMap((d) => d.linhas.map((l) => l.tipo));
    expect(tipos).toContain("ingresso");
    expect(tipos).toContain("evento");
  });
});
