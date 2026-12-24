/**
 * Capacidad de cada tipo de bloque: el tamaño mínimo en la rejilla en que se lee bien, cuánto dibuja como mucho, la
 * orientación que exige y a qué pasa cuando no cabe o se excede (decisión del dueño del producto, 2026-11-25: la app no
 * ofrece combinaciones que no se van a leer, y un gráfico no hace malabares para entrar donde no cabe).
 *
 * De dónde sale cada límite (medición del 2026-11-25 con el arnés `arnes/barrido.html`, cada tipo dibujado sin esta
 * puerta, en páginas de 944, 1266 y 1340 px; lámina de 1280 por 720):
 * - Tamaño mínimo: el menor ancho en columnas sin texto operativo cortado ni dibujo ilegible en la página de 944 px, la
 *   más angosta de la matriz. Nunca es menor que el del catálogo (`catalogo.ts`, `minAncho` y `minAlto`), que es de
 *   donde lee hoy el tirador del editor. El alto mínimo es el del catálogo salvo en la dona: en los demás tipos una
 *   celda baja no deja de leerse, crece con su contenido.
 *   - Dona, 6 filas: con menos, en una celda angosta (3 y 4 columnas de la página de 944 px) su leyenda de 5 opciones
 *     no cabe bajo el dibujo y hay que desplazarla.
 *   - Líneas, 5 columnas: en 4 (307 px) la base de cada punto se corta bajo el eje ("180 c…").
 *   - Mapas, 5 columnas: en 4 (307 px) el dibujo del país baja a 76 por 111 px; desde 5 conserva 114 por 167 px.
 *   - Mapa de resultado, 10 filas, y mapa de cobertura, 9 (barrido 8 de los bloques, 2026-11-25, commit 4f7429b65): en
 *     una celda de 5 por 6 el de resultado crecía de 108 a 158 px por encima de su celda y el de cobertura de 70 a 104
 *     px; con 9 filas el de resultado aún sobresalía hasta 14 px y el de cobertura ya no.
 *   - Escala, un alto que crece con las preguntas (`altoMinimoDeTipo`): con 5 preguntas en 4 por 3 y en 6 por 3 crecía
 *     hasta unas 3 veces su celda.
 * - Revisión de la guía del Dashboard (2026-12-08, arnés `arnes/barrido.html`, página de 1340 px). En su mínimo, un
 *   bloque muestra su contenido entero o deja filas enteras fuera con "y N más"; si ni una fila con su nota y su base
 *   entra, el mínimo sube:
 *   - Cifra, 3 filas: en 2 (84 px) no entran el rótulo, la cifra y la base bajo el título ("37.1" partido).
 *   - Hallazgo, 4 filas: en 2 la cifra no se ve; en 3 el rótulo de la opción y la frase quedaban fuera.
 *   - Ranking, 4 filas: en 3 la primera fila, con su número y su barra, y la nota "y N más" dejaban la base cortada.
 *   - Escala, 4 filas: con una sola pregunta, la leyenda de las respuestas, la fila y su Top Two Box no entraban en 3;
 *     en 4 columnas pide 5 (`ALTO_DE_ESCALA`).
 *   - Radar, 7 filas: en 6 el dibujo (240 px como mínimo) dejaba la tabla de cifras cortada.
 *   - Líneas, 6 filas: en 5 la leyenda, el dibujo (80 px como mínimo) y los nombres del eje no entraban y el eje quedaba
 *     bajo el borde desvanecido.
 *   - Barras en columnas, cruce en barras agrupadas y barras que comparan bases: ver `altoMinimoDeForma`.
 * - Dona, 5 opciones: indicación directa del dueño.
 * - Radar, de 3 a 8 preguntas: con 9 los ejes dejan de llevar su nombre y pasan a un número que hay que buscar en la
 *   lista; con menos de 3 no hay polígono.
 * - Líneas, 12 puntos por serie y 6 series: con 13 o más puntos el eje nombra uno de cada tres o de cada cinco; 12 es
 *   además el máximo de grupos que el tablero compara (`MAX_GRUPOS` de `escenas/formaComparada.ts`). Con más de 6
 *   series la leyenda repite tonos.
 * - Escala y cruce apilados, 7 respuestas; mapa de calor, 12 grupos: los mismos topes de las barras apiladas y del
 *   mapa de calor comparados (`cabe.apiladas` y `MAX_GRUPOS` de `escenas/formaComparada.ts`).
 * - Dispersión, sin tope: se midió hasta 40 puntos y se lee; desde 13 el nombre de cada punto pasa a su detalle.
 * - Fila de cifras, de 2 a 6: lo que deja armar el editor.
 * - Formas comparadas ("Comparar por") y reparto entre gráfico y tabla: su capacidad ya vive en
 *   `escenas/formaComparada.ts` y en `bloques/comparado/reparto/reparto.ts`. Esta tabla no la duplica: la lee
 *   `bloques/comparado/capacidadDeFormas.ts`, que es por donde pregunta el editor (el modelo no importa de fuera).
 *
 * Quién la consulta: el editor (tirador de tamaño, galería y lista de tipos) y el dibujo del bloque
 * (`bloques/capacidadDelBloque.tsx`), que ante una cantidad fuera de tope dibuja la alternativa o dice la causa.
 *
 * Archivo puro: no calcula ninguna cifra ni mira el documento; recibe el tipo, la celda y las cantidades.
 */

