/**
 * Estilos y paletas de las láminas de un recorrido: nombre, si el estilo es oscuro y los colores de cada paleta.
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
  marino: "Marino y coral",
  coral: "Coral",
  bosque: "Bosque",
  petroleo: "Petróleo",
  ciruela: "Ciruela",
  ocre: "Ocre",
  grafito: "Grafito",
};

/**
 * Colores de una paleta. `principal`: ceja, marcas, banda, portada y barras de un tono en un estilo claro (4.5 a 1
 * sobre blanco como mínimo). `secundario`: el titular del estilo informe y los detalles (3 a 1 sobre blanco, letra
 * grande). `claro`: el principal sobre un fondo oscuro (4.5 a 1 sobre el fondo de sala como mínimo).
 */
export type ColoresDePaleta = { principal: string; secundario: string; claro: string };

export const COLORES_DE_PALETA: Readonly<Record<PaletaRecorrido, ColoresDePaleta>> = {
  // La de partida: el acento del tablero (`--pulso-data-seq-4`) y el ocre de su categórica.
  tablero: { principal: "#2457d6", secundario: "#c8742b", claro: "#7aa2f8" },
  marino: { principal: "#0b2a5b", secundario: "#ca5651", claro: "#9db8ea" },
  coral: { principal: "#b0413c", secundario: "#1f3b63", claro: "#f2a29c" },
  bosque: { principal: "#1d5c3b", secundario: "#b9762a", claro: "#86cfa4" },
  petroleo: { principal: "#0e5a66", secundario: "#c27c12", claro: "#7fd3dc" },
  ciruela: { principal: "#5a2a6e", secundario: "#c9772e", claro: "#cfa6e3" },
  ocre: { principal: "#8b5a10", secundario: "#24507a", claro: "#e9c16f" },
  grafito: { principal: "#2c3139", secundario: "#c8433a", claro: "#d3d8df" },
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
  marino: muestra("marino"),
  coral: muestra("coral"),
  bosque: muestra("bosque"),
  petroleo: muestra("petroleo"),
  ciruela: muestra("ciruela"),
  ocre: muestra("ocre"),
  grafito: muestra("grafito"),
};

/** La paleta de un recorrido: la guardada o la de partida. */
export const paletaDe = (r: { paleta?: PaletaRecorrido }): PaletaRecorrido => r.paleta ?? PALETA_DE_PARTIDA;

/** `data-paleta` de una lámina: ninguno con la de partida, que no reescribe nada. */
export const atributoDePaleta = (p: PaletaRecorrido): PaletaRecorrido | undefined => (p === PALETA_DE_PARTIDA ? undefined : p);
