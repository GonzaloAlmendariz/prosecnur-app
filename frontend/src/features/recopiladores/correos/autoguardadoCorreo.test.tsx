// @vitest-environment happy-dom
/**
 * Guardado automático del editor de correo, con la mecánica del editor de PPT (Gonzalo, 2026-12-08): el correo se
 * guarda solo tras la espera común desde el último cambio, y guardar el proyecto (Ctrl+S o Cmd+S) lo guarda antes sin
 * esperar. Un borrador que no se pudo guardar (bloques por corregir) no se reintenta solo hasta que cambie.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_KEY } from "../../../api/core";
import { MailApiError, mailSendInvitation, type MailRecipients, type MailTemplate, type MailTemplatePayload } from "../../../api/materialMail";
import { ESPERA_DE_GUARDADO_MS } from "../../../lib/guardadoDeModulos";
import { __resetPendingFlushRegistry, flushPendingSyncs } from "../../../lib/pendingFlushRegistry";
import { hayCambios, useCorreosStore } from "./store";
import { useCorreos } from "./useCorreos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({
  apiMailTemplate: vi.fn(),
  apiMailRecipients: vi.fn(),
  apiMailPresets: vi.fn(),
  apiMailPreview: vi.fn(),
  apiMailReview: vi.fn(),
  apiMailTemplatePut: vi.fn(),
}));

vi.mock("../../../api/materialMail", async (original) => ({
  ...(await original<typeof import("../../../api/materialMail")>()),
  ...api,
}));

function plantilla(over: Partial<MailTemplate> = {}): MailTemplate {
  return {
    schema: "collection_mail_template/v1",
    template_id: "correo",
    revision: 1,
    subject: "Asunto guardado",
    preheader: "",
    theme: { accent: "#0b1f54" },
    header: { kind: "logos", logo_ids: ["pulso"], background: "dark" },
    images: { pulso: { alt: "Pulso" } },
    fields: [],
    blocks: [{ block_id: "p", type: "paragraph", text: "Texto" }],
    ...over,
  };
}

const SIN_LISTA: MailRecipients = {
  loaded: false, file_name: null, imported_at: null, row_count: 0, encoding: null, columns: [], mapping: null, counts: null, sample: [],
};

function respuesta(stateRevision: number, template = plantilla()): MailTemplatePayload {
  return { state_revision: stateRevision, builtin: false, platform: "mailchimp", sends: [mailSendInvitation()], template, stored_problems: [] };
}

const st = () => useCorreosStore.getState();

let fallido = false;
function Editor() {
  fallido = useCorreos().autoguardadoFallido;
  return null;
}

let host: HTMLDivElement;
let root: Root | null = null;

/** La sesión vive en localStorage; el del entorno de pruebas no siempre trae sus métodos. */
function almacenDePrueba(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() { return datos.size; },
    clear: () => datos.clear(),
    getItem: (k) => datos.get(k) ?? null,
    key: (i) => Array.from(datos.keys())[i] ?? null,
    removeItem: (k) => { datos.delete(k); },
    setItem: (k, v) => { datos.set(k, String(v)); },
  };
}

async function montarEditor() {
  root = createRoot(host);
  await act(async () => { root?.render(<Editor />); });
  await act(async () => { await Promise.resolve(); });
}

function desmontarEditor() {
  act(() => root?.unmount());
  root = null;
}

beforeEach(() => {
  vi.stubGlobal("localStorage", almacenDePrueba());
  localStorage.setItem(SESSION_KEY, "sesion-1");
  st().descartarPendiente();
  st().reiniciar();
  st().descartarPendiente();
  host = document.createElement("div");
  document.body.appendChild(host);
  api.apiMailTemplate.mockReset().mockResolvedValue(respuesta(7));
  api.apiMailRecipients.mockReset().mockResolvedValue(SIN_LISTA);
  api.apiMailPresets.mockReset().mockResolvedValue({ presets: [] });
  api.apiMailPreview.mockReset().mockResolvedValue({ html: "", recipient: null });
  api.apiMailReview.mockReset().mockResolvedValue(null);
  api.apiMailTemplatePut.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  __resetPendingFlushRegistry();
  if (root) desmontarEditor();
  host.remove();
  vi.unstubAllGlobals();
});


const guardadoOk = () => ({ ...respuesta(8), noop: false, send_warnings: [] });