import { CATALOGO, CATALOGO_DE_RESUMENES, type Resumen } from "./catalogo";
import { esTituloDeSeccion, TAMANO_DE_SECCION } from "./estiloDeBloque";
import { BRECHA_GRUPOS, LINEAS_NIVEL_SERIES, TIPOS_BLOQUE, type Bloque, type TipoBloque } from "./tipos";

/**
 * Lo que un bloque dibuja en cantidad, contado en lo que publica el motor: `opciones` de respuesta de la pregunta (o de
 * la escala común de una batería); `preguntas` de una batería; `grupos` de la pregunta que parte el bloque (su cruce);
 * `series` de un gráfico de líneas (una por pregunta) y `cifras` de una fila de cifras.
 */
export const DIMENSIONES = ["opciones", "preguntas", "grupos", "series", "cifras"] as const;
export type Dimension = (typeof DIMENSIONES)[number];
export type Cantidades = Partial<Record<Dimension, number>>;

/** `horizontal`: las filas se leen de izquierda a derecha y el bloque crece hacia abajo; `cuadrada`: un dibujo que toma el menor de sus lados. */
export type Orientacion = "horizontal" | "cuadrada" | "libre";

export type Tope = { minimo?: number; maximo?: number; causa: string };

export type CapacidadDeTipo = {
  /** Mínimo en la rejilla de 12 columnas en que el tipo se lee bien. */
  minAncho: number;
  minAlto: number;
  orientacion: Orientacion;
  /** Topes de cantidad, con la frase que dice el bloque cuando se exceden. */
  topes: Partial<Record<Dimension, Tope>>;
  /** Tipo al que pasa si excede un tope; `null`: no tiene alternativa. */
  siExcede: TipoBloque | null;
  /** Tipo al que pasa si la celda es menor que su mínimo; `null`: no se achica más. */
  siNoCabe: TipoBloque | null;
  /** La frase del bloque cuando su celda es menor que el mínimo y no tiene a qué pasar. */
  causaDeTamano: string;
};

type Datos = Omit<CapacidadDeTipo, "minAncho" | "minAlto"> & { minAncho?: number; minAlto?: number };

const lista = (causaDeTamano: string, extra: Partial<Datos> = {}): Datos => ({ orientacion: "horizontal", topes: {}, siExcede: null, siNoCabe: null, causaDeTamano, ...extra });
const dibujo = (causaDeTamano: string, extra: Partial<Datos> = {}): Datos => ({ orientacion: "cuadrada", topes: {}, siExcede: null, siNoCabe: null, causaDeTamano, ...extra });

