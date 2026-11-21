/**
 * Interfaz que comparten la app y el visor publicado (diseño, sección 2: "un solo
 * componente, dos orígenes de datos"; ADR 0151 §11).
 *
 * - `OrigenDeResultados` es la frontera de datos: en la app la implementa R en
 *   vivo (`POST /api/dashboard/tablero/resolver`), en el visor los archivos
 *   `datos/<pagina>/<estado>.json` del paquete. Ninguna implementación calcula
 *   cifras: entrega resultados ya resueltos, con el mínimo de casos aplicado.
 * - `PaginaRenderProps` y `BloqueProps` son las props de `vista/PaginaRender.tsx`
 *   y de cada componente de `bloques/`. Un bloque recibe su resultado y su
 *   aspecto por props y no lee ningún store (contrato `bloquesSinStore`).
 *
 * Archivo puro: solo tipos. No importa React; los componentes devuelven su
 * propio `ReactNode` y aquí solo se declara lo que reciben.
 */

import type { Bloque, Filtro, MinimoCasos, Pagina, Resultado, ResultadosPorBloque, Tablero } from "./tipos";

/** Hasta dos filtros activos del lector, con variables distintas (ADR 0151 §7). */
export type FiltroActivo = readonly Filtro[];

/** De dónde salen los resultados de una página. */
export interface OrigenDeResultados {
  /**
   * Resultados de los bloques de una página con el filtro del lector. Cada
   * bloque que no responde a los filtros (`consulta.cortes = false`) llega con
   * su resultado sin filtro. `null` en los bloques sin consulta.
   */
  resultadosDePagina(pagina: Pagina, filtro: FiltroActivo, senal?: AbortSignal): Promise<ResultadosPorBloque>;
}

/** Estado de carga de un bloque. `error` lleva la causa en lenguaje llano. */
export type CargaDeBloque =
  | { estado: "cargando" }
  | { estado: "listo"; resultado: Resultado | null }
  | { estado: "error"; mensaje: string };

/** Dónde se dibuja: el lienzo del editor, la vista previa y el visor, o una lámina. */
export type ModoDeVista = "editor" | "lector" | "lamina";

/** Columnas de la rejilla según el ancho: escritorio, tableta y teléfono. */
export type ColumnasDeRejilla = 12 | 6 | 1;

/** Una categoría resaltada por el lector (pasar el puntero o hacer clic en una barra). */
export type Resaltado = { variable: string; codigo: string } | null;

/** Lo que un bloque necesita del documento, sin recibir el documento entero. */
export type ContextoDeBloque = {
  rotulos: Tablero["rotulos"];
  paletas: Tablero["paletas"];
  tema: Tablero["tema"];
  minimo: MinimoCasos;
  filtro: FiltroActivo;
  modo: ModoDeVista;
  /** `prefers-reduced-motion` ya resuelto por quien monta la vista. */
  movimientoReducido: boolean;
  /**
   * Filtro fijo de la página del bloque (E1, carril B). Con él y con `territorio`
   * el bloque sabe qué filtro aplica y cuál ignora (`modelo/corteDeBloque.ts`).
   * Opcionales para no romper a quien ya arma el contexto a mano.
   */
  filtroDePagina?: Filtro | null;
  territorio?: Tablero["territorio"];
};

export type BloqueProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  resaltado: Resaltado;
  /** El lector resalta una categoría; `null` la suelta. */
  alResaltar?: (r: Resaltado) => void;
  /** El lector filtra la página por una categoría del bloque (interacción "filtra"). */
  alFiltrar?: (f: Filtro) => void;
};

export type PaginaRenderProps = {
  tablero: Tablero;
  pagina: Pagina;
  /** Estado de carga por id de bloque. Un bloque sin entrada se dibuja como cargando. */
  cargas: Readonly<Record<string, CargaDeBloque>>;
  filtro: FiltroActivo;
  columnas: ColumnasDeRejilla;
  modo: ModoDeVista;
  movimientoReducido: boolean;
  resaltado: Resaltado;
  alResaltar?: (r: Resaltado) => void;
  /** Cambia el filtro del lector. Lo dueña quien monta la página (la app o el visor). */
  alCambiarFiltro?: (f: FiltroActivo) => void;
  /** Solo en el editor: el bloque con el foco (`foco` de la dirección). */
  bloqueEnFoco?: string | null;
};

/** El contexto de un bloque a partir de las props de su página. */
export function contextoDeBloque(
  p: Pick<PaginaRenderProps, "tablero" | "filtro" | "modo" | "movimientoReducido"> & { pagina?: Pagina },
): ContextoDeBloque {
  return {
    rotulos: p.tablero.rotulos,
    paletas: p.tablero.paletas,
    tema: p.tablero.tema,
    minimo: p.tablero.minimo_casos,
    filtro: p.filtro,
    modo: p.modo,
    movimientoReducido: p.movimientoReducido,
    filtroDePagina: p.pagina?.filtro ?? null,
    territorio: p.tablero.territorio,
  };
}
