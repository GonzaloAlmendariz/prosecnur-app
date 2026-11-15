/**
 * Etiquetas visibles de la pestaña Población (oleada 3b, ítem 2).
 *
 * - El sexo se nombra con la etiqueta que declara Variables y, si no hay
 *   mapeo guardado, con "Hombres"/"Mujeres" reconocidos desde el código, la
 *   misma regla que ya usan la leyenda y los colores de los gráficos. Antes la
 *   lectura rápida decía "M".
 * - El ciclo llega del perfil como "5.0" cuando la columna es numérica; en el
 *   eje se lee como "5".
 */
import type { CalcMuestraWorkspace } from "../../../../api/client";
import { findWorkspaceCategoryMapping } from "../shared/categorias";
import { etiquetaDeSexo } from "../shared/study";
import type { CrossTable } from "./marcoCharts";
import { fmtPct } from "../../sharedCore";

/** Porcentaje con espacio antes del signo, la regla de la casa ("52.6 %"). */
export function fmtPctEspacio(value: number | null | undefined): string {
  return fmtPct(value).replace(/%$/, " %");
}

export function etiquetaSexoVisible(workspace: CalcMuestraWorkspace | undefined, raw: string, column?: string): string {
  const guardada = workspace ? findWorkspaceCategoryMapping(workspace, "sex", raw, column)?.label : undefined;
  const base = (guardada ?? raw ?? "").trim();
  return etiquetaDeSexo(base) || base;
}

/** "5.0" → "5"; cualquier otro texto queda igual. */
export function etiquetaCiclo(label: string): string {
  const m = String(label ?? "").trim().match(/^(-?\d+)\.0+$/);
  return m ? m[1] : label;
}

/** La misma tabla con las columnas de ciclo en enteros; suma si dos colapsan. */
export function tablaConCiclosEnteros(tabla: CrossTable): CrossTable {
  const columnas: string[] = [];
  for (const c of tabla.columns) {
    const e = etiquetaCiclo(c);
    if (!columnas.includes(e)) columnas.push(e);
  }
  return {
    columns: columnas,
    rows: tabla.rows.map((fila) => {
      const values: Record<string, number> = {};
      for (const [c, v] of Object.entries(fila.values)) {
        const e = etiquetaCiclo(c);
        values[e] = (values[e] ?? 0) + (Number.isFinite(v) ? v : 0);
      }
      return { ...fila, values };
    }),
  };
}
