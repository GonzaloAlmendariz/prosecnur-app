/**
 * Oleada 3b, 5.5 (D17): el indicador de pasos de aulas agrupa pestañas por paso
 * y lee el estado que ya calculó `universitySidebarTabs`.
 */
import { describe, expect, it } from "vitest";

import { CALC_MUESTRA_UNIVERSIDAD_PESTANAS } from "../../../../../lib/navegacion/catalogos/calcMuestra";
import type { GuideStatus } from "../../../sharedCore";
import { PASOS_AULAS, pasosDeAulas } from "../pasosAulas";

function tabs(seccion: "definicion" | "marco" | "calculo" | "aulas" | "salidas", estados: Record<string, GuideStatus> = {}) {
  return CALC_MUESTRA_UNIVERSIDAD_PESTANAS[seccion].map((tab) => ({ ...tab, status: estados[tab.id] ?? "pending" }));
}

describe("pasosDeAulas", () => {
  it("Datos tiene cuatro pasos y Marco agrupa Población, Cursos-horario y Cobertura en Lecturas", () => {
    expect(pasosDeAulas("definicion", "def-bases", tabs("definicion")).map((p) => p.rotulo))
      .toEqual(["Estudio", "Fuentes", "Consistencia", "Variables"]);
    for (const activa of ["marco-poblacion", "marco-aulas", "marco-cobertura"]) {
      const pasos = pasosDeAulas("marco", activa, tabs("marco"));
      expect(pasos.map((p) => p.rotulo)).toEqual(["Estudiantes", "Cursos-horario", "Alumnos por CH", "Lecturas"]);
      expect(pasos.find((p) => p.actual)?.rotulo).toBe("Lecturas");
    }
    expect(PASOS_AULAS.marco.find((p) => p.id === "lecturas")?.pestanas).toEqual(["marco-poblacion", "marco-aulas", "marco-cobertura"]);
  });

  it("Explorador e Histórico no llevan indicador; Selección y Entrega sí (D17, diferencia 5 de la fidelidad final)", () => {
    expect(pasosDeAulas("definicion", "def-explorador", tabs("definicion"))).toEqual([]);
    expect(pasosDeAulas("definicion", "def-historico", tabs("definicion"))).toEqual([]);
    expect(pasosDeAulas("aulas", "objetivo", tabs("aulas")).map((p) => p.rotulo)).toEqual(["Objetivo", "Método", "Selección aleatoria", "Revisión", "Reemplazos"]);
    expect(pasosDeAulas("salidas", "salidas-coincidencia", tabs("salidas"))).toHaveLength(5);
  });

  it("Cálculo tiene una pestaña por paso, con el rótulo de la pestaña", () => {
    const pasos = pasosDeAulas("calculo", "calculo-propuestas", tabs("calculo"));
    expect(pasos.map((p) => p.rotulo)).toEqual(["Diseño", "Propuestas", "Cursos-horario requeridos", "Distribución", "¿Alcanza?"]);
    expect(pasos.map((p) => p.n)).toEqual([1, 2, 3, 4, 5]);
    expect(pasos[1].actual).toBe(true);
  });

  it("un paso está hecho solo si no es el actual y todas sus pestañas están listas", () => {
    const casiTodo = tabs("marco", {
      "marco-criterios-alumno": "ready",
      "marco-alumnos-ch": "working",
      "marco-ch-radiografia": "ready",
      "marco-poblacion": "ready",
      "marco-aulas": "ready",
      "marco-cobertura": "working",
    });
    const pasos = pasosDeAulas("marco", "marco-ch-radiografia", casiTodo);
    expect(pasos.map((p) => p.hecho)).toEqual([true, false, false, false]);
    const lecturasListas = casiTodo.map((t) => (t.id === "marco-cobertura" ? { ...t, status: "ready" as const } : t));
    expect(pasosDeAulas("marco", "marco-ch-radiografia", lecturasListas).map((p) => p.hecho)).toEqual([true, false, false, true]);
    // El actual nunca se marca hecho, aunque sus pestañas estén listas.
    expect(pasosDeAulas("marco", "marco-poblacion", lecturasListas).find((p) => p.actual)?.hecho).toBe(false);
  });
});
