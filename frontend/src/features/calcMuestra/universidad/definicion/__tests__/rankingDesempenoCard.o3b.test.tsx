/**
 * Checklist QA aulas o3b, ítem 11 (ranking del Histórico):
 * - el código del curso-horario no se repite cuando no hay nombre de curso;
 * - un reemplazo no hereda el nombre del curso de su titular;
 * - la celda sin dato queda vacía, no con "—" (con "sin dato" en cada fila las
 *   columnas se partían y "Semana" salía de la tarjeta).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  CalcMuestraReferenciaAsistencia,
  CalcMuestraReferenciaAsistenciaCadenaSeleccion,
} from "../../../../../api/calcMuestra";
import { RankingDesempenoCard } from "../RankingDesempenoCard";
import { construirRankingDesempeno } from "../rankingDesempenoModel";

function escalon(over: Record<string, unknown>) {
  return {
    posicion: 1, semana: null, rol: "Titular", curso_horario: "A2025-00-004", estado: "aplicado",
    efectivas: 20, efectivas_mujeres: null, efectivas_hombres: null, elegibles: 32, rendimiento: 0.63,
    motivo: null, motivo_codigo: null, ...over,
  };
}

function cadena(over: Record<string, unknown>): CalcMuestraReferenciaAsistenciaCadenaSeleccion {
  return {
    cadena: 1, facultad: "Derecho", titular: "A2025-00-004", nombre_curso: "A2025-00-004", horario: "0901",
    efectivas_mujeres: null, efectivas_hombres: null,
    escalones: [
      escalon({}),
      escalon({ posicion: 2, rol: "Reemplazo", curso_horario: "A2025-00-009", rendimiento: 0.5 }),
    ],
    escalones_trabajados: 2, aplicados: 2, resuelta_en: 2, semana_inicio: null, semana_fin: null,
    efectivas: 36, elegibles: 64, rendimiento: 0.56, ...over,
  } as CalcMuestraReferenciaAsistenciaCadenaSeleccion;
}

function referencia(cadenas: CalcMuestraReferenciaAsistenciaCadenaSeleccion[]) {
  return { cadenas_reemplazo: { filas: cadenas } } as unknown as CalcMuestraReferenciaAsistencia;
}

describe("ranking del Histórico (o3b, 11)", () => {
  it("el nombre del curso sale solo del titular y no repite el código", () => {
    const ranking = construirRankingDesempeno([cadena({ nombre_curso: "Derecho Civil" })], [])!;
    const filas = ranking.grupos[0]!.filas;
    expect(filas.find((f) => f.cursoHorario === "A2025-00-004")!.nombreCurso).toBe("Derecho Civil");
    expect(filas.find((f) => f.cursoHorario === "A2025-00-009")!.nombreCurso).toBe("");
  });

  it("sin nombre de curso, el código aparece una sola vez por fila", () => {
    const html = renderToStaticMarkup(<RankingDesempenoCard referencia={referencia([cadena({})])} aulaFrame={[]} />);
    expect(html.split("A2025-00-004").length - 1).toBe(1);
    expect(html).toContain("A2025-00-009");
    expect(html).toContain("reemplazo");
  });

  it("las celdas sin dato no llevan raya: quedan vacías", () => {
    const html = renderToStaticMarkup(<RankingDesempenoCard referencia={referencia([cadena({})])} aulaFrame={[]} />);
    const cuerpo = html.slice(html.indexOf("<tbody>"));
    expect(cuerpo).not.toContain("—");
    // QA final, 11: tipo y ciclo sin dato en ninguna fila ya no se muestran
    // como columnas vacías; el encabezado dice la causa.
    expect(html).not.toContain(">Tipo<");
    expect(html).toContain("que todavía no está construido.");
  });
});
