import type { PuntoEnPantalla } from "./separar";

/**
 * Marcadores que se tocan en pantalla, juntos en un grupo. De lejos (todo un
 * distrito a 1024 px) la espiral abría decenas de UMP con sus guías cruzadas;
 * agrupadas, cada montón es un solo marcador con su conteo que al clic acerca
 * la cámara a sus miembros. De cerca no se agrupa y vuelve la espiral.
 *
 * API:
 * - `agruparQueSeTocan(puntos, minimo)`: grupos de puntos encadenados a menos
 *   de `minimo` px (si A toca a B y B a C, los tres van juntos). Conserva el
 *   orden de entrada dentro de cada grupo y entre grupos (por su primer punto).
 * - `centroDeGrupo(grupo)`: el centro en pantalla donde va el marcador.
 * - `debeAgrupar(escala)`: si a esta escala de cámara se agrupa.
 */

/** Por debajo de esta escala de cámara (píxeles por metro) los marcadores que se tocan se agrupan. */
export const ESCALA_SIN_GRUPOS = 0.5;

export function debeAgrupar(escala: number): boolean {
  return Number.isFinite(escala) && escala < ESCALA_SIN_GRUPOS;
}

export function agruparQueSeTocan<T extends PuntoEnPantalla>(puntos: readonly T[], minimo: number): T[][] {
  const padre = puntos.map((_, indice) => indice);
  const raiz = (i: number): number => {
    let r = i;
    while (padre[r] !== r) r = padre[r];
    let k = i;
    while (padre[k] !== r) {
      const siguiente = padre[k];
      padre[k] = r;
      k = siguiente;
    }
    return r;
  };
  for (let i = 0; i < puntos.length; i += 1) {
    for (let j = i + 1; j < puntos.length; j += 1) {
      if (Math.hypot(puntos[i].px - puntos[j].px, puntos[i].py - puntos[j].py) < minimo) {
        const a = raiz(i);
        const b = raiz(j);
        if (a !== b) padre[Math.max(a, b)] = Math.min(a, b);
      }
    }
  }
  const grupos = new Map<number, T[]>();
  puntos.forEach((punto, indice) => {
    const r = raiz(indice);
    grupos.set(r, [...(grupos.get(r) ?? []), punto]);
  });
  return [...grupos.entries()].sort((a, b) => a[0] - b[0]).map(([, grupo]) => grupo);
}

export function centroDeGrupo(grupo: readonly PuntoEnPantalla[]): { x: number; y: number } {
  if (!grupo.length) return { x: 0, y: 0 };
  const x = grupo.reduce((suma, punto) => suma + punto.px, 0) / grupo.length;
  const y = grupo.reduce((suma, punto) => suma + punto.py, 0) / grupo.length;
  return { x, y };
}

/** Cómo se nombra a los miembros con aviso: "1 pendiente", "2 pendientes"; "2 sin parte". */
export type PalabraDeAviso = { singular: string; plural: string };

export type ResumenDeGrupo = {
  /** Lo que dice la píldora del grupo: "24 UMP". */
  texto: string;
  /** Cuántos miembros llevan aviso (pendientes); el punto de aviso sólo va si hay alguno. */
  conAviso: number;
  /** Para el rótulo del cursor: "24 UMP, 2 pendientes". */
  rotulo: string;
};

/**
 * El resumen de un grupo de UMP. La píldora dice cuántas UMP agrupa, nunca un
 * número suelto que se lea como el de una UMP; el aviso cuenta sólo los
 * miembros que lo tienen, así un grupo con 22 de 24 completas no se ve
 * pendiente.
 */
export function resumenDeGrupo(miembros: ReadonlyArray<{ aviso: boolean }>, palabra: PalabraDeAviso): ResumenDeGrupo {
  const total = miembros.length;
  const conAviso = miembros.filter((miembro) => miembro.aviso).length;
  const texto = `${total} UMP`;
  const rotulo = conAviso ? `${texto}, ${conAviso} ${conAviso === 1 ? palabra.singular : palabra.plural}` : texto;
  return { texto, conAviso, rotulo };
}
