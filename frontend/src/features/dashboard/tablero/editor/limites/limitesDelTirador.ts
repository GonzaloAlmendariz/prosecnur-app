/**
 * Los límites de cada tipo en el tirador de tamaño (decisión del dueño, 2026-11-25; auditoría del editor, E27, E28 y
 * E30): el tirador lee el mínimo de la tabla de capacidad (`modelo/capacidadDeTipos.ts`, `tamanoMinimo` y
 * `alAchicar`) y no el del catálogo.
 *
 * - Hasta el mínimo, el bloque toma el tamaño que pide el puntero.
 * - Más allá del mínimo, si el tipo tiene a qué pasar (una dona pasa a barras, un radar a escala, un mapa a la lista de
 *   áreas), el bloque sigue achicándose hasta el mínimo de esa alternativa y la pista dice a qué pasa. Soltar ahí
 *   cambia el tipo; soltar antes conserva el gráfico.
 * - Si no tiene alternativa, el bloque se detiene en el mínimo y la pista es la frase de la tabla.
 * - Solo cuentan los lados que mueve el asa. Un bloque guardado por debajo de su mínimo no crece ni cambia solo: su
 *   piso es el tamaño que ya tiene.
 *
 * Ningún número ni frase propia: los mínimos, las alternativas y las causas son los de la tabla. Lo único que se
 * escribe aquí es "A este tamaño pasa a ser", que nombra el tipo que la tabla devuelve.
 *
 * Archivo puro: sin React ni stores.
 */

import { alAchicar, altoMinimoDeForma, altoMinimoDeResumen, altoMinimoDeTipo, CAPACIDAD, CAPACIDAD_DE_RESUMENES, tamanoMinimo, tamanoMinimoDelBloque, veredictoDeResumen, type Cantidades, type Celda } from "../../modelo/capacidadDeTipos";
import { esTituloDeSeccion } from "../../modelo/estiloDeBloque";
import { CATALOGO, resumenDe, type Resumen } from "../../modelo/catalogo";
import type { Asa } from "../../modelo/operaciones";
import { TABLERO_COLUMNAS, type Bloque, type TipoBloque } from "../../modelo/tipos";

/** Lo que dice el tirador cuando las preguntas de una escala no caben en menos alto. */
export const CAUSA_ALTO_DE_PREGUNTAS = "La escala necesita más alto para sus preguntas.";

export type TiradorConLimites = {
  /** El gesto ya acotado, en columnas y filas, listo para `previaDeTamano`. */
  dc: number;
  df: number;
  /** El tipo al que pasa el bloque si se suelta aquí; `null` si conserva el suyo. */
  alternativa: TipoBloque | null;
  /** Frase junto a la medida; `null` mientras el tamaño pedido cabe. */
  pista: string | null;
};

/** "A este tamaño pasa a ser barras.": el nombre del tipo, como se escribe dentro de una frase. */
export function textoDeAlternativa(tipo: TipoBloque): string {
  return `A este tamaño pasa a ser ${CATALOGO[tipo].nombre.toLowerCase()}.`;
}

type Ejes = { ancho: boolean; alto: boolean };

const ejesDe = (asa: Asa): Ejes => ({ ancho: asa.includes("e") || asa.includes("w"), alto: asa.includes("n") || asa.includes("s") });

/** El tamaño que pide el puntero, sin mínimos: solo los bordes de la página (12 columnas, fila 0) y una celda. */
function tamanoPedido(p: Bloque["posicion"], asa: Asa, dc: number, df: number): Celda {
  let { ancho, alto } = p;
  if (asa.includes("e")) ancho = Math.min(TABLERO_COLUMNAS - p.col, p.ancho + dc);
  if (asa.includes("w")) ancho = Math.min(p.col + p.ancho, p.ancho - dc);
  if (asa.includes("s")) alto = p.alto + df;
  if (asa.includes("n")) alto = Math.min(p.fila + p.alto, p.alto - df);
  return { ancho: Math.max(1, ancho), alto: Math.max(1, alto) };
}

/** El gesto que deja el bloque en `celda`, en los lados que mueve el asa. */
function gestoHasta(p: Bloque["posicion"], asa: Asa, celda: Celda, dc: number, df: number): { dc: number; df: number } {
  return {
    dc: asa.includes("e") ? celda.ancho - p.ancho : asa.includes("w") ? p.ancho - celda.ancho : dc,
    df: asa.includes("s") ? celda.alto - p.alto : asa.includes("n") ? p.alto - celda.alto : df,
  };
}

