import type { PasoDeSeccion } from "../../general/modeloPestanas";
import type { CalcMuestraSidebarTab } from "../universidadTabs";

/** Un paso de una sección de aulas: su rótulo y las pestañas que agrupa, en orden. */
export type PasoAulas = { id: string; rotulo: string; pestanas: readonly string[] };

/**
 * Los pasos de Datos, Marco y Selección de aulas (D17). Agrupan pestañas: Lecturas
 * reúne Población, Cursos-horario y Cobertura. Explorador e Histórico no son pasos:
 * describen la base o el estudio anterior y no se cierran.
 *
 * Selección sigue los cinco pasos de la maqueta (Objetivo, Método, Selección aleatoria, Revisión,
 * Reemplazos). Relato, Sustento técnico y "¿Esta selección u otra?" no son pasos:
 * cuentan o auditan una selección ya hecha.
 *
 * Cálculo y Entrega no figuran aquí: allí cada pestaña es su propio paso.
 */
export const PASOS_AULAS: Readonly<Record<"definicion" | "marco" | "aulas", readonly PasoAulas[]>> = {
  definicion: [
    { id: "estudio", rotulo: "Estudio", pestanas: ["def-estudio"] },
    { id: "fuentes", rotulo: "Fuentes", pestanas: ["def-bases"] },
    { id: "consistencia", rotulo: "Consistencia", pestanas: ["def-consistencia"] },
    { id: "variables", rotulo: "Variables", pestanas: ["def-variables"] },
  ],
  marco: [
    { id: "estudiantes", rotulo: "Estudiantes", pestanas: ["marco-criterios-alumno"] },
    { id: "cursos-horario", rotulo: "Cursos-horario", pestanas: ["marco-ch-radiografia"] },
    { id: "alumnos-ch", rotulo: "Alumnos por CH", pestanas: ["marco-alumnos-ch"] },
    { id: "lecturas", rotulo: "Lecturas", pestanas: ["marco-poblacion", "marco-aulas", "marco-cobertura"] },
  ],
  aulas: [
    { id: "objetivo", rotulo: "Objetivo", pestanas: ["objetivo"] },
    { id: "metodo", rotulo: "Método", pestanas: ["metodo", "laboratorio"] },
    { id: "sorteo", rotulo: "Selección aleatoria", pestanas: ["seleccion"] },
    { id: "revision", rotulo: "Revisión", pestanas: ["solidez", "perfil"] },
    { id: "reemplazos", rotulo: "Reemplazos", pestanas: ["reemplazos"] },
  ],
};

function pasosDeLaSeccion(
  seccion: string,
  tabs: readonly Pick<CalcMuestraSidebarTab, "id" | "label">[],
): readonly PasoAulas[] {
  if (seccion === "definicion" || seccion === "marco" || seccion === "aulas") return PASOS_AULAS[seccion];
  if (seccion === "calculo" || seccion === "salidas") return tabs.map((tab) => ({ id: tab.id, rotulo: tab.label, pestanas: [tab.id] }));
  return [];
}

/**
 * El indicador de pasos de la pestaña activa. Un paso está hecho cuando no es
 * el actual y todas sus pestañas están listas, con el estado que ya calculó
 * `universitySidebarTabs` (no se recalcula aquí). Devuelve `[]` cuando la
 * pestaña activa no pertenece a ningún paso (Explorador, Histórico, Relato,
 * Sustento técnico, "¿Esta selección u otra?").
 */
export function pasosDeAulas(
  seccion: string,
  activa: string,
  tabs: readonly Pick<CalcMuestraSidebarTab, "id" | "label" | "status">[],
): PasoDeSeccion[] {
  const pasos = pasosDeLaSeccion(seccion, tabs);
  if (!pasos.some((paso) => paso.pestanas.includes(activa))) return [];
  const estado = new Map(tabs.map((tab) => [tab.id, tab.status]));
  return pasos.map((paso, i) => {
    const actual = paso.pestanas.includes(activa);
    return {
      id: paso.id,
      n: i + 1,
      rotulo: paso.rotulo,
      actual,
      hecho: !actual && paso.pestanas.every((id) => estado.get(id) === "ready"),
    };
  });
}

/** La pestaña que abre un paso al hacer clic: la primera suya que exista en la sección. */
export function pestanaDelPaso(
  seccion: string,
  pasoId: string,
  tabs: readonly Pick<CalcMuestraSidebarTab, "id" | "label">[],
): string | null {
  const paso = pasosDeLaSeccion(seccion, tabs).find((p) => p.id === pasoId);
  return paso?.pestanas.find((id) => tabs.some((t) => t.id === id)) ?? null;
}
