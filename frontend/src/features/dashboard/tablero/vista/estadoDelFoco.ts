/**
 * La línea de estado del marco de un gráfico en foco: lo que está puesto sobre el gráfico y ni el hilo de pasos ni el título
 * dicen ya. Es texto, no mando: los mandos están en la esfera del gráfico (`esfera/`).
 *
 * Hasta el 2026-11-25 esto lo decía una fila de fichas con botones entre el título y el gráfico; el dueño del producto la
 * retiró porque repetía la esfera. Lo que la fila informaba y sigue haciendo falta es poco:
 *
 * - Un filtro en efecto cambia la base de la cifra: se dice siempre que el hilo no lo muestre (el filtro que trae la
 *   escena del guion no es un paso, y un paso plegado en "+2" no se lee).
 * - La pregunta con que se compara, por la misma razón.
 * - Los grupos que se ven, si no son todos ("12 de 16 grupos"): los que faltan no están en el dibujo.
 *
 * El reparto, el orden y la marca del total se ven en el dibujo y en el pie: no se repiten aquí.
 *
 * Archivo puro: lo prueba `estadoDelFoco.test.ts`.
 */

import type { FichaDeFoco } from "./fichas/modeloDeFichas";
import { gruposLlenos, textoDeLosGrupos, type OfertaDeForma } from "./fichas/modeloDeForma";

/** Un dato de la línea: va en su propio lugar, sin unirse a los demás con comas. */
export type DatoDeEstado = { clave: string; texto: string };

const llano = (t: string): string => t.toLocaleLowerCase("es").replace(/\s+/g, " ").trim();

/** ¿Alguno de los textos a la vista ya dice este? Un filtro también lo dice el título de una relación, con su opción entre comillas. */
export function yaDicho(texto: string, dichos: readonly string[]): boolean {
  const t = llano(texto);
  const corte = t.indexOf(": ");
  const pregunta = corte > 0 ? t.slice(0, corte) : null;
  const opcion = corte > 0 ? t.slice(corte + 2) : null;
  return dichos.map(llano).some((d) => d.includes(t) || (pregunta !== null && opcion !== null && d.includes(`"${opcion}"`) && d.includes(pregunta)));
}

/** Lo que está puesto, leído de las fichas del paso: los filtros en efecto y la pregunta de comparar. */
export function condicionesEnEfecto(fichas: readonly FichaDeFoco[]): DatoDeEstado[] {
  return fichas.flatMap((f) => ((f.clave.startsWith("filtro:") || f.clave === "comparar") && f.llena && f.valor ? [{ clave: f.clave, texto: f.valor }] : []));
}

export type EntradaDeEstado = {
  fichas: readonly FichaDeFoco[];
  /** Lo que el gráfico comparado en foco dice de sus grupos; `null` si no está comparado. */
  oferta: Pick<OfertaDeForma, "grupos" | "vistos"> | null;
  /** Los textos que ya están a la vista en el marco: el título y los pasos del hilo que no quedaron plegados. */
  dichos: readonly string[];
};

/** Los datos de la línea de estado, en su orden: filtros, comparación y grupos. Vacía si el marco ya lo dice todo. */
export function estadoDelFoco({ fichas, oferta, dichos }: EntradaDeEstado): DatoDeEstado[] {
  const puestas = condicionesEnEfecto(fichas).filter((d) => !yaDicho(d.texto, dichos));
  const filtros = puestas.filter((d) => d.clave !== "comparar");
  const comparar = puestas.filter((d) => d.clave === "comparar");
  const grupos = oferta && gruposLlenos(oferta) ? [{ clave: "grupos", texto: textoDeLosGrupos(oferta) }] : [];
  return [...filtros, ...comparar, ...grupos];
}