/**
 * Lo que el tirador sabe contar de un gráfico de resumen sin sus cifras: cuántas preguntas lleva y, en una línea por
 * nivel, cuántas series (sin ninguna, el motor dibuja una). Lo que llegue de quien llama (opciones y grupos, que salen
 * del resultado, como los públicos de una cobertura) manda.
 */
export function cantidadesDelResumen(consulta: Bloque["consulta"], cantidades: Cantidades): Cantidades {
  const series = consulta?.lineas_nivel ? { series: Math.max(1, consulta.lineas_nivel.series.length) } : {};
  return { preguntas: consulta?.variables.length ?? 0, ...series, ...cantidades };
}

/**
 * El mínimo de un tipo en el tirador: el de la tabla y, en una escala, el alto que piden sus preguntas
 * (`altoMinimoDeTipo`) en el ancho que tiene el bloque. Sin eso una escala de varias preguntas se achicaba hasta
 * quedar más baja que lo que dibuja y crecía por encima de su celda. Una forma que pide más alto que su tipo (columnas,
 * barras agrupadas) lo suma (`altoMinimoDeForma`).
 */
function minimoDelTipo(tipo: TipoBloque, ancho: number, cantidades: Cantidades, forma: number | null): Celda {
  const m = tamanoMinimo(tipo);
  return { ancho: m.ancho, alto: Math.max(altoMinimoDeTipo(tipo, ancho, cantidades), forma ?? 0) };
}

/**
 * Un gráfico de resumen (brecha entre grupos, pregunta filtro con su subpregunta, panorama, fortalezas) tiene sus
 * propios límites (`CAPACIDAD_DE_RESUMENES`, `veredictoDeResumen`) y un alto mínimo que crece con lo que dibuja
 * (`altoMinimoDeResumen`): se detiene en ese mínimo con su frase. No tiene a qué pasar por tamaño. Si sus cantidades
 * no caben en sus topes, la pista dice esa causa.
 */
function tiradorDeResumen(resumen: Resumen, p: Bloque["posicion"], asa: Asa, dc: number, df: number, cantidades: Cantidades): TiradorConLimites {
  const c = CAPACIDAD_DE_RESUMENES[resumen];
  const minAlto = altoMinimoDeResumen(resumen, cantidades);
  const ejes = ejesDe(asa);
  const pedido = tamanoPedido(p, asa, dc, df);
  const piso: Celda = { ancho: Math.min(c.minAncho, p.ancho), alto: Math.min(minAlto, p.alto) };
  const pasa = (ejes.ancho && pedido.ancho < piso.ancho) || (ejes.alto && pedido.alto < piso.alto);
  if (!pasa) return { dc, df, alternativa: null, pista: null };
  const enLosEjes: Celda = { ancho: ejes.ancho ? pedido.ancho : Math.max(p.ancho, c.minAncho), alto: ejes.alto ? pedido.alto : Math.max(p.alto, minAlto) };
  const v = veredictoDeResumen(resumen, enLosEjes, cantidades);
  // La tabla mide su alto fijo; lo que dibuja el resumen puede pedir más, y entonces la frase es la de su tamaño.
  const pista = !v.cabe ? v.causa : enLosEjes.ancho < c.minAncho || enLosEjes.alto < minAlto ? c.causaDeTamano : null;
  if (!pista) return { dc, df, alternativa: null, pista: null };
  const celda = { ancho: Math.max(pedido.ancho, piso.ancho), alto: Math.max(pedido.alto, piso.alto) };
  return { ...gestoHasta(p, asa, celda, dc, df), alternativa: null, pista };
}

