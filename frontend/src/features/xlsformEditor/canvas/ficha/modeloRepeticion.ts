// Cuántas veces se repite una repetición (`repeat_count`), leído y escrito desde la ficha (actividad de la
// capacitación, 2026-12-04). Tres formas: lo decide el encuestador (columna vacía), un número fijo, o lo que responde
// una pregunta anterior: su valor (`${n_miembros}`) o cuántas opciones marcó (`count-selected(${servicios})`). Lo que
// no calza en ninguna se conserva tal cual y se muestra como expresión escrita a mano.

import { insertRecord, rowToRecord, setCell } from "../../parsing/sheetUtils";
import type { BuilderNode, BuilderStructure, XlsformEditorWorkbook } from "../../types";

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
 *  múltiple (cuenta las marcadas). Las de adentro de la misma repetición no sirven: aún no se respondieron. Tampoco
 *  las de otra repetición que no contiene a esta (C11, 2026-12-06): tienen una respuesta por vuelta, no una sola. */
export function preguntasParaCuenta(structure: BuilderStructure | null, filaRepeticion: number): BuilderNode[] {
  const contenedoras = repeticionesQueContienen(structure, filaRepeticion);
  return (structure?.outline ?? []).filter((n) => {
    if (n.rowIndex >= filaRepeticion || !["integer", "calculate", "select_multiple"].includes(n.typeInfo.base)) return false;
    const suya = repeticionMasCercana(structure, n.sectionId);
    return suya === null || contenedoras.has(suya);
  });
}

/** Id de la repetición más cercana que contiene una sección, o null. */
function repeticionMasCercana(structure: BuilderStructure | null, seccion: string | null): string | null {
  let id = seccion;
  while (id) {
    const m = structure?.sections.get(id);
    if (!m) return null;
    if (m.kind === "repeat") return m.id;
    id = m.parentId;
  }
  return null;
}

/** Ids de las repeticiones que encierran a la repetición de esa fila (sin contarla a ella). */
function repeticionesQueContienen(structure: BuilderStructure | null, filaRepeticion: number): Set<string> {
  const out = new Set<string>();
  const propia = [...(structure?.sections.values() ?? [])].find((m) => m.kind === "repeat" && m.rowIndex === filaRepeticion);
  let id = propia?.parentId ?? null;
  while (id) {
    const m = structure?.sections.get(id);
    if (!m) break;
    if (m.kind === "repeat") out.add(m.id);
    id = m.parentId;
  }
  return out;
}

export const cuentaPorConteo = (n: BuilderNode | undefined) => n?.typeInfo.base === "select_multiple";

// ---------------------------------------------------------------------------------------------------------------------
// La opción de cada vuelta (mejora del editor tras la capacitación del 2026-12-04). Una repetición contada por una
// selección múltiple da una vuelta por opción marcada; para preguntar por ella hacen falta dos cálculos al inicio de la
// repetición: su código, `selected-at(${x}, position(..) - 1)`, y su texto, `jr:choice-name(${codigo}, '${x}')`. Se
// nombran como la repetición (`programas_codigo`, `programas_nombre`) y se citan en las preguntas como `${...}`.
// ---------------------------------------------------------------------------------------------------------------------

export const formulaCodigoDeVuelta = (pregunta: string) => `selected-at(\${${pregunta}}, position(..) - 1)`;
export const formulaTextoDeVuelta = (codigo: string, pregunta: string) => `jr:choice-name(\${${codigo}}, '\${${pregunta}}')`;

