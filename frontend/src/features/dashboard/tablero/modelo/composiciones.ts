/**
 * Listas cerradas de las escenas de un recorrido (contrato de escenas, secciones 1.2 a 1.8;
 * `api/R/dashboard_tablero_escenas.R`). `composiciones.contract.test.ts` las compara con R
 * y falla si se separan.
 */

/** Escenas sin bloques: las maquetas de hoy sin fuente. `cierre` y `metodologia` muestran la ficha técnica. */
export const CLASES_ESCENA = ["portada", "separador", "cierre", "metodologia", "texto", "imagen"] as const;
export type ClaseDeEscena = (typeof CLASES_ESCENA)[number];

/** Composición y su número de bloques. `pagina` admite cualquier número (`null`). */
export const ENTRADAS_POR_COMPOSICION = {
  "uno-texto": 1,
  "uno-ancho": 1,
  "dos-lado": 2,
  "dos-sobre": 2,
  "dos-principal": 2,
  "tres-principal": 3,
  "tres-fila": 3,
  "cuatro-rejilla": 4,
  "cuatro-principal": 4,
  pagina: null,
  comparacion: 2,
} as const satisfies Record<string, number | null>;
export type Composicion = keyof typeof ENTRADAS_POR_COMPOSICION;
export const COMPOSICIONES = Object.keys(ENTRADAS_POR_COMPOSICION) as Composicion[];

/** Composiciones que admiten `division` (proporción del gráfico). */
export const COMPOSICIONES_CON_DIVISION = ["uno-texto", "dos-principal", "tres-principal", "cuatro-principal"] as const satisfies readonly Composicion[];

export const ELEMENTOS_ESCENA = ["cifra", "anotacion", "cita", "imagen", "forma"] as const;
export type TipoDeElemento = (typeof ELEMENTOS_ESCENA)[number];

/** `viaje` es el vuelo con reacomodo; `null` lo toma salvo en una escena de clase. */
export const LLEGADAS = ["viaje", "fundido"] as const;
export type Llegada = (typeof LLEGADAS)[number];

export const FORMAS_ENTRADA = ["cifra", "cifras", "burbujas"] as const;
export type FormaDeEntrada = (typeof FORMAS_ENTRADA)[number];

export const VISTAS_CIFRA = ["numero", "pictograma"] as const;
export type VistaDeCifra = (typeof VISTAS_CIFRA)[number];

export const LUGARES_ELEMENTO = ["texto", "franja"] as const;
export type LugarDeElemento = (typeof LUGARES_ELEMENTO)[number];

export const FIGURAS = ["rectangulo", "elipse", "linea", "flecha"] as const;
export type Figura = (typeof FIGURAS)[number];

export const COLORES_FORMA = ["acento", "texto", "tenue"] as const;
export type ColorDeForma = (typeof COLORES_FORMA)[number];

export const MAX_ELEMENTOS = 12;
export const MAX_ENTRADAS = 4;

/** Id de página reservado: carpeta de los recorridos en el paquete (`datos/_recorridos/`). */
export const PAGINA_RESERVADA = "_recorridos";

/** Tipos de bloque que admite cada forma de una entrada (`.tablero_tipos_por_forma`). */
export const TIPOS_POR_FORMA_DE_CIFRA = ["cifra", "hallazgo", "fila_cifras", "barras", "ranking", "dona", "multiple"] as const;

/** Tipos con cifra principal (`tieneCifraPrincipal`; `.TABLERO_TIPOS_CIFRA_PRINCIPAL`). */
export const TIPOS_CIFRA_PRINCIPAL = ["barras", "ranking", "dona", "multiple"] as const;

/** Tipos de mapa (`TABLERO_TIPOS_MAPA`): los que admiten la forma `burbujas`. */
export const TIPOS_MAPA = ["mapa_cobertura", "mapa_resultado", "areas"] as const;

/** Tipos sin datos (`.TABLERO_VISOR_SIN_DATOS`): no pueden ser gráfico propio. */
export const TIPOS_SIN_DATOS = ["texto", "imagen", "ficha_tecnica", "corte", "comparar"] as const;

export function esComposicionConDivision(c: Composicion | null): boolean {
  return c !== null && (COMPOSICIONES_CON_DIVISION as readonly string[]).includes(c);
}
