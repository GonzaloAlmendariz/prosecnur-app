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
  | "explorar"
  | "grupos"
  | "ajustes"
  | "tema";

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
  /**
   * Con `marcada`, una casilla (`menuitemcheckbox`): elegirla la marca o la desmarca y la esfera sigue abierta, para marcar
   * varias seguidas (los grupos de una comparación).
   */
  casilla?: boolean;
  /** Un grupo con algo puesto (una comparación, un filtro): se ve con el borde del acento. */
  puesta?: boolean;
  /**
   * El grupo del resto (el "Más" del gráfico). Si las herramientas no caben y las últimas pasan al "Más" de la esfera, su
   * contenido se une al de ese "Más" en vez de quedar un "Más" dentro de otro.
   */
  resto?: boolean;
  /**
   * Si no se puede, no se ve en su segundo nivel (lo que se usa menos: Resaltar el mayor, Diferencias, Ordenar, Grupos).
   * Las demás apagadas siguen a la vista con su causa (un filtro del guion, una pregunta que no cabe).
   */
  prescindible?: boolean;
  /** Lo que tiene puesto ("Sexo: Mujer"): la lista lo dice debajo del nombre. */
  detalle?: string;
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
  /** La herramienta de primer nivel cuyo segundo nivel se abre de entrada (la tecla C abre "Comparar"). */
  nivel?: string;
};

/** Por qué se cerró: Esc o la esfera (el foco vuelve a quien la abrió), un toque fuera, Tab o una herramienta elegida. */
export type MotivoDeCierre = "esc" | "esfera" | "fuera" | "tab" | "eleccion";
