import type { PuntoEnPantalla } from "./separar";

/**
 * Marcadores que se tocan en pantalla, juntos en un grupo. De lejos (todo un
 * distrito a 1024 px) la espiral abría decenas de UMP con sus guías cruzadas;
 * agrupadas, cada montón es un solo marcador con su conteo que al clic acerca
 * la cámara a sus miembros. De cerca no se agrupa y vuelve la espiral.
 *
 * API:
 * - `agruparQueSeTocan(puntos, minimo, diametroMaximo?)`: grupos de puntos a
 *   menos de `minimo` px, encadenados o con un diámetro tope.
 * - `agruparUmpQueSePisan(puntos)`: la regla del distrito, sólo los que se pisan.
 * - `centroDeGrupo(grupo)`: el centro en pantalla donde va el marcador.
 * - `debeAgrupar(escala)`: si a esta escala de cámara se agrupa.
 */

/** Por debajo de esta escala de cámara (píxeles por metro) los marcadores que se tocan se agrupan. */
export const ESCALA_SIN_GRUPOS = 0.5;

export function debeAgrupar(escala: number): boolean {
  return Number.isFinite(escala) && escala < ESCALA_SIN_GRUPOS;
}

/**
 * Por debajo de esta distancia entre centros (px) dos marcadores de UMP se pisan de verdad: más de un cuarto de su
 * diámetro (24 px) queda tapado. Los que sólo se rozan no se agrupan; se abren en espiral.
 */
export const UMBRAL_DE_GRUPO_DE_UMP = 18;
/**
 * Lo más que separa a dos miembros de un mismo grupo (px). Antes se encadenaba sin tope y, en Los Olivos a 1024 px,
 * 24 de 25 UMP terminaban en una sola píldora: el estado de cada UMP no se veía sin acercar.
 */
export const DIAMETRO_DE_GRUPO_DE_UMP = 30;

/**
 * Grupos de puntos a menos de `minimo` px. Sin `diametroMaximo`, encadenados:
 * si A toca a B y B a C, los tres van juntos. Con él, dos grupos sólo se unen
 * si ningún par de sus miembros queda a más de `diametroMaximo` (los pares más
 * cercanos se unen primero), así una fila de marcadores que se rozan no se
 * vuelve un solo grupo. Conserva el orden de entrada dentro de cada grupo y
 * entre grupos (por su primer punto).
 */
export function agruparQueSeTocan<T extends PuntoEnPantalla>(puntos: readonly T[], minimo: number, diametroMaximo = Infinity): T[][] {
  const padre = puntos.map((_, indice) => indice);
  const miembros = puntos.map((_, indice) => [indice]);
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
  const distancia = (i: number, j: number) => Math.hypot(puntos[i].px - puntos[j].px, puntos[i].py - puntos[j].py);
  const pares: Array<[number, number, number]> = [];
  for (let i = 0; i < puntos.length; i += 1) {
    for (let j = i + 1; j < puntos.length; j += 1) {
      const d = distancia(i, j);
      if (d < minimo) pares.push([d, i, j]);
    }
  }
  pares.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  for (const [, i, j] of pares) {
    const a = raiz(i);
    const b = raiz(j);
    if (a === b) continue;
    if (Number.isFinite(diametroMaximo) && miembros[a].some((m) => miembros[b].some((n) => distancia(m, n) > diametroMaximo))) continue;
    const queda = Math.min(a, b);
    const sale = Math.max(a, b);
    padre[sale] = queda;
    miembros[queda] = [...miembros[queda], ...miembros[sale]];
    miembros[sale] = [];
  }
  const grupos = new Map<number, T[]>();
  puntos.forEach((punto, indice) => {
    const r = raiz(indice);
    grupos.set(r, [...(grupos.get(r) ?? []), punto]);
  });
  return [...grupos.entries()].sort((a, b) => a[0] - b[0]).map(([, grupo]) => grupo);
}

/** Los marcadores de UMP que se pisan de verdad, en grupos chicos (`UMBRAL_DE_GRUPO_DE_UMP`, `DIAMETRO_DE_GRUPO_DE_UMP`). */
export function agruparUmpQueSePisan<T extends PuntoEnPantalla>(puntos: readonly T[]): T[][] {
  return agruparQueSeTocan(puntos, UMBRAL_DE_GRUPO_DE_UMP, DIAMETRO_DE_GRUPO_DE_UMP);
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
