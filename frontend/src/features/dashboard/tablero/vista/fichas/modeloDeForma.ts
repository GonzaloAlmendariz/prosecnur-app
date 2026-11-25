/**
 * "Ver como" y los grupos de un gráfico comparado (diseño de comparar gráficos, secciones 3.2 y 3.4; prototipo
 * `navegador.js`, `abrirVer` y `abrirGrupos`, y `formas.js`, `verComo` y `gruposElegidos`): las dos fichas que van junto a
 * "Comparar por" sobre el gráfico comparado.
 *
 * - Forma: dice la que se ve ("Barras pegadas") y abre las que la regla ofrece para ese gráfico y ese número de grupos
 *   (`verComo`), cada una con su miniatura; la automática va marcada como tal y las que no se pueden, apagadas con su
 *   causa. Solo se ofrecen las que la app dibuja en ese tipo de gráfico; con menos de dos, no hay ficha.
 * - Grupos: dice cuántos se ven ("2 grupos", "12 de 16 grupos") y abre la lista de todos, en el orden del cuestionario,
 *   para elegir cuáles se comparan. De partida, los 12 de mayor base, nunca por su cifra. Al menos 2 y hasta 12.
 *
 * Lo elegido vive mientras dura la respuesta en vivo; no se guarda en la escena (decisión 4 del dueño): al guardarla
 * vuelve a la forma y a los grupos de partida, y el aviso de guardar lo dice (`avisoAlGuardar`).
 *
 * Archivo puro: no calcula ninguna cifra. Lo prueba `modeloDeForma.test.ts`.
 */

import { formatoCasos } from "../../modelo/formato";
import { gruposElegidos, MAX_GRUPOS, NOMBRES, verComo, type ContextoDeForma, type FormaDeComparar, type TipoDeComparar } from "../../escenas/formaComparada";

/** Lo que eligió el lector para un gráfico comparado. `null` en un campo: lo de partida. */
export type EleccionDeForma = {
  /** La pregunta de comparar con que se eligió: con otra, la elección no vale. */
  variable: string;
  forma: FormaDeComparar | null;
  grupos: readonly string[] | null;
};

/** Un grupo de la pregunta de comparar, con sus casos (0: sin casos; `null`: base desconocida). */
export type GrupoOfrecido = { codigo: string; etiqueta: string; base: number | null };

/** Lo que un gráfico comparado dice de sí a sus fichas. */
export type OfertaDeForma = {
  /** Clave de la entrada en la escena. */
  clave: string;
  variable: string;
  /** El contexto de la regla con los grupos que se ven. */
  contexto: ContextoDeForma;
  /** La forma que se ve. */
  dibujada: FormaDeComparar;
  /** Sus cifras se piden por partes (grupo por grupo, por ítem o por mapa). */
  porPartes: boolean;
  /** Todos los grupos de la pregunta, en el orden del cuestionario. */
  grupos: readonly GrupoOfrecido[];
  /** Códigos de los grupos que se ven. */
  vistos: readonly string[];
};

const CON_CRUCE_COMUNES: readonly FormaDeComparar[] = ["pegadas", "puntos", "apiladas", "calor", "calorGirado"];

/** Formas que la app dibuja desde un cruce, por tipo (`BloqueDeEscena.tsx`, `ComparadoDibujado`). */
const DESDE_EL_CRUCE: Readonly<Partial<Record<TipoDeComparar, readonly FormaDeComparar[]>>> = {
  dona: ["donas", ...CON_CRUCE_COMUNES, "tabla"],
  barras: [...CON_CRUCE_COMUNES, "tabla"],
  multiple: [...CON_CRUCE_COMUNES, "tabla"],
  ranking: [...CON_CRUCE_COMUNES, "tabla"],
  escala: [...CON_CRUCE_COMUNES, "tabla"],
  tabla: [...CON_CRUCE_COMUNES, "tabla"],
  bateria: [...CON_CRUCE_COMUNES, "tabla"],
  tablaBateria: [...CON_CRUCE_COMUNES, "tabla"],
  radar: ["superpuestas", "paneles", "puntos", "calor", "calorGirado", "tabla"],
  cifra: ["cifras", "lista"],
  promedio: ["cifras", "lista"],
  hallazgo: ["cifras", "lista"],
};