export function tiradorConLimites(
  bloque: Pick<Bloque, "tipo" | "posicion"> & { consulta?: Bloque["consulta"]; aspecto?: Bloque["aspecto"] },
  asa: Asa,
  dc: number,
  df: number,
  cantidades: Cantidades = {},
): TiradorConLimites {
  const p = bloque.posicion;
  const resumen = bloque.consulta ? resumenDe({ consulta: bloque.consulta }) : null;
  if (resumen) return tiradorDeResumen(resumen, p, asa, dc, df, cantidadesDelResumen(bloque.consulta ?? null, cantidades));
  if (bloque.aspecto && esTituloDeSeccion({ tipo: bloque.tipo, aspecto: bloque.aspecto })) return tiradorDeSeccion(tamanoMinimoDelBloque({ tipo: bloque.tipo, aspecto: bloque.aspecto }), p, asa, dc, df);
  const ejes = ejesDe(asa);
  // El ancho del mínimo de alto es el que pedirá el gesto en el eje horizontal, o el que ya tiene.
  const anchoPedido = tamanoPedido(p, asa, dc, df).ancho;
  const forma = bloque.aspecto ? altoMinimoDeForma({ tipo: bloque.tipo, aspecto: bloque.aspecto, consulta: bloque.consulta }) : null;
  const minimo = minimoDelTipo(bloque.tipo, ejes.ancho ? anchoPedido : p.ancho, cantidadesDelResumen(bloque.consulta ?? null, cantidades), forma);
  const pedido = tamanoPedido(p, asa, dc, df);
  // El piso de cada lado: el mínimo del tipo, o el tamaño que ya tiene si se guardó por debajo.
  const piso: Celda = { ancho: Math.min(minimo.ancho, p.ancho), alto: Math.min(minimo.alto, p.alto) };
  const pasa = (ejes.ancho && pedido.ancho < piso.ancho) || (ejes.alto && pedido.alto < piso.alto);
  if (!pasa) return { dc, df, alternativa: null, pista: null };

  // El lado que no se mueve no decide: se mira como si cumpliera el mínimo.
  const enLosEjes = (c: Celda): Celda => ({ ancho: ejes.ancho ? c.ancho : Math.max(p.ancho, minimo.ancho), alto: ejes.alto ? c.alto : Math.max(p.alto, minimo.alto) });
  const respuesta = alAchicar(bloque.tipo, enLosEjes(pedido), cantidades);
  // Las preguntas de una escala piden más alto que la tabla: el bloque se detiene en el que piden.
  const porForma = forma !== null && minimo.alto === forma && forma > CAPACIDAD[bloque.tipo].minAlto;
  const porPreguntas = ejes.alto && pedido.alto < piso.alto && minimo.alto > CAPACIDAD[bloque.tipo].minAlto && !(ejes.ancho && pedido.ancho < piso.ancho);
  if (respuesta.permitido) {
    if (!porPreguntas) return { dc, df, alternativa: null, pista: null };
    const celda = { ancho: Math.max(pedido.ancho, piso.ancho), alto: piso.alto };
    return { ...gestoHasta(p, asa, celda, dc, df), alternativa: null, pista: porForma ? CAPACIDAD[bloque.tipo].causaDeTamano : CAUSA_ALTO_DE_PREGUNTAS };
  }

  // Con alternativa, el bloque se achica hasta el mínimo de ella.
  const conAlternativa = respuesta.alternativa ?? alternativaHastaSuMinimo(bloque.tipo, enLosEjes(pedido), cantidades);
  if (conAlternativa) {
    const suMinimo = tamanoMinimo(conAlternativa);
    const celda = { ancho: Math.max(pedido.ancho, suMinimo.ancho), alto: Math.max(pedido.alto, suMinimo.alto) };
    return { ...gestoHasta(p, asa, celda, dc, df), alternativa: conAlternativa, pista: textoDeAlternativa(conAlternativa) };
  }

  const celda = { ancho: Math.max(pedido.ancho, piso.ancho), alto: Math.max(pedido.alto, piso.alto) };
  return { ...gestoHasta(p, asa, celda, dc, df), alternativa: null, pista: porPreguntas ? CAUSA_ALTO_DE_PREGUNTAS : respuesta.causa };
}

/** Un título de sección no dibuja datos: se detiene en su mínimo (una fila) sin frase ni alternativa. */
function tiradorDeSeccion(minimo: Celda, p: Bloque["posicion"], asa: Asa, dc: number, df: number): TiradorConLimites {
  const pedido = tamanoPedido(p, asa, dc, df);
  const celda = { ancho: Math.max(pedido.ancho, Math.min(minimo.ancho, p.ancho)), alto: Math.max(pedido.alto, Math.min(minimo.alto, p.alto)) };
  if (celda.ancho === pedido.ancho && celda.alto === pedido.alto) return { dc, df, alternativa: null, pista: null };
  return { ...gestoHasta(p, asa, celda, dc, df), alternativa: null, pista: null };
}

/**
 * Cuando el puntero baja incluso del mínimo de la alternativa, `alAchicar` ya no la devuelve (no cabe): se pregunta
 * otra vez con la celda puesta en ese mínimo, para que el bloque se detenga ahí siendo la alternativa.
 */
function alternativaHastaSuMinimo(tipo: TipoBloque, celda: Celda, cantidades: Cantidades): TipoBloque | null {
  const otra = CAPACIDAD[tipo].siNoCabe;
  if (!otra) return null;
  const suMinimo = tamanoMinimo(otra);
  const respuesta = alAchicar(tipo, { ancho: Math.max(celda.ancho, suMinimo.ancho), alto: Math.max(celda.alto, suMinimo.alto) }, cantidades);
  return respuesta.permitido ? null : respuesta.alternativa;
}
