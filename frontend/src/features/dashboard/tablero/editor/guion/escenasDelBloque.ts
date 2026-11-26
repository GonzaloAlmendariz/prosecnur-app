/**
 * Las escenas que muestran un bloque de la página (auditoría del editor, K2 y K10; sección Dirección, "Del bloque a la
 * escena y de vuelta"). Las leen la marca del bloque en Diseño (`EscenasDelBloque`), que dice en cuántas escenas está y
 * abre la elegida en Armar, y el aviso que sale al cambiar el tipo o la pregunta de un bloque que una escena muestra.
 *
 * Una escena muestra el bloque si su encuadre lo enciende o, en un paso sin escena leída, si es su foco
 * (`escenaMuestra`, la misma regla de "Presentar" desde Diseño).
 *
 * Puro: lo prueba `escenasDelBloque.test.ts`.
 */

import { enumerar } from "../../../../../lib/enumerar";
import type { Tablero } from "../../modelo/tipos";
import { escenaMuestra } from "../../recorridos/presentarDesdeDiseno";

export type EscenaQueMuestra = {
  recorrido: string;
  /** Nombre del recorrido, como en su pestaña. */
  nombre: string;
  escena: string;
  /** Número de la escena en su recorrido, desde 1. */
  numero: number;
  titular: string;
};

export const nombreDelRecorrido = (nombre: string): string => nombre.trim() || "Recorrido sin nombre";

/** En el orden de los recorridos y, dentro de cada uno, en el de sus escenas. */
export function escenasQueMuestran(t: Pick<Tablero, "recorridos">, bloque: string): EscenaQueMuestra[] {
  return t.recorridos.flatMap((r) =>
    r.pasos.flatMap((p, i) =>
      escenaMuestra(p, bloque) ? [{ recorrido: r.id, nombre: nombreDelRecorrido(r.nombre), escena: p.id, numero: i + 1, titular: p.titular.trim() }] : [],
    ),
  );
}

/** "En 1 escena", "En 3 escenas". La ayuda de la marca. */
export function textoDeLaMarca(escenas: readonly EscenaQueMuestra[]): string {
  return escenas.length === 1 ? "En 1 escena" : `En ${escenas.length} escenas`;
}

/** Nombre accesible de la marca: lo que hace al pulsarla. */
export function nombreDeLaMarca(escenas: readonly EscenaQueMuestra[]): string {
  return escenas.length === 1 ? "Abrir la escena con este bloque" : `Elegir entre las ${escenas.length} escenas con este bloque`;
}

/** Una opción del menú de la marca: "Escena 3: Sexo y edad", o solo "Escena 3" si no tiene titular. */
export function textoDeLaOpcion(e: Pick<EscenaQueMuestra, "numero" | "titular">): string {
  return e.titular ? `Escena ${e.numero}: ${e.titular}` : `Escena ${e.numero}`;
}

/** Las escenas agrupadas por recorrido, en orden: los grupos del menú. */
export function porRecorrido(escenas: readonly EscenaQueMuestra[]): { recorrido: string; nombre: string; escenas: EscenaQueMuestra[] }[] {
  const grupos: { recorrido: string; nombre: string; escenas: EscenaQueMuestra[] }[] = [];
  for (const e of escenas) {
    const g = grupos.find((x) => x.recorrido === e.recorrido);
    if (g) g.escenas.push(e);
    else grupos.push({ recorrido: e.recorrido, nombre: e.nombre, escenas: [e] });
  }
  return grupos;
}

/**
 * El aviso de Diseño al cambiar el tipo o la pregunta de un bloque que una escena muestra (K10): la causa ("está en 2
 * escenas") y dónde se ve el cambio ("Recorrido 1 (escenas 1 y 3)"). `null` si ninguna escena lo muestra.
 */
export function avisoDeCambioCitado(escenas: readonly EscenaQueMuestra[]): { mensaje: string; detalle: string } | null {
  if (!escenas.length) return null;
  const mensaje = escenas.length === 1 ? "Este bloque está en 1 escena" : `Este bloque está en ${escenas.length} escenas`;
  const donde = porRecorrido(escenas).map((g) => {
    const numeros = g.escenas.map((e) => e.numero);
    return `${g.nombre} (${numeros.length === 1 ? "escena" : "escenas"} ${enumerar(numeros)})`;
  });
  return { mensaje, detalle: `El cambio también se ve en ${enumerar(donde)}.` };
}

/** La firma de lo que, al cambiar, cambia lo que la escena muestra del bloque: su tipo y sus preguntas. */
export function firmaDeLoCitado(b: { tipo: string; consulta: { variables: readonly string[] } | null }): string {
  return `${b.tipo}|${(b.consulta?.variables ?? []).join(",")}`;
}
