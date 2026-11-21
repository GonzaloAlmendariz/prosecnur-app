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
  cifra: { familia: "Cifras", nombre: "Cifra destacada", ancho: 3, alto: 3, minAncho: 2, minAlto: 2, acepta: ["unica", "escala", "numerica"], cambiaA: ["hallazgo"], territorio: false, conConsulta: true },
  fila_cifras: { familia: "Cifras", nombre: "Fila de cifras", ancho: 12, alto: 3, minAncho: 6, minAlto: 3, acepta: [], cambiaA: [], territorio: false, conConsulta: true },
  barras: { familia: "Distribuciones", nombre: "Barras", ancho: 4, alto: 6, minAncho: 3, minAlto: 3, acepta: ["unica", "escala"], cambiaA: ["ranking", "cruce", "escala", "cifra", "dona", "tabla"], territorio: false, conConsulta: true },
  ranking: { familia: "Distribuciones", nombre: "Ranking", ancho: 4, alto: 5, minAncho: 3, minAlto: 3, acepta: ["unica", "multiple"], cambiaA: ["barras", "tabla"], territorio: false, conConsulta: true },
  multiple: { familia: "Distribuciones", nombre: "Múltiple", ancho: 4, alto: 8, minAncho: 3, minAlto: 4, acepta: ["multiple"], cambiaA: ["ranking", "tabla"], territorio: false, conConsulta: true },
  escala: { familia: "Distribuciones", nombre: "Escala", ancho: 8, alto: 6, minAncho: 4, minAlto: 3, acepta: ["escala", "unica"], cambiaA: ["mapa_calor", "radar", "barras", "tabla"], territorio: false, conConsulta: true },
  dona: { familia: "Distribuciones", nombre: "Dona", ancho: 4, alto: 6, minAncho: 3, minAlto: 4, acepta: ["unica"], cambiaA: ["barras", "tabla"], territorio: false, conConsulta: true },
  cruce: { familia: "Comparaciones", nombre: "Cruce", ancho: 6, alto: 6, minAncho: 4, minAlto: 4, acepta: ["unica", "escala"], cambiaA: ["barras", "mapa_calor", "tabla"], territorio: false, conConsulta: true },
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
};

/** Nombre del tipo de pregunta en la biblioteca. */
export const NOMBRE_DE_PREGUNTA: Readonly<Record<TipoPregunta, string>> = {
  unica: "Una opción",
  multiple: "Varias opciones",
  escala: "Escala",
  numerica: "Numérica",
};

export function puedeCambiar(desde: TipoBloque, hacia: TipoBloque): boolean {
  return CATALOGO[desde].cambiaA.includes(hacia);
}

/** Ancho y alto dentro de los mínimos del tipo y de la rejilla. */
export function tamanoPermitido(tipo: TipoBloque, ancho: number, alto: number): { ancho: number; alto: number } {
  const e = CATALOGO[tipo];
  return {
    ancho: Math.min(TABLERO_COLUMNAS, Math.max(e.minAncho, Math.round(ancho))),
    alto: Math.max(e.minAlto, Math.round(alto)),
  };
}
