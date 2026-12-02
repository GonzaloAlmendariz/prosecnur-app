// @vitest-environment happy-dom
// Telefónica › Status del barrido: el guardado conserva la definición de cada status.
// El catálogo viaja completo en cada PUT; si una tarjeta arrastrada lo reenvía sin las
// definiciones, el backend las guarda vacías y la hoja Información desaparece del libro.
// Por eso estos tests miran el cuerpo del PUT y no solo lo que pinta la vista.
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DndContext as DndContextReal } from "@dnd-kit/core";
import {
  apiMaterialTelefonicaGuardarConfig,
  normalizarConfigTelefonica,
  type CambioTelefonico,
  type ConfigTelefonica,
} from "../../../api/materialTelefonica";

type PropsDnd = ComponentProps<typeof DndContextReal>;
const dnd = vi.hoisted(() => ({ props: null as null | { onDragEnd?: (e: never) => void } }));
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const real = await importOriginal<typeof import("@dnd-kit/core")>();
  function DndContext(props: PropsDnd) {
    dnd.props = props as typeof dnd.props;
    return <real.DndContext {...props} />;
  }
  return { ...real, DndContext };
});

const { TableroDeStatus } = await import("./TableroDeStatus");

const ESTANDAR = [
  { codigo: "no_barrido", status: "No barrido", definicion: "Casos sin contactar, sin intentos de llamada." },
  { codigo: "efectivo", status: "Efectivo", definicion: "Encuestas realizadas." },
  { codigo: "rechazo", status: "Rechazo", definicion: "Personas que reportan no querer participar de la encuesta." },
  { codigo: "apagado", status: "Apagado", definicion: "Números con el celular apagado." },
];

// El GET como lo serializa R: escalares en vectores de largo uno.
const payload = (status: Array<Record<string, unknown>>) => ({
  campaign_id: ["telefonica.principal"],
  revision: [3],
  status,
  status_propio: [true],
  definiciones_estandar: ESTANDAR,
});

const CON_DEFINICIONES = [
  { codigo: ["no_barrido"], status: ["No barrido"], clase: ["pendiente"], definicion: ["Casos sin contactar, sin intentos de llamada."] },
  { codigo: ["efectivo"], status: ["Efectivo"], clase: ["efectiva"], definicion: ["Encuestas realizadas."] },
  { codigo: ["rechazo"], status: ["Rechazo"], clase: ["rechazo"], definicion: ["Personas que reportan no querer participar de la encuesta."] },
  { codigo: ["apagado"], status: ["Apagado"], clase: ["no_contacto"], definicion: ["Números con el celular apagado."] },
];

type CuerpoDelPut = { id: string; expected_revision: number; status?: Array<{ codigo: string; status: string; clase: string; definicion: string }> };

let contenedor: HTMLDivElement;
let raiz: Root;
let cuerpos: CuerpoDelPut[];

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  cuerpos = [];
  // La sesión del core se lee de localStorage; aquí no hay sesión.
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const cuerpo = JSON.parse(String(init?.body ?? "{}")) as CuerpoDelPut;
    cuerpos.push(cuerpo);
    return new Response(JSON.stringify(payload(cuerpo.status ?? [])), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  dnd.props = null;
});

// El guardar de la vista es el de useConfigTelefonica: el PUT de la configuración con la revisión leída.
const guardarConPut = (config: ConfigTelefonica) =>
  vi.fn(async (cambio: CambioTelefonico) => { await apiMaterialTelefonicaGuardarConfig(config.campaign_id, cambio, config.revision); return true; });

async function pintar(config: ConfigTelefonica) {
  const guardar = guardarConPut(config);
  await act(async () => { raiz.render(<TableroDeStatus config={config} guardando={false} error="" guardar={guardar} />); });
  return guardar;
}

const boton = (nombre: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);

const definicionDe = (codigo: string) => cuerpos.at(-1)?.status?.find((s) => s.codigo === codigo)?.definicion;

