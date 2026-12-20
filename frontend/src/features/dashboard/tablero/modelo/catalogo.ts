/**
 * Catálogo de tipos de bloque del tablero (diseño, sección 3; prototipo aprobado,
 * `tmp/revamp-dashboard/js/modelo.js`, `TB.CATALOGO`).
 *
 * Los tipos llevan el nombre de R (`TIPOS_BLOQUE` en `tipos.ts`). Tamaños en
 * celdas de la rejilla de 12 columnas: `ancho` y `alto` son los de partida al
 * crear el bloque; `minAncho` y `minAlto`, el tope al redimensionarlo.
 *
 * Archivo puro. El ícono de cada tipo lo pone la interfaz (registro de bloques),
 * no el modelo.
 */

import { NOMBRE_DE_VARIANTE, variantesDelTipo, type Variante } from "./varianteDeBloque";
import { TABLERO_COLUMNAS, TIPOS_BLOQUE, type Medida, type TipoBloque, type TipoPregunta } from "./tipos";

export const FAMILIAS = ["Cifras", "Distribuciones", "Comparaciones", "Territorio", "Texto", "Datos", "Controles"] as const;
export type Familia = (typeof FAMILIAS)[number];

export type EntradaDeCatalogo = {
  tipo: TipoBloque;
  familia: Familia;
  /** Nombre que ve el analista en la galería y en el inspector. */
  nombre: string;
  ancho: number;
  alto: number;
  minAncho: number;
  minAlto: number;
  /** Tipos de pregunta que el bloque sabe mostrar. Vacío: no se crea soltando una pregunta. */
  acepta: readonly TipoPregunta[];
  /** Tipos a los que se puede cambiar conservando la consulta. */
  cambiaA: readonly TipoBloque[];
  /** Necesita la variable territorial del estudio. */
  territorio: boolean;
  /** Lleva consulta. Los de texto, imagen y control no piden cifras a R. */
  conConsulta: boolean;
};

type Datos = Omit<EntradaDeCatalogo, "tipo">;