/** Formas que la app dibuja con lo pedido por partes, por tipo (`ComparadoPorPartes.tsx`). */
const POR_PARTES: Readonly<Partial<Record<TipoDeComparar, readonly FormaDeComparar[]>>> = {
  media: ["cifras", "lista"],
  fila: ["tabla"],
  lineas: ["superpuestas", "paneles", "calor", "calorGirado"],
  lineasVarias: ["paneles"],
  dispersion: ["emparejados", "paneles"],
  cruce: ["paneles"],
  mapaCalor: ["paneles"],
  mapa: ["paneles", "puntos", "pegadas", "apiladas", "calor", "calorGirado"],
  cobertura: ["paneles", "puntos", "pegadas", "apiladas", "calor", "calorGirado"],
  areas: ["puntos", "pegadas", "calor", "calorGirado"],
  areasCobertura: ["puntos", "pegadas", "calor", "calorGirado"],
};

/** ¿La app dibuja la forma `f` en este tipo de gráfico, por la vía de sus cifras? */
export function seDibuja(f: FormaDeComparar, tipo: TipoDeComparar, porPartes: boolean): boolean {
  return ((porPartes ? POR_PARTES : DESDE_EL_CRUCE)[tipo] ?? []).includes(f);
}

const mismaForma = (a: FormaDeComparar, b: FormaDeComparar): boolean => a === b || (a.startsWith("calor") && b.startsWith("calor"));

/** Una forma en la lista "Ver como". */
export type FormaEnLaLista = {
  forma: FormaDeComparar;
  nombre: string;
  /** Por qué no se puede, o `null`. */
  causa: string | null;
  automatica: boolean;
  /** Es la que se ve. */
  marcada: boolean;
};

/** Las formas de la lista "Ver como": las que la regla ofrece y la app dibuja, con su causa y la que se ve marcada. */
export function formasDeLaLista(o: Pick<OfertaDeForma, "contexto" | "dibujada" | "porPartes">): FormaEnLaLista[] {
  return verComo(o.contexto)
    .filter((x) => seDibuja(x.forma, o.contexto.tipo, o.porPartes))
    .map((x) => ({ forma: x.forma, nombre: x.nombre, causa: x.causa, automatica: x.auto, marcada: mismaForma(x.forma, o.dibujada) }));
}

/** ¿Va la ficha de la forma? Con dos formas o más en la lista. */
export const hayFichaDeForma = (o: Pick<OfertaDeForma, "contexto" | "dibujada" | "porPartes">): boolean => formasDeLaLista(o).length >= 2;

/** Lo que dice la ficha de la forma: el nombre de la que se ve. */
export const textoDeLaForma = (o: Pick<OfertaDeForma, "dibujada">): string => (o.dibujada === "sustitucion" ? "Forma" : NOMBRES[o.dibujada]);

/** La ficha de la forma va llena si la que se ve no es la automática. */
export const formaLlena = (o: Pick<OfertaDeForma, "contexto" | "dibujada" | "porPartes">): boolean => formasDeLaLista(o).some((x) => x.marcada && !x.automatica);

/** La forma más larga que puede decir la ficha: reserva su ancho, así elegir otra no mueve a las demás fichas. */
export const reservaDeLaForma = (o: Pick<OfertaDeForma, "contexto" | "dibujada" | "porPartes">): string =>
  formasDeLaLista(o)
    .map((x) => x.nombre)
    .reduce((a, b) => (b.length > a.length ? b : a), textoDeLaForma(o));

const conCasos = (g: GrupoOfrecido): boolean => g.base === null || g.base > 0;

/** Lo que dice la ficha de los grupos: "2 grupos" o, si no se ven todos, "12 de 16 grupos". */
export function textoDeLosGrupos(o: Pick<OfertaDeForma, "grupos" | "vistos">): string {
  const con = o.grupos.filter(conCasos).length;
  const vistos = o.vistos.length;
  if (vistos < con) return `${vistos} de ${con} grupos`;
  return `${con} ${con === 1 ? "grupo" : "grupos"}`;
}

/** La ficha de los grupos va llena si no se ven todos los que tienen casos. */
export const gruposLlenos = (o: Pick<OfertaDeForma, "grupos" | "vistos">): boolean => o.vistos.length < o.grupos.filter(conCasos).length;

export const CAUSA_SIN_CASOS = "Sin casos.";
export const CAUSA_AL_MENOS_DOS = "Al menos 2 grupos.";
export const CAUSA_HASTA_DOCE = `Hasta ${MAX_GRUPOS} grupos.`;

