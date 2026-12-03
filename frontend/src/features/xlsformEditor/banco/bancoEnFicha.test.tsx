// @vitest-environment happy-dom
// El banco en el bloque Respuesta de la ficha. Mata: un botón que no abre nada, una entrada de lugares que se puede
// elegir antes de que llegue su catálogo, la elección que no llega a la pregunta y un catálogo caído que se calla.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { XlsformEditorSheet } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";

const tabla = vi.fn();
const paises = vi.fn();
vi.mock("../../../api/catalogoUbigeo", async (original) => ({
  ...(await original<typeof import("../../../api/catalogoUbigeo")>()),
  apiCatalogoUbigeoTabla: () => tabla(),
  apiCatalogoPaises: () => paises(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
// Los catálogos quedan guardados mientras dure la app: cada prueba carga el módulo de nuevo para empezar sin ellos.
let RespuestaFicha: typeof import("../canvas/ficha/RespuestaFicha").RespuestaFicha;
beforeEach(async () => {
  vi.resetModules();
  ({ RespuestaFicha } = await import("../canvas/ficha/RespuestaFicha"));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  tabla.mockReset();
  paises.mockReset();
});

const survey: XlsformEditorSheet = { name: "survey", columns: ["type", "name", "label"], rows: [["select_one", "p1", "¿Dónde vive?"]] };
const node = parseBuilderStructure(survey).outline[0]!;
const nada = () => {};

function pintar(onUsar: (id: string) => void) {
  act(() => root.render(
    <RespuestaFicha node={node} choices={[]} catalogs={[]} usosDeLaLista={0} onAsignarLista={nada} onCrearLista={nada}
      onUsarDelBanco={(id) => { onUsar(id); return true; }} onIrListas={nada} />,
  ));
}
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(texto)) as HTMLButtonElement | undefined;
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("banco de listas en la ficha", () => {
  test("abre el banco, elige una escala y la pasa a la pregunta", async () => {
    tabla.mockResolvedValue({ fuente: { fuente: "INEI, IDE", consultado: "2026-11-12" }, filas: [{ ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" }] });
    paises.mockResolvedValue({ fuente: {}, filas: [{ alfa3: "PER", alfa2: "PE", nombre: "Perú" }] });
    const usar = vi.fn();
    pintar(usar);
    expect(boton("Sí o no")).toBeUndefined();
    act(() => boton("Banco de listas")!.click());
    expect(boton("Sí o no")).toBeDefined();
    // Antes de que llegue el catálogo, los lugares no se pueden elegir.
    expect(boton("Departamentos del Perú")!.disabled).toBe(true);
    await esperar();
    expect(boton("Departamentos del Perú")!.disabled).toBe(false);
    expect(host.textContent).toContain("Lugares del Perú: INEI, consultado el 2026-11-12.");
    act(() => boton("Sí o no")!.click());
    expect(usar).toHaveBeenCalledWith("si_no");
    // Elegida la lista, el banco se cierra.
    expect(boton("Sí o no")).toBeUndefined();
  });

  test("un catálogo que no llega lo dice y deja reintentar", async () => {
    tabla.mockRejectedValue(new Error("El servidor no respondió"));
    paises.mockResolvedValue({ fuente: {}, filas: [] });
    pintar(nada);
    act(() => boton("Banco de listas")!.click());
    await esperar();
    expect(host.textContent).toContain("No se pudo leer el catálogo de lugares: El servidor no respondió");
    expect(boton("Países")!.disabled).toBe(true);
    expect(boton("Sí, no o no sabe")!.disabled).toBe(false);
    tabla.mockResolvedValue({ fuente: {}, filas: [{ ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" }] });
    act(() => boton("Reintentar")!.click());
    await esperar();
    expect(boton("Países")!.disabled).toBe(false);
  });
});

describe("banco de listas en la ficha, cuando no se puede", () => {
  test("la cascada que no se arma no anuncia preguntas nuevas: dice por qué", async () => {
    tabla.mockResolvedValue({ fuente: {}, filas: [{ ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" }] });
    paises.mockResolvedValue({ fuente: {}, filas: [] });
    const sinCodigo = parseBuilderStructure({ name: "survey", columns: ["type", "name", "label"], rows: [["select_one", "", "¿Dónde vive?"]] }).outline[0]!;
    act(() => root.render(
      <RespuestaFicha node={sinCodigo} choices={[]} catalogs={[]} usosDeLaLista={0} onAsignarLista={nada} onCrearLista={nada}
        onUsarDelBanco={() => false} onIrListas={nada} />,
    ));
    act(() => boton("Banco de listas")!.click());
    await esperar();
    act(() => boton("Departamento, provincia y distrito")!.click());
    expect(host.textContent).not.toContain("Se agregaron las preguntas");
    expect(host.textContent).toContain("La cascada necesita el \"Código en la base\" de esta pregunta");
  });
});
