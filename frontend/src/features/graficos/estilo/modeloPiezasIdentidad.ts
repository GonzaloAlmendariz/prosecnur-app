// Las piezas de la columna de Identidad (ID2 del rediseño, 2026-10-14) con la gramática de estado de la columna de
// partes compartida (`components/ListaPartes`, 2026-10-15): «listo» (check) para lo que ya está decidido o completo,
// «neutro» para lo que sigue por defecto, «aviso» para lo que falta y «conteo» para los íconos subidos. Puro: se prueba
// sin DOM.

import type { EstadoParte, ParteDeLista } from "../../../components/listaPartesModelo";

export type ClavePieza = "colores" | "rotulos" | "logos" | "letra" | "partes" | "iconos";

export type EntradaPiezas = {
  /** Paletas de respuesta a las que les falta algún color (filas de Colores de las respuestas). */
  paletasSinColores: number;
  /** Láminas con algún gráfico que pinta por respuesta y tiene colores pendientes (la cifra del filtro del Informe). */
  laminasSinColores: number;
  conLogos: boolean;
  conLetra: boolean;
  /** Fase 3: portada, separador o línea del pie elegidos en Identidad (`estilo_cliente.formato_informe`). */
  conPartes?: boolean;
  nIconos: number;
  /** U3: rótulos cortos del estudio (`plan.rotulos_cortos`). */
  nRotulos: number;
};

const POR_DEFECTO: EstadoParte = { tono: "neutro", texto: "Por defecto" };

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * G7 (hallazgo 12): Colores cuenta PALETAS y el Informe cuenta LÁMINAS. Cada cifra lleva su base: el detalle dice
 * cuántas paletas tienen colores pendientes y el estado cuántas láminas los usan; si ninguna lámina usa esas paletas,
 * el estado lo dice sin tono de aviso (nada bloquea la exportación).
 */
function coloresPieza(e: EntradaPiezas): ParteDeLista<ClavePieza> {
  if (!e.paletasSinColores) return { clave: "colores", rotulo: "Colores", detalle: "Por escala", estado: { tono: "listo", texto: "Completos" } };
  return {
    clave: "colores", rotulo: "Colores", detalle: `${contar(e.paletasSinColores, "paleta", "paletas")} sin colores`,
    estado: e.laminasSinColores ? { tono: "aviso", texto: contar(e.laminasSinColores, "lámina", "láminas") } : { tono: "neutro", texto: "Ninguna lámina" },
  };
}

export function piezasIdentidad(e: EntradaPiezas): ParteDeLista<ClavePieza>[] {
  return [
    coloresPieza(e),
    { clave: "rotulos", rotulo: "Rótulos cortos", detalle: "Preguntas y categorías",
      estado: e.nRotulos ? { tono: "conteo", texto: String(e.nRotulos) } : POR_DEFECTO },
    { clave: "logos", rotulo: "Logos", detalle: e.conLogos ? "Logos propios" : "Los del formato",
      estado: e.conLogos ? { tono: "listo", texto: "Propios" } : POR_DEFECTO },
    { clave: "letra", rotulo: "Letra", detalle: e.conLetra ? "Tamaño ajustado" : "Tamaño estándar",
      estado: e.conLetra ? { tono: "listo", texto: "Ajustada" } : POR_DEFECTO },
    { clave: "partes", rotulo: "Portada, títulos, sección y pie", detalle: e.conPartes ? "Ajustadas" : "Las del formato",
      estado: e.conPartes ? { tono: "listo", texto: "Ajustadas" } : POR_DEFECTO },
    { clave: "iconos", rotulo: "Íconos propios", detalle: "Objetivo y capítulos", estado: { tono: "conteo", texto: String(e.nIconos) } },
  ];
}

/**
 * Caracteres de detalle que caben en una línea de la columna de Identidad en su ancho más angosto (264 px bajo 1100 px,
 * con el slot ancho de estado: ~143 px de texto a 11,5 px). Medido en la app: un nombre de 26 caracteres cabe justo.
 * Uno más largo pide la variante de dos líneas, que sube TODAS las filas por igual en vez de truncar el nombre.
 */
export const CABE_EN_UNA_LINEA = 26;

export function lineasDelDetalle(partes: readonly ParteDeLista[]): 1 | 2 {
  return partes.some((p) => (p.detalle ?? "").length > CABE_EN_UNA_LINEA) ? 2 : 1;
}
