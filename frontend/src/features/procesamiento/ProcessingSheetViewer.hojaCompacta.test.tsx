// @vitest-environment happy-dom
/**
 * Carga › Respuestas, segunda pasada (C-03 y C-04): la hoja deja el alto a las
 * filas. La fila de filtros va detrás de un conmutador, la leyenda en el
 * popover "Colores", la cabecera no repite el código cuando la etiqueta es el
 * código, hay una forma de ir a una columna y la carga tiene una sola señal.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProcessingSheetColumn, ProcessingSheetPayload } from "../../api/client";
import { ProcessingSheetViewer } from "./ProcessingSheetViewer";

function columna(key: string, label: string, extra: Partial<ProcessingSheetColumn> = {}): ProcessingSheetColumn {
  return { key, label, type: "text", type_base: "text", type_kind: "text", coded: false, ...extra };
}

const COLUMNAS: ProcessingSheetColumn[] = [
  columna("gps_inicio", "gps_inicio"),
  columna("p2", "P2. Sexo", { type: "select_one sexo", type_base: "select_one", type_kind: "so" }),
  columna("p2_recod", "P2 recodificada", { type_kind: "so", is_recoded: true, raw_parent: "p2" }),
  columna("p3", "P3. Edad", { type: "integer", type_base: "integer", type_kind: "integer" }),
  columna("p40_otro", "P40. Otro, especifica"),
];

const PAYLOAD: ProcessingSheetPayload = {
  ok: true,
  source: "carga",
  modo: "codigos",
  columns: COLUMNAS,
  rows: [
    { gps_inicio: "-12.0 -77.0", p2: "1", p2_recod: "1", p3: "18", p40_otro: "" },
    { gps_inicio: "-12.1 -77.1", p2: "2", p2_recod: "2", p3: "19", p40_otro: "x" },
  ],
  total: 2,
  page: 1,
  page_size: 50,
  n_columns: COLUMNAS.length,
  coded: false,
};

let contenedor: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
  document.body.innerHTML = "";
});

async function montar(load: () => Promise<ProcessingSheetPayload>) {
  await act(async () => {
    raiz.render(<ProcessingSheetViewer title="Base de carga" sourceLabel="Carga" highlightCoding load={load} />);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

function boton(nombre: string): HTMLButtonElement {
  const encontrado = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (b) => b.getAttribute("aria-label") === nombre || b.textContent?.trim() === nombre,
  );
  if (!encontrado) throw new Error(`No hay botón "${nombre}"`);
  return encontrado;
}

describe("Carga › Respuestas: hoja compacta", () => {
  it("la carga tiene una sola señal de espera: el esqueleto, sin ícono girando ni chips", async () => {
    await montar(() => new Promise<ProcessingSheetPayload>(() => {}));
    const espera = contenedor.querySelector('[role="status"]');
    expect(espera).not.toBeNull();
    expect(espera?.querySelector(".pulso-skeleton")).not.toBeNull();
    expect(contenedor.querySelector(".pulso-spin")).toBeNull();
    expect(contenedor.textContent).not.toContain("Armando vista previa");
    expect(contenedor.textContent).not.toContain("Primeras filas");
    expect(contenedor.textContent).not.toContain("Filtros por columna");
    expect(contenedor.textContent).not.toContain("Recodificadas al lado");
  });

  it("la fila de filtros está detrás del conmutador Filtros", async () => {
    await montar(async () => PAYLOAD);
    expect(contenedor.querySelector(".pulso-processing-sheet-filter-row")).toBeNull();
    const conmutador = contenedor.querySelector<HTMLButtonElement>('[role="switch"]');
    expect(conmutador?.getAttribute("aria-checked")).toBe("false");
    expect(conmutador?.closest(".pulso-switch-field")?.textContent).toContain("Filtros");
    await act(async () => conmutador?.click());
    expect(contenedor.querySelector(".pulso-processing-sheet-filter-row")).not.toBeNull();
    expect(conmutador?.getAttribute("aria-checked")).toBe("true");
  });

  it("la cabecera no repite el código cuando la etiqueta es el código", async () => {
    await montar(async () => PAYLOAD);
    const cabeceras = Array.from(contenedor.querySelectorAll("thead th[data-columna]"));
    const gps = cabeceras.find((th) => th.getAttribute("data-columna") === "gps_inicio");
    const sexo = cabeceras.find((th) => th.getAttribute("data-columna") === "p2");
    expect(gps?.querySelector("small")).toBeNull();
    expect(gps?.textContent?.match(/gps_inicio/g)?.length).toBe(1);
    expect(sexo?.querySelector("small")?.textContent).toBe("p2");
  });

  it("la leyenda de colores vive en el popover Colores, no sobre la tabla", async () => {
    await montar(async () => PAYLOAD);
    expect(contenedor.querySelector(".pulso-processing-sheet-legend")).toBeNull();
    await act(async () => boton("Colores").click());
    const panel = document.querySelector('[role="dialog"][aria-label="Colores de las columnas"]');
    expect(panel).not.toBeNull();
    expect(panel?.textContent).toContain("Variables originales");
    expect(panel?.textContent).toContain("Única");
  });

  it("Ir a columna busca entre las columnas, lleva a la elegida y la resalta", async () => {
    await montar(async () => PAYLOAD);
    await act(async () => boton("Ir a columna").click());
    const campo = document.querySelector<HTMLInputElement>('input[role="combobox"]');
    expect(campo).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(campo, "edad");
      campo?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const opciones = Array.from(document.querySelectorAll('[role="option"]'));
    expect(opciones.map((o) => o.getAttribute("data-columna"))).toEqual(["p3"]);
    await act(async () => {
      campo?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    const p3 = contenedor.querySelector('thead th[data-columna="p3"]');
    expect(p3?.classList.contains("is-resaltada")).toBe(true);
    expect(contenedor.querySelectorAll("tbody td.is-resaltada").length).toBe(PAYLOAD.rows.length);
    expect(document.activeElement).toBe(p3?.querySelector("button"));
  });

  it("el pie no pide desplazar y el tamaño de página es el select del kit", async () => {
    await montar(async () => PAYLOAD);
    const pie = contenedor.querySelector(".pulso-processing-sheet-footer");
    expect(pie?.textContent).not.toContain("desplaza horizontalmente");
    expect(pie?.querySelector("select")).toBeNull();
    expect(pie?.querySelector('button[role="combobox"][aria-label="Filas por página"]')).not.toBeNull();
  });

  it("los botones de solo ícono dicen lo que hacen al pasar el puntero y al lector", async () => {
    await montar(async () => PAYLOAD);
    for (const nombre of ["Restablecer búsqueda, filtros y orden", "Volver a leer la base"]) {
      const b = boton(nombre);
      expect(b.getAttribute("title")).toBe(nombre);
    }
    // Deshabilitado sigue mostrando su pista: aria-disabled, no disabled.
    const restablecer = boton("Restablecer búsqueda, filtros y orden");
    expect(restablecer.disabled).toBe(false);
    expect(restablecer.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("Carga › Respuestas: la espera con datos ya pintados", () => {
  it("recargar con la tabla a la vista solo gira el ícono de actualizar", async () => {
    const load = vi.fn<() => Promise<ProcessingSheetPayload>>().mockResolvedValueOnce(PAYLOAD).mockImplementation(
      () => new Promise<ProcessingSheetPayload>(() => {}),
    );
    await montar(load);
    await act(async () => boton("Volver a leer la base").click());
    expect(contenedor.querySelector('[role="status"] .pulso-skeleton')).toBeNull();
    expect(contenedor.querySelectorAll(".pulso-spin").length).toBe(1);
    expect(contenedor.querySelector("tbody tr")).not.toBeNull();
  });
});
