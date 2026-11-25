/**
 * Lo que el menú de esfera recibe: herramientas y dónde abrirse. No sabe de gráficos (prototipo aprobado, `menu-radial.js`:
 * "recibe acciones y no sabe de gráficos"). Las arma quien lo monta: en la app, `accionesDeLaEsfera.ts`; el visor podrá
 * dar las suyas.
 *
 * Archivo puro y sin importaciones de la app: lo pueden usar la app y el visor publicado.
 */

import type { Caja, Esquina, Obstaculo } from "./posicionDeLaEsfera";

/** Icono de una herramienta (los dibuja `MenuDeEsfera.tsx`). */
export type IconoDeEsfera =
  | "comparar"
  | "forma"
  | "lado"
  | "uno"
  | "traer"
  | "total"
  | "filtro"
  | "resaltar"
  | "volver"
  | "quitar"
  | "guardar"
  | "escena"
  | "mas"
  | "grafico"
  | "punto"
  | "ordenar"
  | "reparto"
  | "tabla"
  | "diferencias"
  | "anterior"
  | "siguiente"
  | "inicio"
  | "atras"
  | "rehacer"
  | "escenas"
  | "completa"
  | "negro"
  | "atajos"
  | "guion"
  | "terminar"
  | "controles"
  | "preguntar"
  | "mapa"
  | "automatica"
  | "explorar";

export type AccionDeEsfera = {
  /** Estable entre aperturas: con él se recuerda la última herramienta usada. */
  id: string;
  rotulo: string;
  icono?: IconoDeEsfera;
  /** En vez de icono, un texto corto dentro del círculo. */
  texto?: string;
  /** En vez de icono, una miniatura (una forma de "Ver como"); la dibuja quien monta. */
  mini?: string;
  /** Apagada: por qué no se puede. Se ve apagada y lo dice; no desaparece. */
  causa?: string | null;
  /** Elegida en una lista de una sola opción (`menuitemradio`). `undefined`: no es una elección. */
  marcada?: boolean;
  /** Nombre accesible, si dice más que el rótulo. */
  nombre?: string;
  /** Abre un segundo nivel en el mismo sitio. */
  sub?: () => readonly AccionDeEsfera[];
  hacer?: () => void;
  /** Dónde queda lo que cambió (una ficha, el gráfico): al elegirla, la herramienta viaja hasta ahí. */
  destino?: () => { left: number; top: number; right: number; bottom: number } | null;
};

/** Dónde se abre la esfera, en px de pantalla. */
export type AperturaDeEsfera = {
  x: number;
  y: number;
  /** El contenedor donde caben las herramientas (nada se sale de él). */
  caja: Caja;
  obstaculos: readonly Obstaculo[];
  titulo: string;
  esquina?: Esquina;
  /** Herramientas de 48 px. */
  tactil?: boolean;
  /** Se abrió con el teclado (Intro): los números de atajo se ven desde el principio. */
  teclado?: boolean;
};

/** Por qué se cerró: Esc o la esfera (el foco vuelve a quien la abrió), un toque fuera, Tab o una herramienta elegida. */
export type MotivoDeCierre = "esc" | "esfera" | "fuera" | "tab" | "eleccion";
