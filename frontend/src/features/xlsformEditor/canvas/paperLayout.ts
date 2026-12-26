// =============================================================================
// canvas/paperLayout.ts — opciones del select «Disposición impresa» (paper_layout)
// =============================================================================
// `paper_layout` era texto libre. El select ofrece solo lo que el motor
// respeta (reporte_formulario_pdf.R): `full`/`wide` imprimen la pregunta a todo
// el ancho, `all_choices` fuerza la lista completa aunque pase el máximo de
// opciones y `horizontal`/`vertical` deciden si las opciones van en fila (la
// escala Likert, reporte_formulario_escala_pdf.R) o en lista; vacío = automático.
// El select los nombra en castellano, sin el código (hallazgo 23). Un valor que la fila ya traiga y no esté en la lista se ofrece
// tal cual como opción extra: no se descarta en silencio.
// =============================================================================

export type OpcionLayoutImpreso = { valor: string; rotulo: string };

export const OPCIONES_LAYOUT_IMPRESO: readonly OpcionLayoutImpreso[] = [
  { valor: "", rotulo: "Automático" },
  { valor: "full", rotulo: "A todo el ancho" },
  { valor: "all_choices", rotulo: "Todas las opciones" },
  { valor: "horizontal", rotulo: "Opciones en fila" },
  { valor: "vertical", rotulo: "Opciones en lista" },
];

/** Valores que el motor respeta pero el select no ofrece: se muestran con su nombre si la fila ya los trae. */
const ROTULOS_HEREDADOS: Readonly<Record<string, string>> = {
  wide: "A todo el ancho",
  choices: "Todas las opciones",
  full_choices: "Todas las opciones",
};

/** Opciones del select para el valor actual de la fila. */
export function opcionesLayoutImpreso(actual: string | null | undefined): OpcionLayoutImpreso[] {
  const valor = (actual ?? "").trim();
  const conocida = OPCIONES_LAYOUT_IMPRESO.some((o) => o.valor === valor);
  if (conocida) return [...OPCIONES_LAYOUT_IMPRESO];
  const heredado = ROTULOS_HEREDADOS[valor];
  return [...OPCIONES_LAYOUT_IMPRESO, { valor, rotulo: heredado ?? `${valor} (valor de la fila)` }];
}
