// Formato del informe en Identidad (fase 3 del frente de formato, 2026-12-06): línea del pie, separador de sección y
// portada. Contrato con el motor: `estilo_cliente.formato_informe` (api/R/graficos_formato_informe.R), que entra a
// `presets$base` al exportar. Lo que sigue el formato elegido no se guarda. Puro: se prueba sin DOM.

import type { EstiloCliente } from "../../../api/graficosEstilo";

export type ClaveFormatoInforme =
  | "pie_linea" | "pie_linea_color"
  | "seccion_estilo" | "seccion_color"
  | "portada_fondo" | "portada_titulo_color" | "portada_mayusculas" | "portada_acento" | "portada_filete" | "portada_logos"
  | "barra_fondo" | "color_top_two_box" | "cifra_barra" | "inicio_grafico" | "capitulo_pie";

export type FormatoInforme = Partial<Record<ClaveFormatoInforme, string>>;

/** Opciones de las claves que no son color; la primera es la que se muestra cuando la clave no está elegida. */
export const OPCIONES_FORMATO = {
  seccion_estilo: [
    { clave: "ilustracion", rotulo: "Ilustración" },
    { clave: "barra", rotulo: "Barra" },
    { clave: "banda", rotulo: "Banda" },
  ],
  portada_logos: [
    { clave: "arriba", rotulo: "Arriba" },
    { clave: "pie", rotulo: "Al pie" },
  ],
  // Las barras sueltas (agrupadas, categóricas y cobertura) de todo el informe, en PPT y Word (graficos_formato_informe.R).
  barra_fondo: [
    { clave: "con", rotulo: "Con barra de fondo" },
    { clave: "sin", rotulo: "Sin barra de fondo" },
  ],
  // El porcentaje de las barras: dentro, y afuera solo el que no entra, o siempre al lado (lamina_inicio.R).
  cifra_barra: [
    { clave: "dentro", rotulo: "Dentro de la barra" },
    { clave: "fuera", rotulo: "Al lado de la barra" },
  ],
} as const;

/** Dónde empiezan los gráficos de todas las láminas (`corto`: con rótulos de una línea), en cm desde el borde izquierdo (`.FORMATO_INFORME_NUMEROS` del motor). */
export const INICIO_GRAFICO = { min: 9.9, max: 16.5, corto: 9.1, defecto: 13.2 } as const;

export const COLORES_FORMATO: readonly { clave: ClaveFormatoInforme; rotulo: string; defecto: string }[] = [
  { clave: "pie_linea_color", rotulo: "Línea", defecto: "#D5D9DF" },
  { clave: "seccion_color", rotulo: "Número, antetítulo y franja", defecto: "#CA5651" },
  { clave: "portada_fondo", rotulo: "Fondo", defecto: "#F2F2F2" },
  { clave: "portada_titulo_color", rotulo: "Título", defecto: "#081F5C" },
  { clave: "portada_acento", rotulo: "Antetítulo", defecto: "#CA5651" },
  // Sin color propio, el filete toma el del antetítulo (lamina_portada_formato.R).
  { clave: "portada_filete", rotulo: "Filete", defecto: "#CA5651" },
  // La columna Top Two Box de todos los gráficos, en PPT y Word (lamina_color_box.R); un gráfico puede llevar el suyo.
  { clave: "color_top_two_box", rotulo: "Columna Top Two Box", defecto: "#3B7A2A" },
];

const CLAVES = new Set<string>([
  "pie_linea", "pie_linea_color", "seccion_estilo", "seccion_color",
  "portada_fondo", "portada_titulo_color", "portada_mayusculas", "portada_acento", "portada_filete", "portada_logos", "barra_fondo",
  "color_top_two_box", "cifra_barra", "inicio_grafico", "capitulo_pie",
]);

export function leerFormatoInforme(e: EstiloCliente): FormatoInforme {
  const crudo = e.formato_informe;
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return {};
  const out: FormatoInforme = {};
  for (const [k, v] of Object.entries(crudo as Record<string, unknown>)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (!CLAVES.has(k)) continue;
    if (typeof s === "string" && s.trim()) out[k as ClaveFormatoInforme] = s.trim();
    else if (typeof s === "number" && Number.isFinite(s)) out[k as ClaveFormatoInforme] = String(s);
  }
  return out;
}

/** Fija una clave o, con `undefined`, la quita; sin claves el bloque no se guarda. */
export function conFormatoInforme(e: EstiloCliente, clave: ClaveFormatoInforme, valor: string | undefined): EstiloCliente {
  const f = { ...leerFormatoInforme(e) };
  if (valor === undefined) delete f[clave]; else f[clave] = valor;
  const out: EstiloCliente = { ...e };
  if (Object.keys(f).length) out.formato_informe = f; else delete out.formato_informe;
  return out;
}

/** Lo de las barras vive en el mismo bloque pero tiene su propia sección: "Restablecer" de la portada no lo toca. */
const SOLO_BARRAS: ReadonlySet<ClaveFormatoInforme> = new Set(["barra_fondo", "color_top_two_box", "cifra_barra", "inicio_grafico"]);

/** El color de la columna Top Two Box de todo el informe: el elegido o el verde del estándar. */
export function colorTopTwoBoxDelInforme(e: EstiloCliente): string {
  return leerFormatoInforme(e).color_top_two_box ?? COLORES_FORMATO.find((c) => c.clave === "color_top_two_box")!.defecto;
}

/** Quita la portada, el separador y el pie elegidos; conserva la barra de fondo y el color del Top Two Box. */
export function sinFormatoInforme(e: EstiloCliente): EstiloCliente {
  const f = leerFormatoInforme(e);
  const queda: FormatoInforme = {};
  for (const k of SOLO_BARRAS) if (f[k]) queda[k] = f[k];
  const out: EstiloCliente = { ...e };
  if (Object.keys(queda).length) out.formato_informe = queda; else delete out.formato_informe;
  return out;
}

/** Portada, separador o pie con algo elegido (lo de las barras se cuenta aparte). */
export function formatoInformeModificado(e: EstiloCliente): boolean {
  return Object.keys(leerFormatoInforme(e)).some((k) => !SOLO_BARRAS.has(k as ClaveFormatoInforme));
}

/**
 * Presets con el formato del informe dentro de `base`, igual que los arma el motor al exportar. Lo usa "Guardar como
 * formato" para que el formato guardado lleve la portada, el separador y el pie elegidos y los reproduzca en otro estudio.
 */
export function presetsConFormatoInforme(
  presets: Record<string, Record<string, unknown>>, e: EstiloCliente,
): Record<string, Record<string, unknown>> {
  const f = leerFormatoInforme(e);
  if (!Object.keys(f).length) return presets;
  // Igual que `.graficos_formato_informe_presets`: una clave que los presets ya traen (plana o en `args`) manda.
  const base: Record<string, unknown> = { ...(presets.base ?? {}) };
  const args = base.args && typeof base.args === "object" ? (base.args as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(f)) if (base[k] === undefined && args[k] === undefined) base[k] = v;
  return { ...presets, base };
}
