// @vitest-environment happy-dom
// Telefónica › Entrega › Asignación a operadores: lo que viaja en el PUT (la asignación entera) y que sale
// uno a la vez, con la revisión que dejó el anterior. Las cifras de la tabla son las del backend.
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DndContext as DndContextReal } from "@dnd-kit/core";
import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";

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

const { AsignacionTelefonica } = await import("./AsignacionTelefonica");

const RESPONSABLES = ["Ana Flores", "Luis Paz", "Rosa Quispe"];

type Asignacion = { variable_cuota: string; semilla: number; operadores_por_cuota: Record<string, string[]>; carga: Record<string, number> };
type CuerpoDelPut = { id: string; expected_revision: number; asignacion: Asignacion };

const ASIGNACION: Asignacion = {
  variable_cuota: "Región",
  semilla: 20261201,
  operadores_por_cuota: { Lima: ["Ana Flores", "Luis Paz"] },
  carga: { "Ana Flores": 1, "Luis Paz": 1, "Rosa Quispe": 1 },
};

// El GET como lo serializa R. Las cifras (7 y 3 con la misma carga) no salen de recalcular: son del backend.
const payload = (revision: number, asignacion: Asignacion) => ({
  campaign_id: ["telefonica.principal"],
  revision: [revision],
  estratos: ["Región", "Sexo"],
  responsables: RESPONSABLES,
  asignacion,
  reparto: {
    disponible: [true],
    causa: [""],
    cuotas: [{ valor: ["Lima"], casos: [10] }, { valor: ["Norte"], casos: [4] }],
    por_operador: [
      { operador: ["Ana Flores"], carga: [1], casos: { Lima: [7] }, total: [7] },
      { operador: ["Luis Paz"], carga: [1], casos: { Lima: [3] }, total: [3] },
      { operador: ["Rosa Quispe"], carga: [1], casos: {}, total: [0] },
    ],
    sin_operadores: ["Norte"],
    cuotas_sin_casos: [],
    sin_asignar: [4],
  },
});

let contenedor: HTMLDivElement;
let raiz: Root;
let puts: CuerpoDelPut[];
let revision: number;
let retener: boolean;
let soltar: Array<() => void>;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  puts = [];
  revision = 5;
  retener = false;
  soltar = [];
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    const responder = (cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: 200, headers: { "Content-Type": "application/json" } });
    if (init?.method !== "PUT") return responder(payload(revision, ASIGNACION));
    const cuerpo = JSON.parse(String(init.body)) as CuerpoDelPut;
    puts.push(cuerpo);
    if (retener) await new Promise<void>((r) => soltar.push(r));
    revision = cuerpo.expected_revision + 1;
    return responder(payload(revision, cuerpo.asignacion));
  }));
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  dnd.props = null;
});

async function pintar(responsables = RESPONSABLES) {
  const config = normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", responsables, revision: 5 });
  await act(async () => {
    raiz.render(
      <MemoryRouter>
        <AsignacionTelefonica config={config} hrefOperadores="/material-campo?modo=telefonica&seccion=origen&pestana=operadores" hrefEntrega="/entrega" />
      </MemoryRouter>,
    );
  });
}

const boton = (nombre: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.getAttribute("aria-label") === nombre || x.textContent?.trim() === nombre);

const arrastrar = (operador: string, cuota: string) => act(async () => {
  dnd.props?.onDragEnd?.({ active: { id: `operador:${operador}` }, over: { id: `cuota:${cuota}` } } as never);
});