const CATALOGO_DATOS: Record<TipoBloque, Datos> = {
  cifra: { familia: "Cifras", nombre: "Cifra destacada", ancho: 3, alto: 3, minAncho: 2, minAlto: 2, acepta: ["unica", "escala", "numerica"], cambiaA: ["hallazgo", "histograma"], territorio: false, conConsulta: true },
  fila_cifras: { familia: "Cifras", nombre: "Fila de cifras", ancho: 12, alto: 3, minAncho: 6, minAlto: 3, acepta: [], cambiaA: [], territorio: false, conConsulta: true },
  barras: { familia: "Distribuciones", nombre: "Barras", ancho: 4, alto: 6, minAncho: 3, minAlto: 3, acepta: ["unica", "escala"], cambiaA: ["ranking", "escala", "cifra", "dona", "tabla"], territorio: false, conConsulta: true },
  ranking: { familia: "Distribuciones", nombre: "Ranking", ancho: 4, alto: 5, minAncho: 3, minAlto: 3, acepta: ["unica", "multiple", "orden"], cambiaA: ["barras", "tabla"], territorio: false, conConsulta: true },
  multiple: { familia: "Distribuciones", nombre: "Múltiple", ancho: 4, alto: 8, minAncho: 3, minAlto: 4, acepta: ["multiple"], cambiaA: ["ranking", "tabla"], territorio: false, conConsulta: true },
  escala: { familia: "Distribuciones", nombre: "Escala", ancho: 8, alto: 6, minAncho: 4, minAlto: 3, acepta: ["escala", "unica"], cambiaA: ["mapa_calor", "radar", "barras", "tabla"], territorio: false, conConsulta: true },
  dona: { familia: "Distribuciones", nombre: "Dona", ancho: 4, alto: 6, minAncho: 3, minAlto: 4, acepta: ["unica"], cambiaA: ["barras", "tabla"], territorio: false, conConsulta: true },
  // El histograma de una numérica: sus tramos como columnas (`dashboard_tablero_histograma.R`).
  histograma: { familia: "Distribuciones", nombre: "Histograma", ancho: 6, alto: 6, minAncho: 4, minAlto: 4, acepta: ["numerica"], cambiaA: ["cifra"], territorio: false, conConsulta: true },
  // Lo que dibuja un gráfico con "Comparar por" (R5): no se ofrece como tipo, se nombra por lo que muestra.
  cruce: { familia: "Comparaciones", nombre: "Barras por grupos", ancho: 6, alto: 6, minAncho: 4, minAlto: 4, acepta: ["unica", "escala"], cambiaA: ["barras", "mapa_calor", "tabla"], territorio: false, conConsulta: true },
  mapa_calor: { familia: "Comparaciones", nombre: "Mapa de calor", ancho: 8, alto: 6, minAncho: 5, minAlto: 4, acepta: ["escala"], cambiaA: ["escala", "radar", "tabla"], territorio: false, conConsulta: true },
  radar: { familia: "Comparaciones", nombre: "Radar", ancho: 4, alto: 7, minAncho: 4, minAlto: 6, acepta: ["escala"], cambiaA: ["escala", "mapa_calor"], territorio: false, conConsulta: true },
  lineas: { familia: "Comparaciones", nombre: "Líneas", ancho: 6, alto: 7, minAncho: 4, minAlto: 5, acepta: ["escala"], cambiaA: ["escala", "mapa_calor"], territorio: false, conConsulta: true },
  dispersion: { familia: "Comparaciones", nombre: "Dispersión", ancho: 6, alto: 8, minAncho: 4, minAlto: 6, acepta: ["escala"], cambiaA: ["escala"], territorio: false, conConsulta: true },
  mapa_cobertura: { familia: "Territorio", nombre: "Mapa de cobertura", ancho: 7, alto: 10, minAncho: 4, minAlto: 6, acepta: [], cambiaA: ["mapa_resultado", "areas"], territorio: true, conConsulta: true },
  mapa_resultado: { familia: "Territorio", nombre: "Mapa de resultado", ancho: 7, alto: 10, minAncho: 4, minAlto: 6, acepta: [], cambiaA: ["mapa_cobertura", "areas"], territorio: true, conConsulta: true },
  areas: { familia: "Territorio", nombre: "Áreas ordenadas", ancho: 5, alto: 8, minAncho: 3, minAlto: 4, acepta: [], cambiaA: ["mapa_cobertura", "mapa_resultado"], territorio: true, conConsulta: true },
  texto: { familia: "Texto", nombre: "Texto", ancho: 4, alto: 3, minAncho: 2, minAlto: 2, acepta: [], cambiaA: [], territorio: false, conConsulta: false },
  hallazgo: { familia: "Texto", nombre: "Hallazgo", ancho: 4, alto: 4, minAncho: 3, minAlto: 2, acepta: ["escala", "unica"], cambiaA: ["cifra"], territorio: false, conConsulta: true },
  imagen: { familia: "Texto", nombre: "Imagen", ancho: 3, alto: 3, minAncho: 2, minAlto: 2, acepta: [], cambiaA: [], territorio: false, conConsulta: false },
  tabla: { familia: "Datos", nombre: "Tabla", ancho: 6, alto: 6, minAncho: 4, minAlto: 3, acepta: ["unica", "multiple", "escala"], cambiaA: ["barras"], territorio: false, conConsulta: true },
  ficha_tecnica: { familia: "Datos", nombre: "Ficha técnica", ancho: 4, alto: 6, minAncho: 3, minAlto: 4, acepta: [], cambiaA: [], territorio: false, conConsulta: false },
  corte: { familia: "Controles", nombre: "Filtro", ancho: 12, alto: 2, minAncho: 4, minAlto: 2, acepta: [], cambiaA: [], territorio: false, conConsulta: false },
  comparar: { familia: "Controles", nombre: "Comparar con", ancho: 4, alto: 2, minAncho: 3, minAlto: 2, acepta: [], cambiaA: [], territorio: false, conConsulta: false },
};

