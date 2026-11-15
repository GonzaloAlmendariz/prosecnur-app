import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { CursosHorarioMarcoTab } from "../CursosHorarioMarcoTab";

/**
 * El bloque de una facultad monta sus tarjetas en el orden del motor: tipo de
 * sesión antes que tipo de docente (`.cm_criterios_orden_motor`). Antes el
 * bloque tenía su propio orden y ponía el docente primero y la sesión al
 * fondo; la cifra "quitarla deja fuera N" de cada tarjeta se calcula en el
 * orden del motor, así que leerlas en otro orden describía otro embudo.
 *
 * El catálogo trae los criterios en el orden contrario a propósito.
 */
const cat = (id: string, label: string) => ({
  id, scope: "aula", label, kind: id === "teacher_type" ? "hierarchical" : "flat", mappedColumn: label,
  categories: [{ key: "a", label: "A", aulas: 4, por_facultad: [{ facultad: "PSICOLOGÍA", ch: 4 }] }],
});

const aulasState = {
  frame: {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "orden",
    aula_frame: Array.from({ length: 4 }, (_, i) => ({ classroom_id: `CH-${i}`, faculty: "PSICOLOGÍA", eligible_n: 30, included: true })),
    audit: [{ metric: "classroom_included_n", value: 4 }],
    warnings: [],
    criterios_catalogo: {
      schema: "calc_muestra_criterios_catalogo_v1",
      variables: [
        cat("teacher_type", "Tipo de docente"),
        cat("modality", "Modalidad"),
        cat("session_type", "Tipo de sesión"),
        { id: "faculty", scope: "alumno", label: "Facultad", kind: "flat", estratifica: true, categories: [{ key: "psicologia", label: "PSICOLOGÍA", aulas: 4 }] },
      ],
    },
    exploracion: {
      schema: "calc_muestra_aulas_exploracion_v1",
      totales: { facultades: 1, ch_total: 4, ch_elegibles: 4, elegibles_total: 120, n_local_externo: 0, n_multi_facultad: 0 },
      por_facultad: [{
        facultad: "PSICOLOGÍA", ch_total: 4, ch_elegibles: 4, elegibles_total: 120, est_aula_mediana: 30, est_aula_media: 30,
        por_tipo_sesion: [], por_nivel: [], n_multi_facultad: 0, n_local_externo: 0, n_sin_condicion: 0, top_cursos: [],
      }],
    },
  },
} as unknown as CalcMuestraAulasState;

const workspace = { version: 2, frame_mode: "opinion_universitaria", aulas_config: {} } as unknown as CalcMuestraWorkspace;

describe("tarjetas de la facultad en el orden del motor", () => {
  it("mínimo, modalidad, tipo de sesión y después tipo de docente", () => {
    const html = renderToStaticMarkup(
      <CursosHorarioMarcoTab
        workspace={workspace}
        aulasState={aulasState}
        facultades={["PSICOLOGÍA"]}
        onWorkspace={() => {}}
        onReconstruir={() => {}}
        puedeReconstruir
      />,
    );
    const decision = html.indexOf("Decisión para esta facultad");
    expect(decision).toBeGreaterThan(-1);
    const tramo = html.slice(decision);
    const pos = ["Mínimo de alumnos elegibles", "<strong>Modalidad</strong>", "<strong>Tipo de sesión</strong>", "<strong>Tipo de docente</strong>"]
      .map((m) => tramo.indexOf(m));
    expect(pos.every((p) => p > -1)).toBe(true);
    expect(pos).toEqual([...pos].sort((a, b) => a - b));
  });
});