/** La tabla. Los mínimos que no se escriben son los del catálogo; los escritos son los que la medición dio mayores. */
const DATOS: Record<TipoBloque, Datos> = {
  cifra: lista("La cifra necesita más espacio.", { orientacion: "libre", minAlto: 3 }),
  fila_cifras: lista("La fila de cifras necesita más ancho.", { topes: { cifras: { minimo: 1, maximo: 6, causa: "Hasta 6 cifras en una fila." } } }),
  barras: lista("Las barras necesitan más espacio."),
  ranking: lista("El ranking necesita más espacio.", { minAlto: 4 }),
  multiple: lista("Las barras necesitan más espacio."),
  escala: lista("La escala necesita más espacio.", { minAlto: 4, topes: { opciones: { maximo: 7, causa: "Hasta 7 respuestas en una escala apilada." } }, siExcede: "tabla" }),
  dona: dibujo("La dona necesita más espacio.", { minAlto: 6, topes: { opciones: { maximo: 5, causa: "Hasta 5 opciones en una dona." } }, siExcede: "barras", siNoCabe: "barras" }),
  cruce: lista("El cruce necesita más ancho.", { topes: { opciones: { maximo: 7, causa: "Hasta 7 respuestas en un cruce apilado." } }, siExcede: "tabla" }),
  mapa_calor: lista("El mapa de calor necesita más ancho.", { topes: { grupos: { maximo: 12, causa: "Hasta 12 grupos en un mapa de calor." } }, siExcede: "tabla" }),
  radar: dibujo("El radar necesita más espacio.", { minAlto: 7, topes: { preguntas: { minimo: 3, maximo: 8, causa: "De 3 a 8 preguntas en un radar." } }, siExcede: "escala", siNoCabe: "escala" }),
  lineas: dibujo("Las líneas necesitan más ancho.", { minAncho: 5, minAlto: 6, orientacion: "horizontal", topes: { series: { maximo: 6, causa: "Hasta 6 series en un gráfico de líneas." }, grupos: { maximo: 12, causa: "Hasta 12 puntos por serie." } }, siExcede: "mapa_calor" }),
  dispersion: dibujo("La dispersión necesita más espacio."),
  histograma: lista("El histograma necesita más espacio.", { orientacion: "libre" }),
  mapa_cobertura: dibujo("El mapa necesita más espacio.", { minAncho: 5, minAlto: 9, orientacion: "libre", siNoCabe: "areas" }),
  mapa_resultado: dibujo("El mapa necesita más espacio.", { minAncho: 5, minAlto: 10, orientacion: "libre", siNoCabe: "areas" }),
  areas: lista("La lista de áreas necesita más espacio."),
  texto: lista("El texto necesita más espacio.", { orientacion: "libre" }),
  hallazgo: lista("El hallazgo necesita más espacio.", { orientacion: "libre", minAlto: 4 }),
  imagen: lista("La imagen necesita más espacio.", { orientacion: "libre" }),
  tabla: lista("La tabla necesita más ancho."),
  ficha_tecnica: lista("La ficha técnica necesita más espacio."),
  corte: lista("El filtro necesita más ancho."),
  comparar: lista("El control necesita más ancho."),
};

export const CAPACIDAD: Readonly<Record<TipoBloque, CapacidadDeTipo>> = Object.fromEntries(
  TIPOS_BLOQUE.map((tipo) => {
    const d = DATOS[tipo];
    return [tipo, { ...d, minAncho: Math.max(CATALOGO[tipo].minAncho, d.minAncho ?? 0), minAlto: Math.max(CATALOGO[tipo].minAlto, d.minAlto ?? 0) }];
  }),
) as Record<TipoBloque, CapacidadDeTipo>;

export type Celda = { ancho: number; alto: number };

export type Veredicto =
  | { cabe: true }
  | {
      cabe: false;
      /** Qué límite falla: el tamaño de la celda o una cantidad. */
      por: "tamano" | Dimension;
      /** Una frase corta, en llano, para el bloque y para la acción apagada del editor. */
      causa: string;
      /** El tipo al que pasa el bloque; `null` si no tiene alternativa. */
      alternativa: TipoBloque | null;
    };

const SI: Veredicto = { cabe: true };

/** El tamaño mínimo del tipo en la rejilla. */
export function tamanoMinimo(tipo: TipoBloque): Celda {
  return { ancho: CAPACIDAD[tipo].minAncho, alto: CAPACIDAD[tipo].minAlto };
}

/** Lo que el mínimo de un bloque lee de él: su tipo, su aspecto (variante, modo del cruce) y si compara bases. */
export type BloqueConForma = Pick<Bloque, "tipo" | "aspecto"> & { consulta?: Pick<NonNullable<Bloque["consulta"]>, "comparar_bases"> | null };

