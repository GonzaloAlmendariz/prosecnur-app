// Variables de la base (ADR 0106): lógica pura del panel "Variables de la base".
//
// - El panel direccionable y sus direcciones (`?panel=variables-base&foco=<base>`).
// - El borrador de las columnas que la base trae y el instrumento no declara:
//   cuáles se incorporan y con qué etiquetas.
// - Los rótulos en llano: la regla, el resumen por código, el tipo.
//
// Los componentes sólo pintan; todo lo que decide vive aquí y tiene Vitest.

import type {
  BaseVariables,
  ColumnaADeclarar,
  ColumnaPropia,
  OpcionBase,
  ResumenCalculada,
  TipoColumna,
  VariableCalculada,
} from "../../../api/baseVariables";
import type { VariableDeBase } from "../../../api/equivalencias";
import type { Pregunta } from "../../../api/xlsformEditor";
import type { CodigosObservados } from "../../../api/codigosObservados";
import { codigosConObservados } from "../codigosObservadosModel";
import { conNivel } from "../../../lib/navegacion/direccion";
import type { PanelDeclarado } from "../../../lib/navegacion/paneles";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { textoDeCodigos } from "../indicadorCompuestoModel";

// ---------------------------------------------------------------------------
// Panel y direcciones
// ---------------------------------------------------------------------------

/** `?panel=variables-base&foco=<base>`: columnas propias, calculadas y la marca "ya codificada". */
export const PANEL_VARIABLES_BASE: PanelDeclarado = {
  id: "variables-base",
  label: "Variables de la base",
  clase: "sideover",
};

export function searchConVariablesBase(search: string, base: string): string {
  return conNivel(conNivel(search, "panel", PANEL_VARIABLES_BASE.id), "foco", base || null);
}

// Los enlaces a Carga tienen un solo dueño (`direccionesDeCarga.ts`); se
// reexportan aquí porque Codificación y Segmentos los importan de este módulo.
export { hrefDeclararRetiradas, hrefVariablesBase } from "../direccionesDeCarga";

export type CargaVariablesBase =
  | { tipo: "cargando" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "listo"; datos: BaseVariables };

/** Readiness del panel: `false` sólo mientras lee (AD6). */
export function readinessVariablesBase(carga: CargaVariablesBase, foco: string | null): string {
  if (!foco) return "vacio:sin-base";
  if (carga.tipo === "cargando") return "false";
  if (carga.tipo === "error") return "vacio:error";
  return "true";
}

// ---------------------------------------------------------------------------
// Aviso a las vistas que listan variables
// ---------------------------------------------------------------------------

/** Lo escucha quien muestra el catálogo de una base (Equivalencias). */
export const EVENTO_VARIABLES_BASE = "pulso:base-variables-changed";

export type DetalleVariablesBase = { base: string };

/**
 * Tras declarar o calcular: Analítica relee su fuente, Gráficos suelta su
 * caché de variables (lo hace con `pulso:active-base-changed`) y quien muestre
 * el catálogo de la base lo vuelve a pedir.
 */
export function avisarCambioDeVariables(base: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<DetalleVariablesBase>(EVENTO_VARIABLES_BASE, { detail: { base } }));
  window.dispatchEvent(new Event("pulso:analitica-source-changed"));
  // Ningún oyente lee el detalle: la base activa no cambió, cambió lo que trae.
  window.dispatchEvent(new CustomEvent("pulso:active-base-changed", { detail: { base, motivo: "variables-base" } }));
}

// ---------------------------------------------------------------------------
// Rótulos
// ---------------------------------------------------------------------------

export const ROTULO_TIPO: Record<TipoColumna, string> = {
  select_one: "Categórica",
  integer: "Entero",
  decimal: "Decimal",
  text: "Texto",
  date: "Fecha",
  datetime: "Fecha y hora",
};

/** "1 Sí · 2 No · +3": las primeras opciones y cuántas faltan. */
export function resumenOpciones(opciones: readonly OpcionBase[], max = 3): string {
  if (opciones.length === 0) return "";
  const vistas = opciones.slice(0, max).map((o) => (o.etiqueta && o.etiqueta !== o.codigo ? `${o.codigo} ${o.etiqueta}` : o.codigo));
  const resto = opciones.length - vistas.length;
  return resto > 0 ? `${vistas.join(", ")}, +${resto}` : vistas.join(", ");
}

/** Opciones que sólo traen el código (lo usual al venir de un Excel). */
export function opcionesSinEtiqueta(opciones: readonly OpcionBase[]): boolean {
  return opciones.length > 0 && opciones.every((o) => !o.etiqueta.trim() || o.etiqueta.trim() === o.codigo);
}