export const CATALOGO: Readonly<Record<TipoBloque, EntradaDeCatalogo>> = Object.fromEntries(
  TIPOS_BLOQUE.map((tipo) => [tipo, { tipo, ...CATALOGO_DATOS[tipo] }]),
) as Record<TipoBloque, EntradaDeCatalogo>;

/** Entradas en el orden de las familias y, dentro de cada una, en el de `TIPOS_BLOQUE`. */
export function catalogoPorFamilia(): { familia: Familia; tipos: EntradaDeCatalogo[] }[] {
  return FAMILIAS.map((familia) => ({
    familia,
    tipos: TIPOS_BLOQUE.map((t) => CATALOGO[t]).filter((e) => e.familia === familia),
  })).filter((g) => g.tipos.length > 0);
}

/**
 * Tipos que se ofrecen en un estudio. Los de territorio solo si el estudio
 * declara su variable territorial.
 */
export function tiposDisponibles(conTerritorio: boolean): TipoBloque[] {
  return TIPOS_BLOQUE.filter((t) => conTerritorio || !CATALOGO[t].territorio);
}

/** Bloque que crea cada tipo de pregunta al soltarla en el lienzo, y su medida. */
export const BLOQUE_DE_PREGUNTA: Readonly<Record<TipoPregunta, { tipo: TipoBloque; medida: Medida }>> = {
  unica: { tipo: "barras", medida: "frecuencia" },
  multiple: { tipo: "multiple", medida: "multiple" },
  escala: { tipo: "escala", medida: "frecuencia" },
  numerica: { tipo: "cifra", medida: "media" },
  orden: { tipo: "ranking", medida: "orden" },
};

/** Nombre del tipo de pregunta en la biblioteca. */
export const NOMBRE_DE_PREGUNTA: Readonly<Record<TipoPregunta, string>> = {
  unica: "Una opción",
  multiple: "Varias opciones",
  escala: "Escala",
  numerica: "Numérica",
  orden: "Ordenamiento",
};

export function puedeCambiar(desde: TipoBloque, hacia: TipoBloque): boolean {
  return CATALOGO[desde].cambiaA.includes(hacia);
}

/**
 * Gráficos de resumen (diseño `docs/qa/diseno-graficos-de-resumen-2026-11-25.md`). No son un tipo de R: son un bloque de
 * un tipo de la lista (`tipo`, con el que se guarda) cuya consulta pide al motor la diferencia entre grupos (`brecha`) o
 * la subpregunta de un salto (`salto`). La galería los ofrece por su nombre; el bloque se reconoce por su consulta.
 */
export const RESUMENES = ["brecha", "salto", "panorama", "fortalezas", "lineas_nivel", "cobertura"] as const;
export type Resumen = (typeof RESUMENES)[number];

export type EntradaDeResumen = Omit<EntradaDeCatalogo, "tipo" | "cambiaA" | "territorio" | "conConsulta"> & {
  resumen: Resumen;
  /** Tipo con que se guarda el bloque y medida de su consulta al crearlo. */
  tipo: TipoBloque;
  medida: Medida;
};

