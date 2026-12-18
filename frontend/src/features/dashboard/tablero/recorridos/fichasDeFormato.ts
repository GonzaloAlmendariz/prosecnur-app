/**
 * Lo que la galería de formatos dice de cada estilo de lámina: para qué sirve, en una línea, y si es claro u oscuro
 * (la galería los agrupa así). El nombre lo da el modelo (`NOMBRES_DE_ESTILO`); un estilo que todavía no tiene ficha
 * aparece igual, sin su línea y entre los claros.
 *
 * Archivo puro: lo prueba `fichasDeFormato.test.ts`.
 */

import { esEstiloOscuro } from "../modelo/paletasDeRecorrido";
import { ESTILOS_RECORRIDO, type EstiloRecorrido } from "../modelo/tipos";

export type TonoDeEstilo = "claro" | "oscuro";

export type FichaDeEstilo = {
  /** Para qué sirve, en una línea. */
  uso: string;
  tono: TonoDeEstilo;
};

const FICHAS: Readonly<Record<string, FichaDeEstilo>> = {
  editorial: { uso: "Fondo cálido y tinta oscura, para leer en pantalla o imprimir.", tono: "claro" },
  acento: { uso: "Fondo del color de la paleta, con titulares y cifras en blanco.", tono: "claro" },
  informe: { uso: "Título de dimensión, filete y pie con la base, como un informe institucional.", tono: "claro" },
  banda: { uso: "Cabecera en una banda del color de la paleta, con el título en blanco.", tono: "claro" },
  titular: { uso: "Cifra y titular a gran tamaño, para una idea por escena.", tono: "claro" },
  minimo: { uso: "Sin adornos y con mucho aire alrededor del dato.", tono: "claro" },
  sala: { uso: "Fondo oscuro para proyectar en una sala con poca luz.", tono: "oscuro" },
  contraste: { uso: "Negro y blanco con un acento, para proyectores débiles.", tono: "oscuro" },
};

/** La ficha de un estilo; el tono lo decide el modelo (`esEstiloOscuro`), no esta tabla. */
export function fichaDeEstilo(estilo: string): FichaDeEstilo {
  const tono: TonoDeEstilo = (ESTILOS_RECORRIDO as readonly string[]).includes(estilo) && esEstiloOscuro(estilo as EstiloRecorrido) ? "oscuro" : (FICHAS[estilo]?.tono ?? "claro");
  return { uso: FICHAS[estilo]?.uso ?? "", tono };
}

/** Los estilos en dos grupos, claros primero, conservando el orden del modelo dentro de cada uno. */
export function estilosPorTono<T extends string>(estilos: readonly T[]): { tono: TonoDeEstilo; estilos: T[] }[] {
  const grupos: { tono: TonoDeEstilo; estilos: T[] }[] = [
    { tono: "claro", estilos: estilos.filter((e) => fichaDeEstilo(e).tono === "claro") },
    { tono: "oscuro", estilos: estilos.filter((e) => fichaDeEstilo(e).tono === "oscuro") },
  ];
  return grupos.filter((g) => g.estilos.length > 0);
}

export const NOMBRE_DEL_TONO: Readonly<Record<TonoDeEstilo, string>> = { claro: "Claros", oscuro: "Oscuros" };