/**
 * Alto mínimo, en filas, de la forma que dibuja el bloque cuando pide más que su tipo; `null` si no pide más. Medido en
 * la revisión de la guía del Dashboard (2026-12-08, arnés `arnes/barrido.html`, 3 grupos, página de 1340 px):
 * - Barras en columnas (`variante`), 4 filas: en 3 las columnas quedaban de 2 a 6 px, desvanecidas y sin su rótulo.
 * - Cruce en barras agrupadas (`modo_cruce`) y barras que comparan bases (se dibujan agrupadas, una barra por base),
 *   5 filas: en 4 la primera opción con una barra por grupo, la nota "y N más" y la base no entraban.
 */
export function altoMinimoDeForma(bloque: BloqueConForma): number | null {
  if (bloque.tipo === "barras" && (bloque.consulta?.comparar_bases?.length ?? 0) > 0) return ALTO_DE_AGRUPADAS;
  if (bloque.tipo === "barras" && bloque.aspecto.variante === "columnas") return ALTO_DE_COLUMNAS;
  if (bloque.tipo === "cruce" && bloque.aspecto.modo_cruce === "agrupadas") return ALTO_DE_AGRUPADAS;
  return null;
}
const ALTO_DE_COLUMNAS = 4;
const ALTO_DE_AGRUPADAS = 5;

/**
 * El mínimo de un bloque: el de su tipo, con el alto que pide su forma (`altoMinimoDeForma`), salvo un título de
 * sección, que cabe en una fila (`TAMANO_DE_SECCION`).
 */
export function tamanoMinimoDelBloque(bloque: BloqueConForma): Celda {
  const m = tamanoMinimo(bloque.tipo);
  if (esTituloDeSeccion(bloque)) return { ...m, alto: TAMANO_DE_SECCION.alto };
  return { ...m, alto: Math.max(m.alto, altoMinimoDeForma(bloque) ?? 0) };
}

/** ¿Las cantidades entran en los topes del tipo? El primero que falla, en el orden de `DIMENSIONES`. */
export function veredictoDeCantidad(tipo: TipoBloque, cantidades: Cantidades): Veredicto {
  const c = CAPACIDAD[tipo];
  for (const d of DIMENSIONES) {
    const tope = c.topes[d];
    const n = cantidades[d];
    if (!tope || n === undefined) continue;
    if ((tope.maximo !== undefined && n > tope.maximo) || (tope.minimo !== undefined && n < tope.minimo)) return { cabe: false, por: d, causa: tope.causa, alternativa: c.siExcede };
  }
  return SI;
}

/** ¿La celda llega al mínimo del tipo? */
export function veredictoDeTamano(tipo: TipoBloque, celda: Celda): Veredicto {
  const c = CAPACIDAD[tipo];
  return celda.ancho >= c.minAncho && celda.alto >= c.minAlto ? SI : { cabe: false, por: "tamano", causa: c.causaDeTamano, alternativa: c.siNoCabe };
}

/** El veredicto del tipo en una celda con unas cantidades: primero la cantidad (no depende del lugar), después el tamaño. Sin celda (una lámina), solo la cantidad. */
export function veredicto(tipo: TipoBloque, celda: Celda | null, cantidades: Cantidades = {}): Veredicto {
  const porCantidad = veredictoDeCantidad(tipo, cantidades);
  if (!porCantidad.cabe || !celda) return porCantidad;
  return veredictoDeTamano(tipo, celda);
}

/**
 * Lo que se dibuja: el tipo si cabe; si no, su alternativa, siempre que ella sí quepa (no se encadena más de un paso:
 * una alternativa que tampoco cabe no se dibuja). `causa` es lo que dice el bloque: con alternativa, por qué cambió;
 * sin ella, por qué no se dibuja.
 */
export function tipoQueSeDibuja(tipo: TipoBloque, celda: Celda | null, cantidades: Cantidades = {}): { tipo: TipoBloque | null; causa: string | null; por: "tamano" | Dimension | null } {
  const v = veredicto(tipo, celda, cantidades);
  if (v.cabe) return { tipo, causa: null, por: null };
  const otra = v.alternativa;
  if (otra && veredicto(otra, celda, cantidades).cabe) return { tipo: otra, causa: v.causa, por: v.por };
  return { tipo: null, causa: v.causa, por: v.por };
}