export const CATALOGO_DE_RESUMENES: Readonly<Record<Resumen, EntradaDeResumen>> = {
  // Una fila por pregunta de la batería y un punto por grupo: la consulta de un mapa de calor (varias preguntas, `cruce`)
  // con `brecha`. Con más grupos de los que admite pasa a mapa de calor con las mismas cifras.
  brecha: { resumen: "brecha", tipo: "mapa_calor", medida: "cruce", familia: "Comparaciones", nombre: "Brecha entre grupos", ancho: 8, alto: 7, minAncho: 4, minAlto: 5, acepta: ["escala", "unica"] },
  // La pregunta filtro (una opción) como unas barras, con `salto` para la subpregunta.
  salto: { resumen: "salto", tipo: "barras", medida: "frecuencia", familia: "Distribuciones", nombre: "Pregunta filtro y subpregunta", ancho: 8, alto: 7, minAncho: 4, minAlto: 6, acepta: ["unica"] },
  // Una batería de escala con `panorama`: un punto por pregunta, la mediana y la referencia. Sin la marca, una escala.
  panorama: { resumen: "panorama", tipo: "escala", medida: "frecuencia", familia: "Comparaciones", nombre: "Panorama de públicos", ancho: 12, alto: 4, minAncho: 4, minAlto: 4, acepta: ["escala"] },
  // Una batería con `extremos`: el ranking partido en las más altas y las más bajas. Sin la marca, una escala.
  fortalezas: { resumen: "fortalezas", tipo: "escala", medida: "frecuencia", familia: "Distribuciones", nombre: "Fortalezas y alertas", ancho: 8, alto: 6, minAncho: 4, minAlto: 5, acepta: ["escala", "unica"] },
  // Una pregunta de opción única partida por una de niveles ordenados (`cruce`), con `lineas_nivel`: la barra del total
  // arriba y una línea por serie. Sin la marca, unas líneas.
  lineas_nivel: { resumen: "lineas_nivel", tipo: "lineas", medida: "cruce", familia: "Comparaciones", nombre: "Total y línea por nivel", ancho: 8, alto: 7, minAncho: 4, minAlto: 6, acepta: ["unica", "escala"] },
  // Las bases del estudio con su padrón, con `cobertura` y sin preguntas. Sin la marca, unas barras sin datos.
  cobertura: { resumen: "cobertura", tipo: "barras", medida: "conteo", familia: "Datos", nombre: "Cobertura y participación", ancho: 8, alto: 5, minAncho: 4, minAlto: 4, acepta: [] },
};

/** El gráfico de resumen de un bloque, por su consulta; `null` si es un bloque de su tipo sin más. */
export function resumenDe(bloque: { consulta: { brecha?: true; salto?: unknown; panorama?: unknown; extremos?: unknown; lineas_nivel?: unknown; cobertura?: true } | null }): Resumen | null {
  const q = bloque.consulta;
  if (!q) return null;
  if (q.cobertura === true) return "cobertura";
  if (q.lineas_nivel) return "lineas_nivel";
  if (q.salto) return "salto";
  if (q.panorama) return "panorama";
  if (q.extremos) return "fortalezas";
  return q.brecha === true ? "brecha" : null;
}

/**
 * Nombre de lo que el bloque es: el del gráfico de resumen si lo es ("Brecha entre grupos" y no "Mapa de calor", que es
 * el tipo con que se guarda) o el de su tipo.
 */
export function nombreDelTipoDeBloque(bloque: { tipo: TipoBloque; consulta: Parameters<typeof resumenDe>[0]["consulta"]; aspecto?: { estilo?: unknown; variante?: unknown } }): string {
  // Un texto con estilo de sección (`estiloDeBloque.ts`) es otra cosa para quien arma: se nombra como tal.
  if (bloque.tipo === "texto" && bloque.aspecto?.estilo === "seccion") return "Título de sección";
  // Una variante (`varianteDeBloque.ts`) se nombra como tal: "Torta" y no "Dona".
  const v = bloque.aspecto?.variante;
  if (typeof v === "string" && (variantesDelTipo(bloque.tipo) as readonly string[]).includes(v)) return NOMBRE_DE_VARIANTE[v as Variante];
  const r = resumenDe(bloque);
  return r ? CATALOGO_DE_RESUMENES[r].nombre : CATALOGO[bloque.tipo].nombre;
}

/** Ancho y alto dentro de los mínimos del tipo y de la rejilla. */
export function tamanoPermitido(tipo: TipoBloque, ancho: number, alto: number): { ancho: number; alto: number } {
  const e = CATALOGO[tipo];
  return {
    ancho: Math.min(TABLERO_COLUMNAS, Math.max(e.minAncho, Math.round(ancho))),
    alto: Math.max(e.minAlto, Math.round(alto)),
  };
}