/** Un grupo en la lista de la ficha. */
export type GrupoEnLaLista = { codigo: string; etiqueta: string; detalle: string | null; marcado: boolean; causa: string | null };

/** La lista de los grupos: todos, en el orden del cuestionario, con los que se ven marcados y los que no se pueden con su causa. */
export function gruposDeLaLista(o: Pick<OfertaDeForma, "grupos" | "vistos">): GrupoEnLaLista[] {
  const vistos = new Set(o.vistos);
  return o.grupos.map((g) => {
    const marcado = vistos.has(g.codigo);
    const causa = !conCasos(g) ? CAUSA_SIN_CASOS : marcado && vistos.size <= 2 ? CAUSA_AL_MENOS_DOS : !marcado && vistos.size >= MAX_GRUPOS ? CAUSA_HASTA_DOCE : null;
    return { codigo: g.codigo, etiqueta: g.etiqueta, detalle: g.base !== null && g.base > 0 ? formatoCasos(g.base) : null, marcado, causa };
  });
}

/** Los grupos de partida: los 12 de mayor base, en el orden del cuestionario (`gruposElegidos`). */
export function gruposDePartida(grupos: readonly GrupoOfrecido[]): string[] {
  return gruposElegidos(grupos.filter(conCasos).map((g) => ({ cod: g.codigo, base: g.base ?? 0.5 }))).map((g) => g.cod);
}

/**
 * Los grupos tras marcar o desmarcar uno, en el orden del cuestionario. `null` si quedan los de partida (no hay nada que
 * recordar); la misma lista si el cambio no se puede (sin casos, menos de 2 o más de 12).
 */
export function alternarGrupo(o: Pick<OfertaDeForma, "grupos" | "vistos">, codigo: string): string[] | null {
  const g = gruposDeLaLista(o).find((x) => x.codigo === codigo);
  if (!g || g.causa) return [...o.vistos];
  const nuevos = o.grupos.filter((x) => (x.codigo === codigo ? !g.marcado : o.vistos.includes(x.codigo))).map((x) => x.codigo);
  const partida = gruposDePartida(o.grupos);
  return nuevos.length === partida.length && nuevos.every((c, i) => c === partida[i]) ? null : nuevos;
}

/** La elección tras pedir una forma: la automática no se recuerda. `null` si no queda nada elegido. */
export function eleccionConForma(previa: EleccionDeForma | null | undefined, variable: string, f: FormaEnLaLista): EleccionDeForma | null {
  const grupos = previa && previa.variable === variable ? previa.grupos : null;
  const forma = f.automatica ? null : f.forma;
  return forma || grupos ? { variable, forma, grupos } : null;
}

/** La elección tras cambiar los grupos. `null` si no queda nada elegido. */
export function eleccionConGrupos(previa: EleccionDeForma | null | undefined, variable: string, grupos: readonly string[] | null): EleccionDeForma | null {
  const forma = previa && previa.variable === variable ? previa.forma : null;
  return forma || grupos ? { variable, forma, grupos } : null;
}

/**
 * Lo que el aviso de "Guardar como escena" añade si se eligió una forma o unos grupos: la escena guardada usa los de
 * partida (decisión 4 del dueño). Vacío si no se eligió nada con la pregunta de comparar que se guarda.
 */
export function avisoAlGuardar(elecciones: readonly EleccionDeForma[], variable: string | null): string {
  const vigentes = variable ? elecciones.filter((e) => e.variable === variable) : [];
  const forma = vigentes.some((e) => e.forma !== null);
  const grupos = vigentes.some((e) => e.grupos !== null);
  if (forma && grupos) return "La forma y los grupos elegidos no se guardan: la escena queda con los de partida.";
  if (forma) return "La forma elegida no se guarda: la escena queda con la automática.";
  if (grupos) return "Los grupos elegidos no se guardan: la escena queda con los de partida.";
  return "";
}

/** Una firma de la oferta: dos iguales no vuelven a dibujar las fichas. */
export function firmaDeLaOferta(o: OfertaDeForma): string {
  const c = o.contexto;
  return [o.clave, o.variable, o.dibujada, o.porPartes ? "p" : "c", c.tipo, c.g, c.k, c.w, c.h, c.items ?? "", c.series ?? "", o.vistos.join(","), o.grupos.map((g) => `${g.codigo}:${g.base ?? ""}`).join(",")].join("|");
}