/** Para la galería y la lista "Forma" del editor: cada tipo con la causa por la que se apaga, o `null` si se ofrece. */
export function ofertaDeTipos(tipos: readonly TipoBloque[], celda: Celda | null, cantidades: Cantidades = {}): { tipo: TipoBloque; causa: string | null }[] {
  return tipos.map((tipo) => {
    const v = veredicto(tipo, celda, cantidades);
    return { tipo, causa: v.cabe ? null : v.causa };
  });
}

/**
 * Capacidad de los gráficos de resumen (`CATALOGO_DE_RESUMENES`), aparte porque no son un tipo de R. De dónde sale cada
 * límite:
 * - Brecha entre grupos, de 2 a 4 grupos: `TABLERO_BRECHA_GRUPOS` del motor (pregunta 4 del diseño, opción A). Con más
 *   o con menos el motor no calcula la diferencia (`brecha_no_calculada`) y el bloque pasa a mapa de calor con las
 *   mismas cifras de cada grupo (o, sin varias preguntas, a cruce). 4 columnas: el prototipo la dibuja en un tercio de
 *   página con el rótulo sobre el eje.
 * - Pregunta filtro y subpregunta, hasta 3 grupos: con más, las dos partes en barras pegadas no se leen (diseño, ficha
 *   "Pregunta filtro y subpregunta"). Sin alternativa: lo dice en su marco. 4 columnas, con la filtro arriba como una
 *   barra partida y la subpregunta abajo; 6 filas de alto, porque son dos preguntas.
 * - Total y línea por nivel, de 1 a 3 series (`TABLERO_LINEAS_NIVEL_SERIES`) y de 2 a 12 niveles: con un nivel no hay
 *   línea y con más de 12 los nombres del eje no se leen. 4 columnas: en un tercio la barra del total va sobre el
 *   dibujo y las cifras finales a la derecha.
 * - Cobertura y participación, hasta 12 bases (`TABLERO_MAX_PARTES`): una fila por público. 4 columnas.
 * - Panorama de públicos y Fortalezas y alertas, de 2 a 12 preguntas: el tope de partes del motor
 *   (`TABLERO_MAX_PARTES`); con una sola no hay mediana ni dos columnas. 4 columnas: en un tercio el panorama lleva su
 *   resumen sobre la franja de puntos, y las fortalezas una columna bajo la otra.
 */
export const CAPACIDAD_DE_RESUMENES: Readonly<Record<Resumen, CapacidadDeTipo>> = {
  brecha: {
    minAncho: CATALOGO_DE_RESUMENES.brecha.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.brecha.minAlto,
    orientacion: "horizontal",
    topes: { grupos: { minimo: BRECHA_GRUPOS.minimo, maximo: BRECHA_GRUPOS.maximo, causa: `De ${BRECHA_GRUPOS.minimo} a ${BRECHA_GRUPOS.maximo} grupos en una brecha entre grupos.` } },
    siExcede: "mapa_calor",
    siNoCabe: null,
    causaDeTamano: "La brecha entre grupos necesita más espacio.",
  },
  salto: {
    minAncho: CATALOGO_DE_RESUMENES.salto.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.salto.minAlto,
    orientacion: "horizontal",
    topes: { grupos: { maximo: 3, causa: "Hasta 3 grupos en una pregunta filtro con su subpregunta." } },
    siExcede: null,
    siNoCabe: null,
    causaDeTamano: "La pregunta filtro y su subpregunta necesitan más espacio.",
  },
  panorama: {
    minAncho: CATALOGO_DE_RESUMENES.panorama.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.panorama.minAlto,
    orientacion: "horizontal",
    topes: { preguntas: { minimo: 2, maximo: 12, causa: "De 2 a 12 preguntas en un panorama." } },
    siExcede: null,
    siNoCabe: null,
    causaDeTamano: "El panorama necesita más espacio.",
  },
  fortalezas: {
    minAncho: CATALOGO_DE_RESUMENES.fortalezas.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.fortalezas.minAlto,
    orientacion: "horizontal",
    topes: { preguntas: { minimo: 2, maximo: 12, causa: "De 2 a 12 preguntas en fortalezas y alertas." } },
    siExcede: null,
    siNoCabe: null,
    causaDeTamano: "Las fortalezas y alertas necesitan más espacio.",
  },
  lineas_nivel: {
    minAncho: CATALOGO_DE_RESUMENES.lineas_nivel.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.lineas_nivel.minAlto,
    orientacion: "horizontal",
    topes: {
      series: { minimo: 1, maximo: LINEAS_NIVEL_SERIES, causa: `De 1 a ${LINEAS_NIVEL_SERIES} series en una línea por nivel.` },
      grupos: { minimo: 2, maximo: 12, causa: "De 2 a 12 niveles en una línea por nivel." },
    },
    siExcede: null,
    siNoCabe: null,
    causaDeTamano: "La línea por nivel necesita más espacio.",
  },
  cobertura: {
    minAncho: CATALOGO_DE_RESUMENES.cobertura.minAncho,
    minAlto: CATALOGO_DE_RESUMENES.cobertura.minAlto,
    orientacion: "horizontal",
    topes: { grupos: { maximo: 12, causa: "Hasta 12 bases en una cobertura." } },
    siExcede: null,
    siNoCabe: null,
    causaDeTamano: "La cobertura necesita más espacio.",
  },
};

