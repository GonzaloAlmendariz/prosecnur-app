/**
 * Del tablero al foco y de vuelta (prototipo aprobado del foco, `tablero.js`, `abrirFoco`, `presentarDesde`; y
 * `presentar.js`, `entrarVolando`, `salirHacia`, `dejarHueco`). Cada bloque de la página que una escena encuadra ofrece
 * "Foco" y "Presentar desde aquí": la sala se abre sobre la página y el bloque sale de su rectángulo y vuela a la lámina;
 * al terminar o al explorar el tablero, vuelve a su lugar en la página.
 *
 * Aquí, lo que no depende de la pantalla: qué escena encuadra un bloque y los tipos con que la página y la sala se hablan.
 * Lo comparten la Vista previa de la app y el tablero publicado. Archivo puro: lo prueba `salaDesdeLaPagina.test.ts`.
 */

import { escenasDelRecorrido } from "../escenas/entradas";
import { CATALOGO } from "../modelo/catalogo";
import type { Bloque, Tablero } from "../modelo/tipos";

/**
 * Un bloque en la página, en píxeles de pantalla (`getBoundingClientRect`), con la letra de su cuerpo y el fondo de su
 * tarjeta: el bloque vuela con ellos para que al salir y al llegar se vea igual que en la página.
 */
export type RectDePantalla = { left: number; top: number; width: number; height: number; letra?: number; fondo?: string };

/** La escena con que se abre la sala: el recorrido y su lugar, desde 0. */
export type EscenaDeLaSala = { recorrido: string; indice: number };

/**
 * La página que queda bajo la sala, como la ve Presentar: de qué bloque salió, dónde está cada uno para volver y el hueco
 * que deja el que está en la sala. Sin ella, Presentar abre y cierra como siempre.
 */
export type PaginaBajoLaSala = {
  /** El bloque por el que se abrió la sala y si entra ya en foco. */
  desde: { bloque: string; foco: boolean };
  /** El rectángulo del bloque en la página, o `null` si la página no lo tiene. */
  medir: (bloque: string) => RectDePantalla | null;
  /** Lleva el bloque a la vista antes de que vuelva a su lugar. */
  situar: (bloque: string) => void;
  /** El bloque que está fuera de la página (deja su hueco con filete), o `null`. */
  hueco: (bloque: string | null) => void;
};

/** Lo que la página ofrece en cada bloque para abrir la sala (`PaginaRender`, `aLaSala`). */
export type SalidaALaSala = {
  /** ¿El bloque se puede llevar a la sala? Solo los que encuadra alguna escena. */
  ofrece: (bloque: Bloque) => boolean;
  alFoco: (bloque: string) => void;
  alPresentar: (bloque: string) => void;
  /** El bloque que está en la sala: su lugar queda como hueco. */
  fuera: string | null;
};

/** El id del bloque de una entrada de escena (`lado~bloque`). */
export const bloqueDeLaClave = (clave: string): string => clave.slice(clave.indexOf("~") + 1);

/**
 * La escena que encuadra el bloque, para presentar desde él (prototipo, `presentarDesde`): las escenas sin clase que lo
 * muestran, mejor las que no son la vista general de la página; si la última vista es una de ellas, esa. `null` si ningún
 * recorrido lo muestra.
 */
export function escenaDelBloque(t: Tablero, bloque: string, ultima: EscenaDeLaSala | null = null): EscenaDeLaSala | null {
  const con: { e: EscenaDeLaSala; general: boolean }[] = [];
  for (const r of t.recorridos) {
    escenasDelRecorrido(t, r).forEach((e, indice) => {
      if (e.clase === null && e.encuadre.bloques.some((x) => x.bloque === bloque)) con.push({ e: { recorrido: r.id, indice }, general: e.composicion === "pagina" });
    });
  }
  const finas = con.filter((x) => !x.general);
  const lista = (finas.length ? finas : con).map((x) => x.e);
  if (!lista.length) return null;
  return (ultima ? lista.find((x) => x.recorrido === ultima.recorrido && x.indice === ultima.indice) : undefined) ?? lista[0];
}

/** ¿El bloque se puede llevar a la sala? Uno con cifras que alguna escena encuadra. */
export function bloqueParaLaSala(t: Tablero, b: Bloque): boolean {
  return CATALOGO[b.tipo].conConsulta && escenaDelBloque(t, b.id) !== null;
}
