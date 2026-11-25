/**
 * Lo que dice cada apartado de la lectura de un recorrido (prototipo aprobado, `leer.js`): el primero es la cabecera
 * del informe, con el nombre del recorrido arriba, el titular de la primera escena, su texto de apoyo como bajada, su
 * párrafo de lectura y los datos del estudio; los demás llevan su número, su titular, su párrafo (o su apoyo) y el
 * filtro de la escena.
 *
 * Archivo puro: sin React, sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { formatoCasos } from "../modelo/formato";
import type { Escena, Filtro } from "../modelo/tipos";
import type { DatosDelEstudio } from "./maquetas/comun";

export type TextoDelApartado = {
  cabecera: boolean;
  /** Sobre el titular de la cabecera: el nombre del recorrido. */
  ceja: string | null;
  titular: string;
  bajada: string | null;
  parrafo: string | null;
  /** Al pie: el filtro de la escena o, en la cabecera, los datos del estudio. */
  nota: string | null;
};

/** "1,283 casos. Del 13 de junio de 2026 al 3 de julio de 2026.": solo lo que el estudio declara. */
export function datosEnUnaLinea(estudio: DatosDelEstudio): string | null {
  const partes = [estudio.casos !== null ? formatoCasos(estudio.casos) : null, estudio.ambito, estudio.periodo].filter((x): x is string => !!x && !!x.trim());
  return partes.length ? `${partes.map((p) => p.trim().replace(/\.$/, "")).join(". ")}.` : null;
}

export function textoDelApartado(e: Pick<Escena, "titular" | "lectura" | "apoyo" | "estado">, indice: number, recorrido: string, estudio: DatosDelEstudio, rotuloDeFiltro: (f: Filtro) => string): TextoDelApartado {
  const titular = e.titular.trim();
  const lectura = e.lectura.trim();
  const apoyo = e.apoyo.trim();
  const filtro = e.estado.filtro.map(rotuloDeFiltro).join(" y ");
  if (indice === 0) {
    return {
      cabecera: true,
      ceja: recorrido,
      titular,
      // Con los dos textos, el apoyo es la bajada y la lectura el párrafo; con uno, va como párrafo.
      bajada: lectura && apoyo ? apoyo : null,
      parrafo: lectura || apoyo || null,
      nota: [filtro ? `${filtro}.` : null, datosEnUnaLinea(estudio)].filter(Boolean).join(" ") || null,
    };
  }
  return { cabecera: false, ceja: null, titular, bajada: null, parrafo: lectura || apoyo || null, nota: filtro || null };
}