export function textoIncorporar(n: number): string {
  if (n === 0) return "Incorporar columnas";
  return n === 1 ? "Incorporar 1 columna" : `Incorporar ${formatoConteo(n)} columnas`;
}

export function textoIncorporadas(n: number): string {
  return n === 1 ? "Se incorporó 1 columna." : `Se incorporaron ${formatoConteo(n)} columnas.`;
}

/** "Alguna de 9 preguntas · sí = 1" / "Recodifica P8 en 4 categorías" / "= 2026 - P8". */
export function reglaLegible(c: Pick<VariableCalculada, "regla" | "variables" | "codigos" | "escala" | "expresion">): string {
  if (c.regla === "indicador") return "Indicador";
  if (c.regla === "formula") return `= ${c.expresion ?? ""}`;
  if (c.regla === "recodificar") {
    const origen = c.variables[0] ?? "una pregunta";
    return `Recodifica ${origen} en ${formatoConteoDe(c.escala.length, "categoría", "categorías")}`;
  }
  const cuantas = c.variables.length === 1 ? c.variables[0] : `Alguna de ${formatoConteo(c.variables.length)} preguntas`;
  return c.codigos.length ? `${cuantas}, sí = ${textoDeCodigos(c.codigos)}` : cuantas;
}

function formatoNumeroCorto(n: number): string {
  return Number.isInteger(n) ? formatoConteo(n) : String(Math.round(n * 100) / 100);
}

/** "Sí 120 · No 300 · Sin dato 5"; una fórmula: "Con valor 2.400 · de 0 a 19 · Sin dato 5". */
export function textoResumen(r: ResumenCalculada): string {
  if (r.numerico) {
    const { n_validos, minimo, maximo } = r.numerico;
    const rango = minimo === null || maximo === null
      ? ""
      : minimo === maximo ? `, ${formatoNumeroCorto(minimo)}` : `, de ${formatoNumeroCorto(minimo)} a ${formatoNumeroCorto(maximo)}`;
    return `Con valor ${formatoConteo(n_validos)}${rango}, Sin dato ${formatoConteo(r.n_sin_dato)}`;
  }
  const partes = r.por_codigo.map((f) => `${f.etiqueta || f.codigo} ${formatoConteo(f.n)}`);
  partes.push(`Sin dato ${formatoConteo(r.n_sin_dato)}`);
  return partes.join(", ");
}

// ---------------------------------------------------------------------------
// Columnas propias
// ---------------------------------------------------------------------------

export type BorradorColumnas = {
  marcadas: readonly string[];
  /** Etiqueta editada por columna; ausente es la propuesta. */
  etiquetas: Readonly<Record<string, string>>;
  /** Etiquetas de opción editadas: `columna -> código -> etiqueta`. */
  opciones: Readonly<Record<string, Readonly<Record<string, string>>>>;
};

export const BORRADOR_COLUMNAS_VACIO: BorradorColumnas = { marcadas: [], etiquetas: {}, opciones: {} };

export type AccionColumnas =
  | { tipo: "marcar"; name: string; marcada: boolean }
  | { tipo: "todas"; names: readonly string[]; marcada: boolean }
  | { tipo: "etiqueta"; name: string; valor: string }
  | { tipo: "opcion"; name: string; codigo: string; valor: string }
  | { tipo: "reiniciar" };

export function reducirColumnas(b: BorradorColumnas, a: AccionColumnas): BorradorColumnas {
  switch (a.tipo) {
    case "marcar": {
      const sin = b.marcadas.filter((n) => n !== a.name);
      return { ...b, marcadas: a.marcada ? [...sin, a.name] : sin };
    }
    case "todas": {
      const sin = b.marcadas.filter((n) => !a.names.includes(n));
      return { ...b, marcadas: a.marcada ? [...sin, ...a.names] : sin };
    }
    case "etiqueta":
      return { ...b, etiquetas: { ...b.etiquetas, [a.name]: a.valor } };
    case "opcion":
      return { ...b, opciones: { ...b.opciones, [a.name]: { ...(b.opciones[a.name] ?? {}), [a.codigo]: a.valor } } };
    case "reiniciar":
      return BORRADOR_COLUMNAS_VACIO;
  }
}

/** Columnas por incorporar (primero) e incorporadas, en el orden de la base. */
export function separarColumnas(extras: readonly ColumnaPropia[]): { pendientes: ColumnaPropia[]; incorporadas: ColumnaPropia[] } {
  return {
    pendientes: extras.filter((c) => !c.declarada),
    incorporadas: extras.filter((c) => c.declarada),
  };
}

export function etiquetaEditada(b: BorradorColumnas, c: ColumnaPropia): string {
  return b.etiquetas[c.name] ?? c.label;
}

