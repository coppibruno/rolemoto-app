import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  enviar: vi.fn(),
  dispositivos: [] as Array<Record<string, unknown>>,
  usuario: {sosSirene: undefined as boolean | undefined},
}));

vi.mock("./firebase-admin", () => ({
  adminMessaging: {sendEachForMulticast: mocks.enviar},
  firestore: {},
}));
vi.mock("./log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));
vi.mock("./origem", () => ({origemApp: () => ""}));
vi.mock("../repositories", () => ({
  dispositivoRepository: {
    listarPorUid: async () => mocks.dispositivos,
    removerPorToken: vi.fn(),
  },
  notificacaoInboxRepository: {criar: vi.fn()},
  usuarioRepository: {buscarPorId: async () => ({sosSirene: mocks.usuario.sosSirene})},
}));

import {mensagemNativa, notificarSos, varianteSos} from "./notificacoes";

const dispositivo = (token: string, plataforma: string, sirene?: boolean) => ({
  token, plataforma, uid: "u1", ...(sirene === undefined ? {} : {sirene}),
});

const dadosSos = {roleId: "r1", title: "SOS", body: "ajuda", url: "/roles/r1", autorUid: "a"};

beforeEach(() => {
  mocks.enviar.mockReset();
  mocks.enviar.mockImplementation(async (m: {tokens: string[]}) => ({
    successCount: m.tokens.length,
    failureCount: 0,
    responses: m.tokens.map(() => ({success: true})),
  }));
  mocks.usuario.sosSirene = undefined;
  delete process.env.FUNCTIONS_EMULATOR;
});

describe("varianteSos (SPEC 079 §4)", () => {
  it.each([
    [true, true, "sos_alerta_v2", "sirene.caf"],
    [true, undefined, "sos_alerta_v2", "sirene.caf"],
    [true, false, "sos", "default"],
    [false, true, "sos", "default"],
    [undefined, true, "sos", "default"],
    [undefined, false, "sos", "default"],
  ])("dispositivo.sirene=%s usuario.sosSirene=%s → %s/%s", (d, u, canal, som) => {
    const v = varianteSos(d, u);
    expect(v.canal).toBe(canal);
    expect(v.somIos).toBe(som);
  });
});

describe("push só com dados (SPEC 079 — sirene nativa)", () => {
  const payload = {tipo: "sos", title: "t", body: "b", url: "/", roleId: "r", localId: "", eventoId: ""} as never;

  it("sireneNativa liga somenteDados; sem ela (app antigo) segue com notification", () => {
    expect(varianteSos(true, true, true).somenteDados).toBe(true);
    expect(varianteSos(true, true, false).somenteDados).toBe(false);
    expect(varianteSos(true, true).somenteDados).toBe(false);
    expect(varianteSos(true, false, true).somenteDados).toBe(false);
  });

  it("mensagem sem bloco notification, com alertaNativo e prioridade alta", () => {
    const m = mensagemNativa(["t"], payload, varianteSos(true, true, true));
    expect(m.notification).toBeUndefined();
    expect(m.data).toMatchObject({tipo: "sos", alertaNativo: "1", title: "t", body: "b"});
    expect(m.android?.priority).toBe("high");
    expect(m.android?.notification).toBeUndefined();
  });

  it("app antigo mantém notification e não manda alertaNativo", () => {
    const m = mensagemNativa(["t"], payload, varianteSos(true, true, false));
    expect(m.notification).toEqual({title: "t", body: "b"});
    expect((m.data as Record<string, string>).alertaNativo).toBeUndefined();
  });
});

describe("mensagemNativa do sos", () => {
  const payload = {tipo: "sos", title: "t", body: "b", url: "/", roleId: "r", localId: "", eventoId: ""} as never;

  it("sirene: canal sos_alerta, sem defaultSound, iOS sirene.caf time-sensitive", () => {
    const m = mensagemNativa(["t"], payload, varianteSos(true, true));
    expect(m.android?.notification).toEqual({channelId: "sos_alerta_v2", priority: "max"});
    expect(m.apns?.payload?.aps).toMatchObject({sound: "sirene.caf", "interruption-level": "time-sensitive"});
  });

  it("sem variante (app antigo): exatamente o payload de hoje", () => {
    const m = mensagemNativa(["t"], payload);
    expect(m.android?.notification).toEqual({channelId: "sos", priority: "max", defaultSound: true});
    expect(m.apns?.payload?.aps).toEqual({sound: "default", "interruption-level": "time-sensitive"});
    expect(m.apns?.headers).toEqual({"apns-priority": "10"});
  });

  it("tipo comum não muda", () => {
    const m = mensagemNativa(["t"], {...(payload as object), tipo: "novo_seguidor"} as never);
    expect(m.android?.notification).toEqual({channelId: "rolemoto_push"});
    expect(m.apns?.payload?.aps).toEqual({sound: "default"});
  });
});

describe("notificarSos agrupa por variante", () => {
  it("dois aparelhos do mesmo usuário, um novo e um antigo → dois envios", async () => {
    mocks.dispositivos = [dispositivo("novo", "android", true), dispositivo("velho", "android")];
    await notificarSos(["u1"], dadosSos);
    expect(mocks.enviar).toHaveBeenCalledTimes(2);
    const canais = Object.fromEntries(
      mocks.enviar.mock.calls.map(([m]) => [m.tokens[0], m.android.notification.channelId]),
    );
    expect(canais).toEqual({novo: "sos_alerta_v2", velho: "sos"});
  });

  it("sosSirene=false força o canal sos mesmo em app novo", async () => {
    mocks.usuario.sosSirene = false;
    mocks.dispositivos = [dispositivo("novo", "ios", true)];
    await notificarSos(["u1"], dadosSos);
    expect(mocks.enviar).toHaveBeenCalledTimes(1);
    const m = mocks.enviar.mock.calls[0][0];
    expect(m.android.notification.channelId).toBe("sos");
    expect(m.apns.payload.aps.sound).toBe("default");
  });

  it("dois aparelhos novos → um envio só", async () => {
    mocks.dispositivos = [dispositivo("a", "android", true), dispositivo("b", "ios", true)];
    await notificarSos(["u1"], dadosSos);
    expect(mocks.enviar).toHaveBeenCalledTimes(1);
    expect(mocks.enviar.mock.calls[0][0].tokens).toEqual(["a", "b"]);
  });
});
