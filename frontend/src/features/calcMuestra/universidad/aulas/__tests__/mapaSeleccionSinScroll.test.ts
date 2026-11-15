/**
 * QA final de aulas, ítem 7: el mapa de la selección no tiene scroll propio.
 *
 * Medido en hsvg2026 a 1024x600: el visor del mapa (286 px, 23,813 px de
 * contenido y 1,898 de ancho) vivía dentro del panel de la pestaña (304 px),
 * dos scrolls anidados. Ahora el mapa es una lista corta en el flujo de la
 * página, con "Ver todos" para abrirla entera, y las cadenas envuelven sus
 * reemplazos en vez de desbordar a lo ancho.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildClassroomSelectionMap, filasVisiblesDelMapa } from "../classroomSelectionMapModel";

function filas(n: number) {
  const rows: Array<Record<string, unknown>> = [];
  for (let i = 1; i <= n; i += 1) {
    rows.push({ classroom_id: `t-${i}`, selection_slot_id: `s-${i}`, sample_role: "titular", wave: "M1", operational_code: `CH ${i}`, faculty: i <= 4 ? "A" : "B" });
  }
  return rows;
}

describe("filas visibles del mapa", () => {
  it("recorta a las primeras cadenas y conserva la cabecera de su facultad", () => {
    const model = buildClassroomSelectionMap(filas(10));
    const v = filasVisiblesDelMapa(model.virtualRows, 6);
    expect(v.filas.filter((f) => f.kind === "chain")).toHaveLength(6);
    expect(v.filas.filter((f) => f.kind === "group").map((f) => (f.kind === "group" ? f.group.faculty : ""))).toEqual(["A", "B"]);
    expect(v.recortado).toBe(true);
    expect(v.cadenasTotal).toBe(10);
  });

  it("sin tope devuelve todo", () => {
    const model = buildClassroomSelectionMap(filas(10));
    const v = filasVisiblesDelMapa(model.virtualRows, null);
    expect(v.filas).toHaveLength(model.virtualRows.length);
    expect(v.recortado).toBe(false);
  });
});

describe("CSS del mapa", () => {
  it("el visor no tiene alto fijo ni overflow propio y los reemplazos envuelven", () => {
    const css = readFileSync(resolve(__dirname, "../classroomSelectionMap.css"), "utf8");
    const visor = [...css.matchAll(/\.cmv2-selection-map-viewport\s*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");
    expect(visor).not.toMatch(/overflow:\s*auto/);
    expect(visor).not.toMatch(/(^|\s)height:/);
    expect(css).toMatch(/\.cmv2-selection-map-reserves\s*\{[^}]*flex-wrap:\s*wrap/);
  });
});

/**
 * Ronda 2: con 197 titulares, "Ver todos" dejaba unos 2,176 botones seguidos
 * para el tabulador. La lista crece de a 20 cadenas, y el pie cuenta los
 * reemplazos sin titular, que no entran mientras la lista está recortada.
 */
import { pieDelMapa, siguienteTopeDelMapa } from "../classroomSelectionMapModel";

describe("paginación y pie del mapa", () => {
  it("crece de a 20 cadenas hasta el total", () => {
    expect(siguienteTopeDelMapa(6, 197)).toBe(26);
    expect(siguienteTopeDelMapa(186, 197)).toBe(197);
  });

  it("el pie dice cuántos reemplazos sin titular quedan fuera de la lista recortada", () => {
    const rows = [
      ...filas(10).map((r) => r),
      { classroom_id: "r-x", sample_role: "chain_reserve", replacement_for: "no-existe", wave: "R2", operational_code: "R x", faculty: "A" },
      { classroom_id: "r-y", sample_role: "chain_reserve", replacement_for: "no-existe-2", wave: "R2", operational_code: "R y", faculty: "B" },
    ];
    const model = buildClassroomSelectionMap(rows);
    expect(model.unlinkedReserveCount).toBe(2);
    const recortado = filasVisiblesDelMapa(model.virtualRows, 6);
    expect(pieDelMapa(recortado, model.unlinkedReserveCount)).toBe("6 de 10 titulares con su cadena; 2 reemplazos sin titular van al final de la lista completa");
    const completo = filasVisiblesDelMapa(model.virtualRows, null);
    expect(pieDelMapa(completo, model.unlinkedReserveCount)).toBe("10 titulares con su cadena y 2 reemplazos sin titular");
    expect(pieDelMapa(recortado, 1)).toContain("1 reemplazo sin titular va al final");
    expect(pieDelMapa(recortado, 0)).toBe("6 de 10 titulares con su cadena");
  });
});