/** Opciones con las etiquetas editadas; una vacía cae al código. */
export function opcionesEditadas(b: BorradorColumnas, c: ColumnaPropia): OpcionBase[] {
  const editadas = b.opciones[c.name] ?? {};
  return c.opciones.map((o) => {
    const e = (editadas[o.codigo] ?? o.etiqueta).trim();
    return { codigo: o.codigo, etiqueta: e || o.codigo };
  });
}

/** Lo que se envía: sólo las marcadas que todavía no están incorporadas. */
export function columnasADeclarar(extras: readonly ColumnaPropia[], b: BorradorColumnas): ColumnaADeclarar[] {
  return extras
    .filter((c) => !c.declarada && b.marcadas.includes(c.name))
    .map((c) => {
      const label = etiquetaEditada(b, c).trim() || c.name;
      return c.tipo === "select_one"
        ? { name: c.name, label, tipo: c.tipo, opciones: opcionesEditadas(b, c) }
        : { name: c.name, label, tipo: c.tipo };
    });
}

// ---------------------------------------------------------------------------
// Origen de las preguntas
// ---------------------------------------------------------------------------

export type CategoriaBorrador = { clave: string; codigo: string; etiqueta: string };

/** Un código de la pregunta de origen; `n` si se leyó de la data. */
export type OpcionDeOrigen = OpcionBase & { n?: number | null };

/**
 * Los códigos de la pregunta de origen: los que la data trae, con sus casos
 * (`GET /api/carga/codigos-observados`), más las opciones que nadie eligió.
 * Sin observados, la lista del catálogo y, sin ella, los códigos del mapa guardado.
 */
export function opcionesDeOrigen(
  catalogo: readonly VariableDeBase[],
  variable: string,
  mapa: Readonly<Record<string, string>>,
  observados: CodigosObservados | null = null,
): OpcionDeOrigen[] {
  const delCatalogo = catalogo.find((o) => o.name === variable)?.opciones ?? [];
  const reales = codigosConObservados(delCatalogo, observados);
  if (reales) return reales;
  if (delCatalogo.length) return delCatalogo.map((o) => ({ codigo: o.codigo, etiqueta: o.etiqueta }));
  return Object.keys(mapa).map((codigo) => ({ codigo, etiqueta: "" }));
}

/**
 * Nombre técnico propuesto desde la etiqueta: minúsculas, sin tildes, palabras
 * unidas por "_", sin conectores, a lo sumo `max` caracteres (32) y empezando por
 * letra. Los segmentos de cruce (ADR 0107) lo usan con menos, para su prefijo.
 * "VBG: recurrió a alguna instancia de la PUCP" → "vbg_recurrio_alguna_instancia".
 */
const CONECTORES = new Set(["a", "al", "de", "del", "la", "las", "el", "los", "en", "y", "o", "u", "e", "con", "por", "para", "que", "se", "su", "sus"]);

export function nombreDesdeEtiqueta(etiqueta: string, max = 32): string {
  // "ñ" pasa a "ni" antes de quitar tildes: "años" no puede quedar "anos".
  const palabras = etiqueta
    .replace(/ñ/gi, "ni")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !CONECTORES.has(w));
  let out = "";
  for (const w of palabras) {
    const siguiente = out ? `${out}_${w}` : w;
    if (siguiente.length > max) break;
    out = siguiente;
  }
  if (!out) return "";
  return /^[a-z]/.test(out) ? out : `v_${out}`.slice(0, max);
}

// ---------------------------------------------------------------------------
// Catálogo de preguntas sin equivalencias
// ---------------------------------------------------------------------------

/**
 * Las preguntas de la base para el editor de calculadas cuando el estudio no
 * tiene equivalencias: salen de la estructura del formulario que publica el
 * motor (`GET /api/carga/instrumento/estructura`), con el mismo recorte que
 * `.equiv_variables_de_base` (sin notas ni grupos) y sus opciones por código.
 * No trae `firma`: el editor no compara escalas.
 */
export function catalogoDesdeEstructura(preguntas: readonly Pregunta[]): VariableDeBase[] {
  const vistos = new Set<string>();
  const out: VariableDeBase[] = [];
  for (const p of preguntas) {
    const tipo = (p.type_raw ?? p.tipo ?? "").trim().split(/\s+/)[0] ?? "";
    if (!p.name || vistos.has(p.name)) continue;
    if (p.tipo === "note" || /^(note|begin_group|end_group|begin_repeat|end_repeat)$/.test(tipo)) continue;
    vistos.add(p.name);
    out.push({
      name: p.name,
      label: p.label ?? "",
      seccion: p.seccion ?? "",
      opciones: (p.choices ?? []).map((c) => ({ codigo: c.name, etiqueta: c.label || c.name })),
    });
  }
  return out;
}