const sinEspacios = (s: string) => s.replace(/\s+/g, "");
const CODIGO = /^selected-at\(\$\{([A-Za-z_][\w.-]*)\},position\(\.\.\)-1\)$/;
const TEXTO = /^jr:choice-name\(\$\{([A-Za-z_][\w.-]*)\},['"]\$\{([A-Za-z_][\w.-]*)\}['"]\)$/;

export type CalculoDeVuelta = { name: string; rowIndex: number; pregunta: string };
export type CalculosDeVuelta = { codigo: CalculoDeVuelta | null; texto: CalculoDeVuelta | null };

/** Los cálculos de la opción de cada vuelta que ya tiene la repetición, mirando solo sus filas directas (position(..)
 *  vale la vuelta solo ahí). `pregunta` es la selección múltiple que citan, que puede no ser la que cuenta hoy. */
export function calculosDeVuelta(structure: BuilderStructure | null, filaRepeticion: number): CalculosDeVuelta {
  const out: CalculosDeVuelta = { codigo: null, texto: null };
  const meta = [...(structure?.sections.values() ?? [])].find((m) => m.kind === "repeat" && m.rowIndex === filaRepeticion);
  if (!structure || !meta) return out;
  const directas = structure.outline.filter((n) => n.sectionId === meta.id && n.typeInfo.base === "calculate" && n.name);
  for (const n of directas) {
    const m = sinEspacios(n.calculation).match(CODIGO);
    if (m && !out.codigo) out.codigo = { name: n.name, rowIndex: n.rowIndex, pregunta: m[1]! };
  }
  for (const n of directas) {
    const m = sinEspacios(n.calculation).match(TEXTO);
    if (m && !out.texto && (!out.codigo || m[1] === out.codigo.name)) out.texto = { name: n.name, rowIndex: n.rowIndex, pregunta: m[2]! };
  }
  // Con una vuelta por cada opción de una lista, el texto se escribe con los textos copiados: `if(${codigo} = 'a', ...)`.
  if (!out.texto && out.codigo) {
    const t = directas.find((n) => sinEspacios(n.calculation).startsWith(`if(\${${out.codigo!.name}}=`));
    if (t) out.texto = { name: t.name, rowIndex: t.rowIndex, pregunta: out.codigo.pregunta };
  }
  return out;
}

/** ¿Faltan los cálculos o citan otra pregunta que la que hoy da las vueltas? */
export function calculosPendientes(c: CalculosDeVuelta, pregunta: string): boolean {
  return !c.codigo || !c.texto || c.codigo.pregunta !== pregunta || c.texto.pregunta !== pregunta;
}

/** Un nombre libre a partir de `base`: `base`, `base_2`, `base_3`… */
function nombreLibre(base: string, ocupados: ReadonlySet<string>): string {
  if (!ocupados.has(base)) return base;
  let k = 2;
  while (ocupados.has(`${base}_${k}`)) k += 1;
  return `${base}_${k}`;
}

/**
 * Crea (o pone al día) los dos cálculos de la vuelta en el borrador: los que faltan van como primeras filas de la
 * repetición; los que ya existen se reescriben con la pregunta que da las vueltas. Devuelve sus nombres.
 */
export function escribirCalculosDeVuelta(
  draft: XlsformEditorWorkbook,
  filaRepeticion: number,
  repeticion: string,
  pregunta: string,
  existentes: CalculosDeVuelta,
): { codigo: string; texto: string } {
  const survey = draft.survey;
  const ocupados = new Set(survey.rows.map((_, i) => (rowToRecord(survey, i).name ?? "").trim()).filter(Boolean));
  const codigo = existentes.codigo?.name ?? nombreLibre(`${repeticion}_codigo`, ocupados);
  ocupados.add(codigo);
  const texto = existentes.texto?.name ?? nombreLibre(`${repeticion}_nombre`, ocupados);
  let filaCodigo: number;
  if (existentes.codigo) {
    filaCodigo = existentes.codigo.rowIndex;
    setCell(survey, filaCodigo, "calculation", formulaCodigoDeVuelta(pregunta));
  } else {
    filaCodigo = filaRepeticion + 1;
    insertRecord(survey, filaCodigo, { type: "calculate", name: codigo, calculation: formulaCodigoDeVuelta(pregunta) });
  }
  if (existentes.texto) {
    // Si el código se acaba de insertar antes, la fila del texto se corrió una.
    const fila = existentes.texto.rowIndex + (!existentes.codigo && existentes.texto.rowIndex >= filaCodigo ? 1 : 0);
    setCell(survey, fila, "calculation", formulaTextoDeVuelta(codigo, pregunta));
  } else {
    insertRecord(survey, filaCodigo + 1, { type: "calculate", name: texto, calculation: formulaTextoDeVuelta(codigo, pregunta) });
  }
  return { codigo, texto };
}
