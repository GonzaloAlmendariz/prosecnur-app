// @vitest-environment happy-dom
/**
 * Ítem 12 del recorrido del 2026-11-26: pasar de Correo a Seguimiento y volver perdía el borrador sin guardar y su
 * deshacer, porque la recarga de la campaña ponía `borrador = plantilla guardada` e `historial` vacío.
 *
 * Aquí se reproduce el camino: editar, desmontar el editor (Seguimiento lo desmonta), volver a montarlo, y lo
 * mismo saliendo del módulo entero. Lo que sí descarta (otra sesión, "Descartar") se comprueba aparte.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_KEY } from "../../../api/core";
import { mailSendInvitation, type MailRecipients, type MailTemplate, type MailTemplatePayload } from "../../../api/materialMail";
import { DialogoBorradorSinGuardar } from "./DialogoBorradorSinGuardar";
import { guardarBorradorPendiente } from "./guardarPendiente";
import { campanaConBorradorPendiente, hayCambios, useCorreosStore } from "./store";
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

function Editor() {
  useCorreos();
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
  if (root) desmontarEditor();
  host.remove();
  vi.unstubAllGlobals();
});

/** Abre la campaña "a" y deja dos ediciones sin guardar. */
async function editarLaCampanaA() {
  st().campanasLista([], 7);
  st().reiniciarCampana("a");
  await montarEditor();
  expect(st().carga).toBe("lista");
  act(() => {
    st().editar((t) => ({ ...t, subject: "Asunto a medias" }));
    st().editar((t) => ({ ...t, preheader: "Vista previa a medias" }));
  });
  expect(hayCambios(st())).toBe(true);
  expect(st().historial.pasado).toHaveLength(2);
}

describe("el borrador sin guardar sobrevive a la recarga de su campaña", () => {
  it("ir a Seguimiento y volver conserva el borrador y el deshacer", async () => {
    await editarLaCampanaA();

    // Seguimiento desmonta el editor; al volver se monta de nuevo y relee la campaña.
    desmontarEditor();
    api.apiMailTemplate.mockResolvedValue(respuesta(9, plantilla({ revision: 4 })));
    await montarEditor();

    expect(api.apiMailTemplate).toHaveBeenCalledTimes(2);
    expect(st().borrador?.subject).toBe("Asunto a medias");
    expect(st().borrador?.preheader).toBe("Vista previa a medias");
    expect(hayCambios(st())).toBe(true);
    // Lo guardado y su revisión sí se refrescan: el próximo guardado no choca.
    expect(st().guardada?.subject).toBe("Asunto guardado");
    expect(st().stateRevision).toBe(9);
    expect(st().borrador?.revision).toBe(4);

    expect(st().historial.pasado).toHaveLength(2);
    act(() => st().deshacer());
    expect(st().borrador?.preheader).toBe("");
    expect(st().borrador?.subject).toBe("Asunto a medias");
    act(() => st().deshacer());
    expect(hayCambios(st())).toBe(false);
  });

  it("sin cambios, la recarga adopta lo guardado y vacía el historial, como antes", async () => {
    st().campanasLista([], 7);
    st().reiniciarCampana("a");
    await montarEditor();
    desmontarEditor();
    api.apiMailTemplate.mockResolvedValue(respuesta(9, plantilla({ subject: "Cambiado por fuera" })));
    await montarEditor();
    expect(st().borrador?.subject).toBe("Cambiado por fuera");
    expect(st().historial.pasado).toHaveLength(0);
  });

  it("salir del módulo y volver a la misma campaña recupera el borrador apartado", async () => {
    await editarLaCampanaA();
    desmontarEditor();
    // Salir de Material de campo vacía el store (useCampanas).
    act(() => st().reiniciar());
    expect(st().borrador).toBeNull();
    expect(campanaConBorradorPendiente(st())).toBe("a");

    act(() => { st().campanasLista([], 7); st().reiniciarCampana("a"); });
    await montarEditor();
    expect(st().borrador?.subject).toBe("Asunto a medias");
    expect(st().historial.pasado).toHaveLength(2);
    expect(st().apartado).toBeNull();
  });

  it("otra sesión (otro proyecto) no hereda el borrador", async () => {
    await editarLaCampanaA();
    desmontarEditor();
    localStorage.setItem(SESSION_KEY, "sesion-2");
    act(() => st().reiniciar());
    expect(campanaConBorradorPendiente(st())).toBeNull();
    act(() => { st().campanasLista([], 1); st().reiniciarCampana("a"); });
    await montarEditor();
    expect(st().borrador?.subject).toBe("Asunto guardado");
  });
});