async function escribir(campo: HTMLTextAreaElement, valor: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Telefónica › Status del barrido, definiciones", () => {
  it("el PUT tras un arrastre lleva la definición de cada status", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    expect(dnd.props?.onDragEnd).toBeTypeOf("function");
    await act(async () => { dnd.props?.onDragEnd?.({ active: { id: "apagado" }, over: { id: "clase:rechazo" } } as never); });
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0].status?.find((s) => s.codigo === "apagado")?.clase).toBe("rechazo");
    expect(cuerpos[0].status?.map((s) => [s.codigo, s.definicion])).toEqual(CON_DEFINICIONES.map((s) => [s.codigo[0], s.definicion[0]]));
  });

  it("cada status muestra su definición entera o Sin definición", async () => {
    const sinUna = CON_DEFINICIONES.map((s) => (s.codigo[0] === "rechazo" ? { ...s, definicion: [""] } : s));
    await pintar(normalizarConfigTelefonica(payload(sinUna)));
    const tarjeta = (nombre: string) => [...contenedor.querySelectorAll<HTMLElement>(".rec-tel-st-tarjeta")].find((t) => t.textContent?.includes(nombre));
    expect(tarjeta("Efectivo")?.querySelector(".rec-tel-st-definicion")?.textContent).toBe("Encuestas realizadas.");
    expect(tarjeta("Rechazo")?.querySelector(".rec-tel-st-definicion")?.textContent).toBe("Sin definición");
    expect(tarjeta("Rechazo")?.querySelector(".rec-tel-st-definicion")?.classList.contains("is-vacia")).toBe(true);
  });

  it("la definición se edita en la tarjeta y se guarda al perder el foco, recortada", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("4. Apagado, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Apagado"]');
    expect(campo).not.toBeNull();
    if (!campo) return;
    expect(campo.value).toBe("Números con el celular apagado.");
    await escribir(campo, "  Teléfono apagado en los tres intentos.  ");
    await act(async () => { campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(cuerpos).toHaveLength(1);
    expect(definicionDe("apagado")).toBe("Teléfono apagado en los tres intentos.");
    // Las demás viajan intactas.
    expect(definicionDe("efectivo")).toBe("Encuestas realizadas.");
  });

  it("Escape descarta lo escrito sin guardar", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("2. Efectivo, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de Efectivo"]');
    if (!campo) throw new Error("Sin campo de definición");
    await escribir(campo, "Otra cosa");
    await act(async () => { campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(contenedor.querySelector('textarea[aria-label="Definición de Efectivo"]')).toBeNull();
    expect(cuerpos).toHaveLength(0);
  });

  it("más de 300 caracteres no se guarda y el aviso dice cuántos sobran", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    await act(async () => { boton("1. No barrido, editar clase y definición")?.click(); });
    const campo = contenedor.querySelector<HTMLTextAreaElement>('textarea[aria-label="Definición de No barrido"]');
    if (!campo) throw new Error("Sin campo de definición");
    await escribir(campo, "x".repeat(305));
    await act(async () => { campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(cuerpos).toHaveLength(0);
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toBe("Sobran 5 caracteres: la definición admite hasta 300.");
    expect(campo.getAttribute("aria-invalid")).toBe("true");
  });

  it("Agregar definiciones estándar completa solo las vacías con definición estándar por código y no pisa lo escrito", async () => {
    const parcial = [
      { codigo: "no_barrido", status: "Sin llamar", clase: "pendiente", definicion: "" },
      { codigo: "efectivo", status: "Efectivo", clase: "efectiva", definicion: "Encuesta completa en la plataforma." },
      { codigo: "propio", status: "Rechazo", clase: "rechazo", definicion: "" },
      { codigo: "apagado", status: "Apagado", clase: "no_contacto", definicion: "" },
    ];
    await pintar(normalizarConfigTelefonica(payload(parcial)));
    const agregar = boton("Agregar definiciones estándar");
    expect(agregar).toBeDefined();
    await act(async () => { agregar?.click(); });
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0].status?.map((s) => [s.codigo, s.definicion])).toEqual([
      ["no_barrido", "Casos sin contactar, sin intentos de llamada."],
      ["efectivo", "Encuesta completa en la plataforma."],
      // La etiqueta "Rechazo" coincide con la estándar, pero el código no: se queda vacía.
      ["propio", ""],
      ["apagado", "Números con el celular apagado."],
    ]);
  });

  it("sin nada por completar, el botón de definiciones estándar no aparece", async () => {
    await pintar(normalizarConfigTelefonica(payload(CON_DEFINICIONES)));
    expect(boton("Agregar definiciones estándar")).toBeUndefined();
    const soloPropias = [{ codigo: "propio", status: "Propio", clase: "pendiente", definicion: "" }];
    await act(async () => { raiz.render(<TableroDeStatus config={normalizarConfigTelefonica(payload(soloPropias))} guardando={false} error="" guardar={vi.fn(async () => true)} />); });
    expect(boton("Agregar definiciones estándar")).toBeUndefined();
  });
});
