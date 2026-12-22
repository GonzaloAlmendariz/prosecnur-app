/**
 * Estilos y paletas de las láminas de un recorrido: nombre, si el estilo es oscuro y los colores de cada paleta.
 *
 * Las paletas son sobrias, de la línea de Pulso (pedido de Gonzalo del 2026-12-18: "más académicas"); "informe" es el
 * marino y el coral de los informes del equipo y lleva el mismo id y nombre ("Informe Pulso") que la paleta del tablero.
 *
 * Un recorrido combina un estilo (fondo, letra, cabecera y pie: `vista/estilosDeLamina.css`) con una paleta (el
 * principal y el secundario de sus láminas). La paleta "tablero" es la de partida: toma el acento del tablero y el
 * documento no la escribe. Los colores viven como tokens `--pulso-lamina-<paleta>-*` en `app/tokens-datos.css`; aquí
 * están los mismos valores como datos, para las muestras del selector y para medir contraste.
 * `paletasDeRecorrido.test.ts` falla si se separan.
 *
 * Archivo puro: sin React ni la app. Lo comparten la app y el visor publicado.
 */

import { PALETA_DE_PARTIDA, type EstiloRecorrido, type PaletaRecorrido } from "./tipos";

/** Estilos de fondo oscuro: se dibujan con el tema oscuro del tablero y el tema "Claro" de Presentar los cambia. */
export const ESTILO_OSCURO: ReadonlySet<EstiloRecorrido> = new Set<EstiloRecorrido>(["sala", "contraste"]);

export const esEstiloOscuro = (e: EstiloRecorrido): boolean => ESTILO_OSCURO.has(e);

export const NOMBRES_DE_PALETA: Readonly<Record<PaletaRecorrido, string>> = {
  tablero: "Del tablero",
  informe: "Informe Pulso",
  azul: "Azul institucional",
  vino: "Vino",
  verde: "Verde académico",
  pizarra: "Pizarra",
  sepia: "Sepia",
  grafito: "Grafito",
};

/**
 * Colores de una paleta. `principal`: ceja, marcas, banda, portada y barras de un tono en un estilo claro (4.5 a 1
 * sobre blanco como mínimo). `secundario`: el titular del estilo informe y los detalles (3 a 1 sobre blanco, letra
 * grande). `claro`: el principal sobre un fondo oscuro (4.5 a 1 sobre el fondo de sala como mínimo).
 */
export type ColoresDePaleta = { principal: string; secundario: string; claro: string };

export const COLORES_DE_PALETA: Readonly<Record<PaletaRecorrido, ColoresDePaleta>> = {
  // La de partida: el marino y el ocre de la categórica del tablero (`--pulso-tablero-cat-1` y `-2`).
  tablero: { principal: "#081f5c", secundario: "#c8742b", claro: "#7aa2f8" },
  informe: { principal: "#002060", secundario: "#ca5651", claro: "#9db8ea" },
  azul: { principal: "#1f4e79", secundario: "#a5770a", claro: "#9fc3e6" },
  vino: { principal: "#6b1e2e", secundario: "#8a6d3b", claro: "#e3a3b1" },
  verde: { principal: "#1b4332", secundario: "#a5770a", claro: "#8fcfae" },
  pizarra: { principal: "#3a4a5c", secundario: "#4f7faf", claro: "#c3cfdc" },
  sepia: { principal: "#5b4636", secundario: "#b4541f", claro: "#d9c2a7" },
  grafito: { principal: "#26303f", secundario: "#ca5651", claro: "#d3d8df" },
};

/** Tinta de las láminas claras, la primera muestra de cada paleta. */
export const TINTA_DE_LAMINA = "#17212f";

const muestra = (p: PaletaRecorrido): readonly string[] => {
  const c = COLORES_DE_PALETA[p];
  return [TINTA_DE_LAMINA, c.principal, c.secundario, c.claro];
};

/** Muestra de una paleta para el selector, en orden: tinta, principal, secundario y el principal sobre fondo oscuro. */
export const MUESTRA_DE_PALETA: Readonly<Record<PaletaRecorrido, readonly string[]>> = {
  tablero: muestra("tablero"),
  informe: muestra("informe"),
  azul: muestra("azul"),
  vino: muestra("vino"),
  verde: muestra("verde"),
  pizarra: muestra("pizarra"),
  sepia: muestra("sepia"),
  grafito: muestra("grafito"),
};

/** La paleta de un recorrido: la guardada o la de partida. */
export const paletaDe = (r: { paleta?: PaletaRecorrido }): PaletaRecorrido => r.paleta ?? PALETA_DE_PARTIDA;

/** `data-paleta` de una lámina: ninguno con la de partida, que no reescribe nada. */
export const atributoDePaleta = (p: PaletaRecorrido): PaletaRecorrido | undefined => (p === PALETA_DE_PARTIDA ? undefined : p);