describe("la salida que descarta pregunta antes", () => {
  it("con cambios, la campaña pendiente es la abierta; sin cambios, ninguna", async () => {
    st().campanasLista([], 7);
    st().reiniciarCampana("a");
    await montarEditor();
    expect(campanaConBorradorPendiente(st())).toBeNull();
    act(() => st().editar((t) => ({ ...t, subject: "Otro" })));
    expect(campanaConBorradorPendiente(st())).toBe("a");
  });

  it("Descartar olvida el borrador de la vista y el apartado", async () => {
    await editarLaCampanaA();
    act(() => st().descartarPendiente());
    expect(st().borrador).toBeNull();
    expect(campanaConBorradorPendiente(st())).toBeNull();

    await editarLaCampanaA();
    desmontarEditor();
    act(() => { st().reiniciar(); st().descartarPendiente(); });
    expect(campanaConBorradorPendiente(st())).toBeNull();
  });

  it("Guardar manda el borrador de la vista con la revisión del módulo y deja el correo guardado", async () => {
    await editarLaCampanaA();
    desmontarEditor();
    const guardadaNueva = plantilla({ subject: "Asunto a medias", preheader: "Vista previa a medias", revision: 2 });
    api.apiMailTemplatePut.mockResolvedValue({ ...respuesta(8, guardadaNueva), noop: false, send_warnings: [] });
    const onEscrito = vi.fn();
    let out: Awaited<ReturnType<typeof guardarBorradorPendiente>> | null = null;
    await act(async () => { out = await guardarBorradorPendiente(onEscrito); });
    expect(out).toEqual({ ok: true });
    expect(api.apiMailTemplatePut).toHaveBeenCalledWith(expect.objectContaining({ campaign_id: "a", expected_revision: 7 }));
    expect(api.apiMailTemplatePut.mock.calls[0][0].template.subject).toBe("Asunto a medias");
    expect(onEscrito).toHaveBeenCalledTimes(1);
    expect(campanaConBorradorPendiente(st())).toBeNull();
    expect(st().stateRevision).toBe(8);
  });

  it("Guardar también sirve con el borrador apartado, y un fallo deja el borrador donde estaba", async () => {
    await editarLaCampanaA();
    desmontarEditor();
    act(() => { st().reiniciar(); st().campanasLista([], 7); });

    api.apiMailTemplatePut.mockRejectedValueOnce(new Error("Sin conexión con el backend."));
    let fallo: Awaited<ReturnType<typeof guardarBorradorPendiente>> | null = null;
    await act(async () => { fallo = await guardarBorradorPendiente(); });
    expect(fallo).toEqual({ ok: false, mensaje: "Sin conexión con el backend." });
    expect(campanaConBorradorPendiente(st())).toBe("a");

    api.apiMailTemplatePut.mockResolvedValue({ ...respuesta(8), noop: false, send_warnings: [] });
    await act(async () => { await guardarBorradorPendiente(); });
    expect(api.apiMailTemplatePut.mock.calls[1][0].template.subject).toBe("Asunto a medias");
    expect(campanaConBorradorPendiente(st())).toBeNull();
  });

  it("el diálogo ofrece Guardar, Descartar y Cancelar, y muestra por qué no se pudo guardar", async () => {
    const onGuardar = vi.fn().mockResolvedValue({ ok: false, mensaje: "No se pudo guardar el correo." });
    const onDescartar = vi.fn();
    const onCancelar = vi.fn();
    root = createRoot(host);
    await act(async () => {
      root?.render(<DialogoBorradorSinGuardar campana="Docentes" onGuardar={onGuardar} onDescartar={onDescartar} onCancelar={onCancelar} />);
    });
    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo?.textContent).toContain("Cambios sin guardar");
    expect(dialogo?.textContent).toContain("Docentes");
    const boton = (rotulo: string) => Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === rotulo);
    expect(boton("Cancelar")).toBeTruthy();
    await act(async () => { boton("Guardar")?.click(); });
    expect(onGuardar).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("No se pudo guardar el correo.");
    act(() => boton("Descartar")?.click());
    expect(onDescartar).toHaveBeenCalledTimes(1);
    act(() => boton("Cancelar")?.click());
    expect(onCancelar).toHaveBeenCalledTimes(1);
  });
});