describe("Telefónica › Asignación a operadores", () => {
  it("sin operadores, lo dice y ofrece abrir Operadores", async () => {
    await pintar([]);
    expect(contenedor.textContent).toContain("Sin operadores");
    expect(boton("Abrir Operadores")).toBeDefined();
  });

  it("pinta las cifras del backend y el aviso de cuotas sin operadores antes de entregar", async () => {
    await pintar();
    const tabla = contenedor.querySelector("table");
    const fila = (o: string) => [...(tabla?.querySelectorAll("tbody tr") ?? [])].find((tr) => tr.textContent?.includes(o));
    expect([...(fila("Ana Flores")?.querySelectorAll("td") ?? [])].map((td) => td.textContent)).toEqual(["Ana Flores", "", "7", "0", "7"]);
    expect([...(fila("Luis Paz")?.querySelectorAll("td") ?? [])].map((td) => td.textContent)).toEqual(["Luis Paz", "", "3", "0", "3"]);
    expect(contenedor.textContent).toContain("Norte: sin operadores marcados; sus casos quedan sin asignar.");
    expect(contenedor.textContent).toContain("Semilla 20261201");
    // La descarga y las fichas viven en Entrega al equipo: aquí solo el paso siguiente.
    expect([...contenedor.querySelectorAll("a")].find((a) => a.textContent === "Entrega al equipo")?.getAttribute("href")).toBe("/entrega");
    expect(boton("Imprimir fichas")).toBeUndefined();
  });

  it("arrastrar un operador a una cuota manda operadores_por_cuota con la revisión leída", async () => {
    await pintar();
    await arrastrar("Rosa Quispe", "Norte");
    expect(puts).toHaveLength(1);
    expect(puts[0].expected_revision).toBe(5);
    expect(puts[0].asignacion.operadores_por_cuota).toEqual({ Lima: ["Ana Flores", "Luis Paz"], Norte: ["Rosa Quispe"] });
    expect(puts[0].asignacion.variable_cuota).toBe("Región");
  });

  it("quitar con la × de la cuota manda la lista sin ese operador", async () => {
    await pintar();
    await act(async () => { boton("Quitar a Luis Paz de Lima")?.click(); });
    expect(puts.at(-1)?.asignacion.operadores_por_cuota).toEqual({ Lima: ["Ana Flores"] });
  });

  it("la carga se escribe en su columna del reparto y se guarda al confirmar, redondeada", async () => {
    await pintar();
    const campo = contenedor.querySelector<HTMLInputElement>('table input[aria-label="Carga de Rosa Quispe"]');
    expect(campo).not.toBeNull();
    if (!campo) return;
    expect(campo.value).toBe("1.0");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(campo, "0.54");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(puts).toHaveLength(0);
    await act(async () => { campo.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" })); });
    expect(puts).toHaveLength(1);
    expect(puts[0].asignacion.carga).toEqual({ "Ana Flores": 1, "Luis Paz": 1, "Rosa Quispe": 0.5 });
    expect(contenedor.querySelector('input[type="range"]')).toBeNull();
  });

  it("con la carga igual a la guardada, salir del campo no guarda", async () => {
    await pintar();
    const campo = contenedor.querySelector<HTMLInputElement>('input[aria-label="Carga de Ana Flores"]');
    if (!campo) throw new Error("sin campo");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(campo, "1");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(puts).toHaveLength(0);
  });

  it("volver a sortear cambia la semilla y nada más", async () => {
    await pintar();
    await act(async () => { boton("Nueva asignación aleatoria")?.click(); });
    expect(puts).toHaveLength(1);
    expect(puts[0].asignacion).toEqual({ ...ASIGNACION, semilla: 20261202 });
  });

  it("un PUT a la vez: lo pedido mientras viaja sale después, con la revisión nueva y lo último pedido", async () => {
    await pintar();
    retener = true;
    await arrastrar("Rosa Quispe", "Norte");
    await act(async () => { boton("Nueva asignación aleatoria")?.click(); });
    await act(async () => { boton("Quitar a Luis Paz de Lima")?.click(); });
    expect(puts).toHaveLength(1);
    // Mientras viaja, la vista ya muestra lo pedido.
    expect(boton("Quitar a Rosa Quispe de Norte")).toBeDefined();
    retener = false;
    await act(async () => { soltar.shift()?.(); });
    await act(async () => { await Promise.resolve(); });
    expect(puts).toHaveLength(2);
    expect(puts[1].expected_revision).toBe(6);
    expect(puts[1].asignacion).toEqual({
      ...ASIGNACION,
      semilla: 20261202,
      operadores_por_cuota: { Lima: ["Ana Flores"], Norte: ["Rosa Quispe"] },
    });
  });
});

describe("con un reparto en uso", () => {
  it("la nueva asignación aleatoria muestra los casos que cambian y solo se guarda al aplicarla", async () => {
    const previas: unknown[] = [];
    const base = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("/reparto/previa")) {
        previas.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify({ total: 14, cambian: 6, por_operador: [], casos: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      const r = await base(url, init);
      const cuerpo = await r.json() as Record<string, unknown>;
      return new Response(JSON.stringify({ ...cuerpo, reparto_en_uso: { desde: ["2026-12-01T10:00:00Z"], se_puede_volver: [false] } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    const boton = (t: string) => [...contenedor.querySelectorAll("button")].find((b) => b.textContent?.trim() === t);
    const pulsar = async (t: string) => { await act(async () => { boton(t)?.click(); await new Promise((r) => setTimeout(r, 20)); }); };
    await act(async () => {
      raiz.render(
        <MemoryRouter>
          <AsignacionTelefonica config={normalizarConfigTelefonica(payload(5, ASIGNACION))} hrefOperadores="/x" hrefEntrega="/entrega" />
        </MemoryRouter>,
      );
      await new Promise((r) => setTimeout(r, 30));
    });
    await pulsar("Nueva asignación aleatoria");
    expect(puts).toHaveLength(0);
    expect(previas).toHaveLength(1);
    expect(contenedor.textContent).toContain("6 casos cambian de operador. Los otros 8 se quedan con quien los tiene.");
    await pulsar("Cancelar");
    expect(puts).toHaveLength(0);
    await pulsar("Nueva asignación aleatoria");
    await pulsar("Aplicar");
    expect(puts).toHaveLength(1);
    expect(puts[0].asignacion.semilla).toBe(ASIGNACION.semilla + 1);
  });
});