/** El veredicto de un gráfico de resumen: primero la cantidad, después el tamaño, como `veredicto`. */
export function veredictoDeResumen(resumen: Resumen, celda: Celda | null, cantidades: Cantidades = {}): Veredicto {
  const c = CAPACIDAD_DE_RESUMENES[resumen];
  for (const d of DIMENSIONES) {
    const tope = c.topes[d];
    const n = cantidades[d];
    if (!tope || n === undefined) continue;
    if ((tope.maximo !== undefined && n > tope.maximo) || (tope.minimo !== undefined && n < tope.minimo)) return { cabe: false, por: d, causa: tope.causa, alternativa: c.siExcede };
  }
  if (!celda || (celda.ancho >= c.minAncho && celda.alto >= c.minAlto)) return SI;
  return { cabe: false, por: "tamano", causa: c.causaDeTamano, alternativa: c.siNoCabe };
}

/**
 * Alto que pide cada pregunta de una escala apilada, medido en el barrido 8 (`qa/bloques-8-2026-11-25/pares/
 * escala-especial-1440.png`, 5 preguntas de 5 respuestas, página de 1440 px):
 * - hasta 5 columnas (439 px en 4) el rótulo va sobre su barra: 34 px por pregunta y 130 px de título, leyenda de las
 *   respuestas, nota y base. 5 preguntas: 300 px, frente a 132 de su celda de 3 filas.
 * - desde 6 columnas (664 px) el rótulo va a la izquierda: 22 px por pregunta y 112 px de lo demás (la leyenda en dos
 *   columnas). 5 preguntas: 222 px.
 */
export const ALTO_DE_ESCALA = {
  // 150 px de resto desde la revisión de la guía (2026-12-08): con la columna del Top Two Box y la leyenda en tres
  // líneas, una sola pregunta en 4 columnas no entraba en 4 filas (180 px) y la base quedaba fuera.
  angosta: { porPregunta: 34, resto: 150 },
  ancha: { porPregunta: 22, resto: 112 },
  /** Columnas desde las que el rótulo de cada pregunta va a la izquierda de su barra. */
  columnasAnchas: 6,
} as const;

/**
 * Alto mínimo de un tipo en filas de la rejilla para una celda de `ancho` columnas: el de su capacidad y, en una escala,
 * el que piden sus preguntas (`ALTO_DE_ESCALA`), para que no crezca por encima de su celda. Lo lee el tirador del
 * editor junto con `tamanoMinimo`.
 */
export function altoMinimoDeTipo(tipo: TipoBloque, ancho: number, cantidades: Cantidades = {}): number {
  const minimo = CAPACIDAD[tipo].minAlto;
  const n = cantidades.preguntas ?? 0;
  if (tipo !== "escala" || n <= 0) return minimo;
  const e = ancho >= ALTO_DE_ESCALA.columnasAnchas ? ALTO_DE_ESCALA.ancha : ALTO_DE_ESCALA.angosta;
  return Math.max(minimo, filasDeLaRejilla(e.resto + e.porPregunta * n));
}

