// @vitest-environment happy-dom
/**
 * Vista previa de Frecuencias: un valor que no está en la lista de respuestas (un "4" en Sexo cuando la lista
 * va de 1 a 3) sale marcado junto a su rótulo; las demás filas no llevan marca.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FrecuenciasPreviewTabla } from "../../../api/analitica";
import { GrupoDeFrecuencia } from "./GrupoDeFrecuencia";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const tabla = {
  variable: "sexo",
  filas: [
    { codigo: "1", etiqueta: "Mujer", n: 89, pct: 0.5174, especial: false, fuera_de_lista: false },
    { codigo: "2", etiqueta: "Hombre", n: 76, pct: 0.4419, especial: false, fuera_de_lista: false },
    { codigo: null, etiqueta: "4", n: 1, pct: 0.0058, especial: false, fuera_de_lista: true },
  ],
  total: { n: 172, pct: 1 },
} as unknown as FrecuenciasPreviewTabla;

describe("GrupoDeFrecuencia: valores fuera de la lista", () => {
  it("marca solo la fila cuyo valor no es una opción, con la causa en el title", async () => {
    await act(async () => {
      root.render(<GrupoDeFrecuencia tabla={tabla} cifras="ambos" />);
    });
    const marcas = Array.from(host.querySelectorAll(".tablas-fuera-de-lista"));
    expect(marcas).toHaveLength(1);
    expect(marcas[0].textContent).toBe("Fuera de la lista");
    expect(marcas[0].closest('[role="rowheader"]')?.textContent).toContain("4");
    expect(marcas[0].getAttribute("title")).toContain("Validación");
  });
});
