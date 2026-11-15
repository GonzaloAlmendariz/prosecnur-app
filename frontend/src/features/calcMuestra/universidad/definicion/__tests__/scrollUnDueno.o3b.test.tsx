// @vitest-environment happy-dom
/**
 * Checklist QA aulas o3b, ítem 6 (C4, un solo dueño de scroll):
 * - el Inventario de Consistencia no tiene scroll propio dentro de la pestaña;
 * - el Explorador no anida scrolls en la lectura ni en el índice de columnas;
 * - un rótulo de categoría recortado termina en puntos suspensivos.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { CalcMuestraWorkspace } from "../../../../../api/client";
import type { ExploradorBasePerfil } from "../../../../../api/calcMuestraExploradorBase";

const perfil: ExploradorBasePerfil = {
  sheet: "HOJA_A", filas: 10, filasBase: 10, estudiantes: null, unidad: "filas", unidadDisponible: false,
  columnas: [
    { columna: "Facultad", tipo: "categorica", conDato: 10, sinDato: 0, distintos: 2, categorias: [{ clave: "Ciencias", n: 6 }], otras: null, resumen: null },
  ],
};

vi.mock("../../../../../api/calcMuestraExploradorBase", async (original) => ({
  ...(await original<typeof import("../../../../../api/calcMuestraExploradorBase")>()),
  apiCalcMuestraExplorarBase: vi.fn(async () => perfil),
}));

const { InventarioValoresPanel } = await import("../InventarioValoresPanel");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const workspace = {
  version: 2,
  source_mode: "base_madre",
  source_bindings: [
    { id: "b", role: "base_madre", label: "Base", file_id: "f-1", sheet_name: "HOJA_A", sheet_diagnostics: [{ name: "HOJA_A", columns_sample: ["Facultad"] }] },
  ],
  variable_mappings: [{ role: "faculty", label: "Facultad", source_role: "base_madre", column: "Facultad" }],
} as unknown as CalcMuestraWorkspace;

function regla(css: string, selector: string): string {
  const re = new RegExp(`(^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "g");
  return [...css.matchAll(re)].map((m) => m[2]).join("\n");
}

describe("un solo dueño de scroll (o3b, 6)", () => {
  it("el Inventario de valores no recorta la tabla a un alto propio", async () => {
    const c = document.createElement("div");
    document.body.appendChild(c);
    await act(async () => {
      createRoot(c).render(<InventarioValoresPanel workspace={workspace} />);
    });
    await act(async () => { await Promise.resolve(); });
    const caja = c.querySelector<HTMLElement>(".pulso-table-scroll");
    expect(caja).not.toBeNull();
    expect(caja!.style.maxHeight).not.toBe("520px");
    expect(Number.parseFloat(caja!.style.maxHeight)).toBeGreaterThan(10_000);
  });

  it("el Explorador no declara scroll propio en la lectura ni en el índice", () => {
    const css = readFileSync(resolve(__dirname, "../exploradorBases.css"), "utf8");
    for (const sel of [".cmv2-expb-lectura", ".cmv2-expb-scroll"]) {
      const cuerpo = regla(css, sel);
      expect(cuerpo, sel).not.toMatch(/overflow(-y)?\s*:\s*(auto|scroll)/);
      expect(cuerpo, sel).not.toMatch(/max-height/);
    }
  });

  it("el rótulo de categoría recortado lleva puntos suspensivos", () => {
    const css = readFileSync(resolve(__dirname, "../exploradorBases.css"), "utf8");
    // El recorte vive en el texto dentro del botón (Chrome no aplica -webkit-box a un <button>).
    const texto = regla(css, ".cmv2-expb-cat-texto");
    expect(texto).toMatch(/text-overflow\s*:\s*ellipsis/);
    expect(texto).toMatch(/-webkit-line-clamp\s*:\s*2/);
  });
});
