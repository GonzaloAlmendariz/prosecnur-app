/**
 * Lo que el escenario necesita de quien lo monta (contrato de escenas, 4): el documento, lo que
 * la portada y la ficha dicen del estudio, los rótulos y las cifras de cada grupo de carga.
 *
 * El escenario no sabe de dónde vienen las cifras. `useCargas` es un hook que recibe los grupos
 * de una escena (`resolverEscena`) y devuelve la carga de cada bloque de cada grupo:
 *
 * - en la app, `useCargasEnVivo` (`estado/useCargasEnVivo.ts`) los pide al motor con `useResultados`;
 * - en el visor publicado, `useCargasDelPaquete` (`visor-tablero/`) los lee del paquete. Lo que
 *   el paquete todavía no trae (gráficos propios, comparaciones) vuelve como `no_publicado` y el
 *   bloque lo dice en su lugar.
 *
 * `useCargas` debe ser una función estable (definida a nivel de módulo): se llama como hook en
 * cada escena dibujada.
 *
 * Archivo puro: solo tipos y constantes.
 */

import type { CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import type { Escena, Recorrido, Tablero } from "../modelo/tipos";
import type { DatosDelEstudio } from "../vista/maquetas/comun";
import type { GrupoDeCarga } from "./entradas";

/** La carga de un bloque en una escena: la de siempre o "este origen no trae sus cifras". */
export type CargaDeEscena = CargaDeBloque | { estado: "no_publicado" };

export type CargasDeGrupos = {
  /** Carga de cada bloque por grupo (`GrupoDeCarga.clave`) e id. */
  porGrupo: Readonly<Record<string, Readonly<Record<string, CargaDeEscena>>>>;
  /** Falta alguna cifra del pedido vigente (la readiness). */
  calculando: boolean;
};

export type UsarCargasDeEscena = (grupos: readonly GrupoDeCarga[]) => CargasDeGrupos;

/** Hasta cuántos grupos pide una escena: una comparación con cifras destacadas y gráficos propios llega a cuatro. */
export const MAX_GRUPOS_DE_CARGA = 4;

export type FuenteDeEscenas = {
  tablero: Tablero;
  recorrido: Recorrido;
  estudio: DatosDelEstudio;
  /** Ficha técnica del estudio (escenas de cierre y metodología). */
  ficha: CargaDeBloque;
  useCargas: UsarCargasDeEscena;
  categorias?: EtiquetasDeCategorias;
  imagenes?: Readonly<Record<string, string>>;
  geo?: GeoDelTablero | null;
  errorDeGeo?: string;
  listas?: ListasDePreguntas;
  enunciados?: Readonly<Record<string, string>>;
  /** Lo que dice el lugar de un bloque que no está en el documento (el visor: el paquete no lo trae). */
  avisoSinBloque?: { titulo: string; detalle: string };
  /**
   * ¿La escena citaba un bloque que este origen no trae? El visor suelta esas referencias al leer el paquete; la
   * escena lo dice en su zona de evidencia (`avisoSinBloque`) en vez de mostrar otra cosa.
   */
  conAusentes?: (escena: Escena) => boolean;
};

export const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** Lo que dice un bloque de un grupo que pasa el tope: nunca se queda esperando una cifra que no se pidió. */
export const FUERA_DEL_TOPE: CargaDeBloque = { estado: "error", mensaje: "La escena pide más cifras de las que se calculan a la vez: quita un bloque o una cifra destacada." };

/** Los grupos que pasan el tope, con sus bloques en `FUERA_DEL_TOPE`. */
export function gruposFueraDelTope(grupos: readonly GrupoDeCarga[]): Record<string, Record<string, CargaDeEscena>> {
  return Object.fromEntries(grupos.slice(MAX_GRUPOS_DE_CARGA).map((g) => [g.clave, Object.fromEntries(g.pagina.bloques.map((b) => [b.id, FUERA_DEL_TOPE]))]));
}

/** Lo que dice un bloque cuyo origen no trae las cifras (el tablero publicado, con un gráfico propio o una comparación). */
export const AVISO_NO_PUBLICADO = { titulo: "Sin datos", detalle: "El tablero publicado no trae las cifras de este gráfico." } as const;
