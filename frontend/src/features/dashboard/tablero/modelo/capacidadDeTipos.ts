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
import { BRECHA_GRUPOS, TIPOS_BLOQUE, type TipoBloque } from "./tipos";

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
  cifra: lista("La cifra necesita más espacio.", { orientacion: "libre" }),
  fila_cifras: lista("La fila de cifras necesita más ancho.", { topes: { cifras: { minimo: 2, maximo: 6, causa: "De 2 a 6 cifras en una fila." } } }),
  barras: lista("Las barras necesitan más espacio."),
  ranking: lista("El ranking necesita más espacio."),
  multiple: lista("Las barras necesitan más espacio."),
  escala: lista("La escala necesita más ancho.", { topes: { opciones: { maximo: 7, causa: "Hasta 7 respuestas en una escala apilada." } }, siExcede: "tabla" }),
  dona: dibujo("La dona necesita más espacio.", { minAlto: 6, topes: { opciones: { maximo: 5, causa: "Hasta 5 opciones en una dona." } }, siExcede: "barras", siNoCabe: "barras" }),
  cruce: lista("El cruce necesita más ancho.", { topes: { opciones: { maximo: 7, causa: "Hasta 7 respuestas en un cruce apilado." } }, siExcede: "tabla" }),
  mapa_calor: lista("El mapa de calor necesita más ancho.", { topes: { grupos: { maximo: 12, causa: "Hasta 12 grupos en un mapa de calor." } }, siExcede: "tabla" }),
  radar: dibujo("El radar necesita más espacio.", { topes: { preguntas: { minimo: 3, maximo: 8, causa: "De 3 a 8 preguntas en un radar." } }, siExcede: "escala", siNoCabe: "escala" }),
  lineas: dibujo("Las líneas necesitan más ancho.", { minAncho: 5, orientacion: "horizontal", topes: { series: { maximo: 6, causa: "Hasta 6 series en un gráfico de líneas." }, grupos: { maximo: 12, causa: "Hasta 12 puntos por serie." } }, siExcede: "mapa_calor" }),
  dispersion: dibujo("La dispersión necesita más espacio."),
  mapa_cobertura: dibujo("El mapa necesita más espacio.", { minAncho: 5, orientacion: "libre", siNoCabe: "areas" }),
  mapa_resultado: dibujo("El mapa necesita más espacio.", { minAncho: 5, orientacion: "libre", siNoCabe: "areas" }),
  areas: lista("La lista de áreas necesita más espacio."),
  texto: lista("El texto necesita más espacio.", { orientacion: "libre" }),
  hallazgo: lista("El hallazgo necesita más espacio.", { orientacion: "libre" }),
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

/** Paso de fila de la rejilla del tablero (`--tb-fila` 36 px y `--tb-separacion` 12 px, `bloques/bloques.css`). */
const FILA_PX = 36;
const SEPARACION_PX = 12;
/** Título y pie del bloque (`--tb-tope-cuerpo`: 96 px). */
const MARCO_PX = 96;

const filasDeLaRejilla = (px: number): number => Math.max(1, Math.ceil((px + SEPARACION_PX) / (FILA_PX + SEPARACION_PX)));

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
