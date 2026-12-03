// Cuántas veces se repite una repetición (`repeat_count`), leído y escrito desde la ficha (actividad de la
// capacitación, 2026-12-04). Tres formas: lo decide el encuestador (columna vacía), un número fijo, o lo que responde
// una pregunta anterior: su valor (`${n_miembros}`) o cuántas opciones marcó (`count-selected(${servicios})`). Lo que
// no calza en ninguna se conserva tal cual y se muestra como expresión escrita a mano.

import type { BuilderNode, BuilderStructure } from "../../types";

export type CuentaRepeticion =
  | { modo: "encuestador" }
  | { modo: "fijo"; n: number }
  | { modo: "pregunta"; pregunta: string; conteo: boolean }
  | { modo: "mano"; raw: string };

export function leerCuenta(raw: string | null | undefined): CuentaRepeticion {
  const s = (raw ?? "").trim();
  if (!s) return { modo: "encuestador" };
  if (/^\d+$/.test(s)) return { modo: "fijo", n: Number(s) };
  const valor = s.match(/^\$\{([A-Za-z_][\w.-]*)\}$/);
  if (valor) return { modo: "pregunta", pregunta: valor[1]!, conteo: false };
  const conteo = s.match(/^count-selected\(\s*\$\{([A-Za-z_][\w.-]*)\}\s*\)$/);
  if (conteo) return { modo: "pregunta", pregunta: conteo[1]!, conteo: true };
  return { modo: "mano", raw: s };
}

export function escribirCuenta(c: CuentaRepeticion): string {
  switch (c.modo) {
    case "encuestador":
      return "";
    case "fijo":
      return String(Math.max(1, Math.round(c.n)));
    case "pregunta":
      return c.pregunta ? (c.conteo ? `count-selected(\${${c.pregunta}})` : `\${${c.pregunta}}`) : "";
    case "mano":
      return c.raw;
  }
}

/** Una pregunta da el número de vueltas si viene antes de la repetición y es un entero, un cálculo o una selección
 *  múltiple (cuenta las marcadas). Las de adentro de la misma repetición no sirven: aún no se respondieron. */
export function preguntasParaCuenta(structure: BuilderStructure | null, filaRepeticion: number): BuilderNode[] {
  return (structure?.outline ?? []).filter(
    (n) => n.rowIndex < filaRepeticion && ["integer", "calculate", "select_multiple"].includes(n.typeInfo.base),
  );
}

export const cuentaPorConteo = (n: BuilderNode | undefined) => n?.typeInfo.base === "select_multiple";