/** Alto en px de `filas` filas de la rejilla, con sus separaciones. */
export const pxDeFilas = (filas: number): number => filas * FILA_PX + (filas - 1) * SEPARACION_PX;

/** Paso de fila de la rejilla del tablero (`--tb-fila` 36 px y `--tb-separacion` 12 px, `bloques/bloques.css`). */
const FILA_PX = 36;
const SEPARACION_PX = 12;
/** Título y pie del bloque (`--tb-tope-cuerpo`: 96 px). */
const MARCO_PX = 96;

export const filasDeLaRejilla = (px: number): number => Math.max(1, Math.ceil((px + SEPARACION_PX) / (FILA_PX + SEPARACION_PX)));

/**
 * Alto mínimo de un gráfico de resumen según lo que dibuja, en filas de la rejilla, para que en su ancho mínimo (un
 * tercio) nada se corte ni se desplace (regla del diseño, sección 5). Lo lee el tirador del editor junto con
 * `CAPACIDAD_DE_RESUMENES`; nunca es menor que su `minAlto`. Medido en el arnés (`arnes/resumen.html`, 1366 por 768):
 * - Brecha entre grupos: en un tercio, si las filas con sus grupos no caben, el bloque muestra el total
 *   (`BrechaEntreGrupos.tsx`); cada fila del total pide 44 px, más 70 px de la leyenda y la nota. Con 12 preguntas, 15
 *   filas de la rejilla.
 * - Pregunta filtro y subpregunta: en un tercio con grupos, cada respuesta (de las dos preguntas) pide el mayor entre
 *   dos líneas de rótulo (40 px) y una barra de 18 px por grupo, más 8 px; la base de cada grupo, 36 px; enunciados,
 *   leyenda y puente, 110 px.
 * `preguntas`: las de la brecha; `opciones`: las de la filtro y la subpregunta sumadas; `grupos`: los del cruce.
 */
export function altoMinimoDeResumen(resumen: Resumen, cantidades: Cantidades = {}): number {
  const minimo = CAPACIDAD_DE_RESUMENES[resumen].minAlto;
  if (resumen === "brecha") {
    const filas = cantidades.preguntas ?? 0;
    return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 70 + 44 * filas));
  }
  // Un público (esta etapa): leyenda, una franja de 120 px en un tercio y el eje.
  if (resumen === "panorama") return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 60 + 120 + 30));
  // En un tercio, las dos columnas una bajo la otra: cada pregunta pide 52 px y cada columna su título, 34 px.
  if (resumen === "fortalezas") return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 68 + 52 * Math.min(cantidades.preguntas ?? 0, 2 * 5)));
  // Línea por nivel: la barra del total (una fila de 28 px por serie y su rótulo, 40 px) y un dibujo de 220 px con su eje.
  if (resumen === "lineas_nivel") return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 40 + 28 * Math.max(1, cantidades.series ?? 1) + 220));
  // Cobertura: la leyenda (40 px) y una fila de 52 px por público (rótulo y barra; en un tercio, una debajo del otro).
  if (resumen === "cobertura") return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 40 + 52 * Math.max(1, cantidades.grupos ?? 1)));
  const g = Math.max(1, cantidades.grupos ?? 1);
  const opciones = cantidades.opciones ?? 0;
  return Math.max(minimo, filasDeLaRejilla(MARCO_PX + 110 + opciones * (Math.max(40, 18 * g) + 8) + 36 * g));
}

export type RespuestaAlAchicar =
  | { permitido: true }
  /** No cabe: el tirador se detiene en `minimo`; si hay `alternativa`, a ese tamaño el bloque pasa a ser ella. */
  | { permitido: false; minimo: Celda; alternativa: TipoBloque | null; causa: string };

/** Para el tirador de tamaño del editor: ¿el bloque puede quedar en `celda`? */
export function alAchicar(tipo: TipoBloque, celda: Celda, cantidades: Cantidades = {}): RespuestaAlAchicar {
  const v = veredictoDeTamano(tipo, celda);
  if (v.cabe) return { permitido: true };
  const otra = v.alternativa && veredicto(v.alternativa, celda, cantidades).cabe ? v.alternativa : null;
  return { permitido: false, minimo: tamanoMinimo(tipo), alternativa: otra, causa: v.causa };
}
