/**
 * Qué pasa con las escenas de los recorridos al borrar bloques del tablero (contrato de escenas, sección 7,
 * "Borrar un bloque se lleva escenas sin avisar"): el bloque sale del encuadre de cada escena que lo mostraba, la
 * escena se recompone a la composición de partida del número de bloques que le queda (la vista general sigue
 * siendo vista general) y solo se borra la escena que queda sin bloques. Quien borra avisa cuántas escenas lo
 * mostraban y cuántas se borraron (`avisoDeBorrarBloques`).
 *
 * Archivo puro.
 */

import { escenaDelPaso, pasoConEscena, recomponer } from "./operacionesDeEscenas";
import type { Escena, Recorrido, Tablero } from "./tipos";

export type EfectoEnLosRecorridos = {
  /** Escenas que mostraban alguno de los bloques. */
  mostradas: number;
  /** De esas, las que quedaron sin bloques y se borran. */
  borradas: number;
};

type Plan = { recorridos: (Recorrido & { cambio: boolean })[]; efecto: EfectoEnLosRecorridos };

/** La escena sin los bloques: `null` si queda sin ninguno (y no es la vista general de su página). */
export function escenaSinBloques(e: Escena, quitar: ReadonlySet<string>): Escena | null {
  if (e.clase !== null || !e.encuadre.bloques.some((x) => quitar.has(x.bloque))) return e;
  const bloques = e.encuadre.bloques.filter((x) => !quitar.has(x.bloque));
  const general = e.composicion === "pagina" && e.encuadre.pagina !== null;
  if (!bloques.length && !general) return null;
  return recomponer({ ...e, composicion: general ? "pagina" : null, encuadre: { ...e.encuadre, bloques } });
}

function planear(antes: Tablero, despues: Pick<Tablero, "paginas" | "recorridos">, ids: readonly string[]): Plan {
  const quitar = new Set(ids);
  let mostradas = 0;
  let borradas = 0;
  const recorridos = antes.recorridos.map((r) => {
    let cambio = false;
    const pasos = r.pasos.flatMap((p) => {
      const e = escenaDelPaso(antes, r, p);
      const nueva = escenaSinBloques(e, quitar);
      if (nueva === e) return [p];
      cambio = true;
      mostradas += 1;
      if (nueva === null) {
        borradas += 1;
        return [];
      }
      return [pasoConEscena(despues, nueva)];
    });
    return { ...r, pasos, cambio };
  });
  return { recorridos, efecto: { mostradas, borradas } };
}

/** Cuántas escenas mostraban los bloques y cuántas se borrarían, sin cambiar nada. */
export function efectoDeBorrarBloques(t: Tablero, ids: readonly string[]): EfectoEnLosRecorridos {
  return planear(t, t, ids).efecto;
}

/**
 * Los recorridos de `despues` (el documento ya sin los bloques) con cada escena recompuesta. `antes` es el
 * documento con los bloques: de ahí se lee la escena de cada paso.
 */
export function recorridosSinBloques(antes: Tablero, despues: Tablero, ids: readonly string[]): Recorrido[] {
  const plan = planear(antes, despues, ids);
  return plan.recorridos.map(({ cambio, ...r }, i) => (cambio ? r : antes.recorridos[i]));
}

/**
 * Lo que dice el aviso de borrar bloques cuando algún recorrido los mostraba; `null` si ninguno. Dice cuántas
 * escenas los mostraban, cuántas se recompusieron y cuántas se borraron porque quedaron sin gráficos.
 */
export function avisoDeBorrarBloques(efecto: EfectoEnLosRecorridos, bloques = 1): string | null {
  const { mostradas, borradas } = efecto;
  if (!mostradas) return null;
  const que = bloques === 1 ? "este bloque" : "estos bloques";
  const sujeto = mostradas === 1 ? `Una escena de los recorridos mostraba ${que}` : `${mostradas} escenas de los recorridos mostraban ${que}`;
  const recompuestas = mostradas - borradas;
  if (!borradas) return `${sujeto} y ${mostradas === 1 ? "se recompuso" : "se recompusieron"} con los gráficos que quedan.`;
  if (!recompuestas) return `${sujeto} y ${borradas === 1 ? "se borró porque quedó" : "se borraron porque quedaron"} sin gráficos.`;
  const parte1 = `${recompuestas} ${recompuestas === 1 ? "se recompuso" : "se recompusieron"}`;
  const parte2 = `${borradas} ${borradas === 1 ? "se borró porque quedó" : "se borraron porque quedaron"} sin gráficos`;
  return `${sujeto}: ${parte1} y ${parte2}.`;
}

/** Cuántas escenas de los recorridos muestran la página: las que se borran con ella (`borrarPagina`). */
export function escenasDeLaPagina(t: Pick<Tablero, "recorridos">, paginaId: string): number {
  return t.recorridos.reduce((n, r) => n + r.pasos.filter((p) => p.pagina === paginaId).length, 0);
}

/** Lo que dice el aviso de borrar una página cuando algún recorrido la mostraba; `null` si ninguno. */
export function avisoDeBorrarPagina(escenas: number): string | null {
  if (!escenas) return null;
  return escenas === 1 ? "Una escena de los recorridos mostraba esta página y se borró." : `${escenas} escenas de los recorridos mostraban esta página y se borraron.`;
}
