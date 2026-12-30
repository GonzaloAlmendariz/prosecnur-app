// La forma de dibujo de "Barras" (2026-12-29): barras en el orden elegido, lista ordenada o líneas y círculos. Las dos
// últimas son el graficador `p_lollipop`, que ya no se ofrece aparte en el catálogo. Elegir otra forma cambia el
// graficador y traduce los ajustes que dicen lo mismo con otro nombre; una lámina guardada no cambia. Módulo puro.

import type { GraficadorMetadata, GraficadorRef } from "../../../../api/graficos";
import { compatibleGraficadorRef } from "../../GraficosLibrariesHost";

export type FormaDeDibujo = "barras" | "lista" | "puntos";

const BARRAS = "p_barras_categoricas", LISTA = "p_lollipop";

export const FORMAS_DE_DIBUJO: readonly { value: FormaDeDibujo; label: string; hint: string }[] = [
  { value: "barras", label: "Barras", hint: "En el orden del formulario o por frecuencia, hasta diez respuestas." },
  { value: "lista", label: "Lista ordenada", hint: "De la más a la menos mencionada; admite preguntas de varias respuestas." },
  { value: "puntos", label: "Líneas y círculos", hint: "La lista ordenada, con una línea y un círculo por respuesta." },
];

export const llevaFormaDeDibujo = (graficador: string): boolean => graficador === BARRAS || graficador === LISTA;

export const formaDeDibujo = (g: GraficadorRef): FormaDeDibujo => {
  if (g.graficador !== LISTA) return "barras";
  const enOverrides = (g.args?.overrides as Record<string, unknown> | undefined)?.dibujo;
  return (g.args?.dibujo ?? enOverrides) === "puntos" ? "puntos" : "lista";
};

/** Lo que dice el mismo ajuste con el nombre del otro graficador. La lista se elige para ordenar: el orden del formulario
 *  de Barras no pasa a ella, y el de la lista sí vuelve a Barras. */
function traducidos(args: Readonly<Record<string, unknown>>, aLista: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (aLista) {
    if (args.orden_barras === "menor_mayor") out.orden = "menor_mayor";
    if (args.max_categorias !== undefined) out.top_n = args.max_categorias;
  } else {
    if (args.orden !== undefined) out.orden_barras = args.orden === "declarado" ? "instrumento" : args.orden;
    if (args.top_n !== undefined) out.max_categorias = args.top_n;
  }
  return out;
}

/** El gráfico con otra forma de dibujo; `metas` son las fichas del registro. */
export function conFormaDeDibujo(g: GraficadorRef, forma: FormaDeDibujo, metas: Readonly<Record<string, GraficadorMetadata | undefined>>): GraficadorRef {
  const destino = forma === "barras" ? BARRAS : LISTA, meta = metas[destino];
  if (!meta) return g;
  const salida: GraficadorRef = g.graficador === destino ? { ...g, args: { ...(g.args ?? {}) } }
    : compatibleGraficadorRef(meta, { ...g, args: { ...(g.args ?? {}), ...traducidos(g.args ?? {}, destino === LISTA) } });
  if (destino === LISTA) {
    // Un `overrides.dibujo` guardado mandaría sobre lo que se acaba de elegir.
    const { dibujo: _fuera, ...overrides } = (salida.args?.overrides ?? {}) as Record<string, unknown>;
    salida.args = { ...salida.args, dibujo: forma === "puntos" ? "puntos" : "barras", ...(salida.args?.overrides ? { overrides } : {}) };
  }
  return salida;
}