async function abrirLaCampanaA() {
  st().campanasLista([], 7);
  st().reiniciarCampana("a");
  await montarEditor();
  expect(st().carga).toBe("lista");
  vi.useFakeTimers();
}

async function esperar(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

describe("guardado automático del correo", () => {
  it("guarda solo tras la espera común desde el último cambio, una vez", async () => {
    await abrirLaCampanaA();
    api.apiMailTemplatePut.mockResolvedValue(guardadoOk());
    act(() => st().editar((t) => ({ ...t, subject: "Uno" })));
    await esperar(ESPERA_DE_GUARDADO_MS - 500);
    act(() => st().editar((t) => ({ ...t, subject: "Uno dos" })));
    await esperar(ESPERA_DE_GUARDADO_MS - 500);
    expect(api.apiMailTemplatePut).not.toHaveBeenCalled();
    await esperar(600);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    expect(api.apiMailTemplatePut.mock.calls[0][0].template.subject).toBe("Uno dos");
    expect(hayCambios(st())).toBe(false);
    await esperar(ESPERA_DE_GUARDADO_MS * 2);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
  });

  it("sin cambios no guarda nada", async () => {
    await abrirLaCampanaA();
    await esperar(ESPERA_DE_GUARDADO_MS * 3);
    expect(api.apiMailTemplatePut).not.toHaveBeenCalled();
  });

  it("con bloques por corregir marca la lista sin aviso, no reintenta solo y vuelve a probar al editar", async () => {
    await abrirLaCampanaA();
    api.apiMailTemplatePut.mockRejectedValue(new MailApiError("E_COLLECTION_MAIL_TEMPLATE_INVALID", "x", 422, {
      problems: [{ path: "blocks[0].text", code: "empty", detail: "El párrafo está vacío." }],
    }));
    act(() => st().editar((t) => ({ ...t, blocks: [{ block_id: "p", type: "paragraph", text: "" }] })));
    await esperar(ESPERA_DE_GUARDADO_MS + 10);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    expect(st().problemas).toHaveLength(1);
    expect(st().aviso).toBeNull();
    expect(fallido).toBe(true);
    expect(hayCambios(st())).toBe(true);
    await esperar(ESPERA_DE_GUARDADO_MS * 3);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);

    api.apiMailTemplatePut.mockReset().mockResolvedValue(guardadoOk());
    act(() => st().editar((t) => ({ ...t, blocks: [{ block_id: "p", type: "paragraph", text: "Arreglado" }] })));
    expect(fallido).toBe(false);
    await esperar(ESPERA_DE_GUARDADO_MS + 10);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    expect(hayCambios(st())).toBe(false);
  });

  it("guardar el proyecto guarda el correo antes, sin esperar los dos segundos", async () => {
    await abrirLaCampanaA();
    api.apiMailTemplatePut.mockResolvedValue(guardadoOk());
    act(() => st().editar((t) => ({ ...t, subject: "Para el proyecto" })));
    await act(async () => { await flushPendingSyncs(); });
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    expect(hayCambios(st())).toBe(false);
    await esperar(ESPERA_DE_GUARDADO_MS * 2);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
  });

  it("un guardado espera al que está en vuelo: no salen dos con la misma revisión", async () => {
    await abrirLaCampanaA();
    let soltar: (v: unknown) => void = () => undefined;
    api.apiMailTemplatePut.mockImplementationOnce(() => new Promise((r) => { soltar = r; }));
    act(() => st().editar((t) => ({ ...t, subject: "En vuelo" })));
    await esperar(ESPERA_DE_GUARDADO_MS + 10);
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    act(() => st().editar((t) => ({ ...t, subject: "En vuelo y más" })));
    api.apiMailTemplatePut.mockResolvedValue({ ...respuesta(9), noop: false, send_warnings: [] });
    const vaciado = flushPendingSyncs();
    await act(async () => { await Promise.resolve(); });
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(1);
    await act(async () => { soltar(guardadoOk()); await vaciado; });
    expect(api.apiMailTemplatePut).toHaveBeenCalledTimes(2);
    expect(api.apiMailTemplatePut.mock.calls[1][0].expected_revision).toBe(8);
    expect(api.apiMailTemplatePut.mock.calls[1][0].template.subject).toBe("En vuelo y más");
  });
});
