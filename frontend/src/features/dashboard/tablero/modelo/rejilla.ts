/**
 * Rejilla del tablero: 12 columnas en escritorio, 6 en tableta y 1 en teléfono
 * (ADR 0151 §1; prototipo aprobado, `tmp/revamp-dashboard/js/modelo.js`).
 *
 * Las posiciones son las del documento (`posicion {col, fila, ancho, alto}`,
 * desde 0, en celdas). Ninguna función muta lo que recibe: devuelven copias con
 * la posición nueva, en el mismo orden de entrada.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { ColumnasDeRejilla } from "./contratoVista";
import type { Posicion } from "./tipos";

/** Alto de una fila y separación entre celdas, en píxeles (prototipo, `TB.REJILLA`). */
export const REJILLA = { fila: 36, separacion: 12 } as const;

/** Lo mínimo que la rejilla necesita de un bloque. */
export type ConPosicion = { id: string; posicion: Posicion };

/** ¿Dos posiciones comparten al menos una celda? */
export function choca(a: Posicion, b: Posicion): boolean {
  return a.col < b.col + b.ancho && b.col < a.col + a.ancho && a.fila < b.fila + b.alto && b.fila < a.fila + a.alto;
}

/** Fila siguiente a la última ocupada: el alto de la página en filas. */
export function filasOcupadas(bloques: readonly ConPosicion[]): number {
  return bloques.reduce((m, b) => Math.max(m, b.posicion.fila + b.posicion.alto), 0);
}

/** Columnas según el ancho disponible en píxeles (prototipo, `anchoEfectivo`). */
export function columnasPorAncho(px: number): ColumnasDeRejilla {
  if (px < 560) return 1;
  if (px < 860) return 6;
  return 12;
}

/** Alto en píxeles de un bloque de `alto` filas. */
export function altoEnPixeles(alto: number): number {
  const filas = Math.max(1, Math.round(alto));
  return filas * REJILLA.fila + (filas - 1) * REJILLA.separacion;
}

function conPosicion<T extends ConPosicion>(b: T, posicion: Posicion): T {
  return { ...b, posicion };
}

/**
 * La página sin solapes y sin mover a nadie de más: cada bloque queda en su fila y solo baja, lo justo, el que
 * comparte celdas con otro (checklist del tablero armado a mano, ítem 8; auditoría del editor, E3). Ningún bloque sube
 * a un hueco: la página se compacta solo con "Acomodar" (`empacar`).
 *
 * - `fijos` son los que no ceden, en orden de prioridad (el que se soltó, el que cambió de tamaño, el nuevo). Si dos
 *   fijos comparten celdas, baja el segundo.
 * - Los demás se recorren en orden de lectura. El que queda bajo un fijo, o bajo un vecino que ya bajó, baja hasta la
 *   primera fila donde cabe.
 * - `cedido` es el lugar que dejó el primer fijo al moverse. El vecino sobre el que cae toma ese lugar si cabe ahí
 *   sin tocar a nadie: los dos intercambian sitio. Si no cabe, baja.
 */
export function apartar<T extends ConPosicion>(
  bloques: readonly T[],
  fijos: readonly string[] = [],
  cols: number = 12,
  cedido: Posicion | null = null,
): T[] {
  const enRejilla = (p: Posicion): Posicion => {
    const ancho = Math.max(1, Math.min(cols, Math.round(p.ancho)));
    return {
      col: Math.max(0, Math.min(cols - ancho, Math.round(p.col))),
      fila: Math.max(0, Math.round(p.fila)),
      ancho,
      alto: Math.max(1, Math.round(p.alto)),
    };
  };
  const prioridad = new Map(fijos.map((id, i) => [id, i]));
  const orden = bloques
    .map((b, i) => ({ id: b.id, p: enRejilla(b.posicion), i }))
    .sort(
      (x, y) =>
        (prioridad.get(x.id) ?? fijos.length) - (prioridad.get(y.id) ?? fijos.length) ||
        x.p.fila - y.p.fila ||
        x.p.col - y.p.col ||
        x.i - y.i,
    );
  const puestos: Posicion[] = [];
  const porId = new Map<string, Posicion>();
  const sitio = cedido ? enRejilla(cedido) : null;
  const principal = fijos.length && orden.length && orden[0].id === fijos[0] ? orden[0].p : null;
  orden.forEach((o, n) => {
    let p = o.p;
    const tocaAlguno = (q: Posicion) => puestos.some((x) => choca(q, x));
    if (tocaAlguno(p)) {
      const alCedido: Posicion | null =
        sitio && principal && !prioridad.has(o.id) && choca(p, principal) && sitio.fila !== p.fila ? { ...p, fila: sitio.fila } : null;
      const libre = (q: Posicion) => !tocaAlguno(q) && orden.every((x, m) => m <= n || !choca(q, x.p));
      if (alCedido && sitio && choca(alCedido, sitio) && libre(alCedido)) {
        p = alCedido;
      } else {
        p = { ...p };
        while (tocaAlguno(p)) p.fila += 1;
      }
    }
    puestos.push(p);
    porId.set(o.id, p);
  });
  return bloques.map((b) => {
    const p = porId.get(b.id);
    const igual = p && p.col === b.posicion.col && p.fila === b.posicion.fila && p.ancho === b.posicion.ancho && p.alto === b.posicion.alto;
    return !p || igual ? b : conPosicion(b, p);
  });
}

/**
 * Reacomodo en tableta (6 columnas) y teléfono (1 columna), en orden de lectura
 * (fila y después columna). En 12 columnas devuelve las posiciones tal cual.
 *
 * - En 6 columnas, un bloque de 7 o más columnas ocupa las 6; los demás, 3.
 * - En 1 columna todos ocupan la columna entera, con el alto mínimo de su tipo
 *   si se pasa `altoMinimo`.
 */
export function reflujo<T extends ConPosicion>(
  bloques: readonly T[],
  cols: ColumnasDeRejilla,
  altoMinimo?: (b: T) => number,
): T[] {
  if (cols === 12) return bloques.map((b) => conPosicion(b, { ...b.posicion }));
  const orden = bloques
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.posicion.fila - y.b.posicion.fila || x.b.posicion.col - y.b.posicion.col || x.i - y.i);
  const puestos: Posicion[] = [];
  const porId = new Map<string, Posicion>();
  let piso = 0;
  for (const { b } of orden) {
    const ancho = cols === 1 ? 1 : b.posicion.ancho >= 7 ? 6 : 3;
    const alto = Math.max(1, Math.round(b.posicion.alto), cols === 1 && altoMinimo ? altoMinimo(b) : 1);
    let elegido: Posicion | null = null;
    for (let fila = piso; elegido === null; fila += 1) {
      for (let col = 0; col + ancho <= cols; col += 1) {
        const p = { col, fila, ancho, alto };
        if (!puestos.some((q) => choca(p, q))) {
          elegido = p;
          break;
        }
      }
    }
    puestos.push(elegido);
    porId.set(b.id, elegido);
    piso = elegido.fila;
  }
  // En 6 columnas, un bloque de media fila sin vecino en la otra mitad ocupa la fila entera: tres tercios pasan a dos
  // y uno, y el que queda solo no deja media fila vacía a su lado.
  if (cols === 6) {
    for (const p of puestos) {
      if (p.ancho !== 3) continue;
      const otraMitad = { col: p.col === 0 ? 3 : 0, fila: p.fila, ancho: 3, alto: p.alto };
      if (!puestos.some((q) => q !== p && choca(otraMitad, q))) {
        p.col = 0;
        p.ancho = 6;
      }
    }
  }
  return bloques.map((b) => conPosicion(b, porId.get(b.id) ?? b.posicion));
}

/**
 * Filas que cierran: cada bloque baja hasta el borde de su banda (el grupo de bloques cuyas filas se tocan) o hasta
 * el bloque que tiene debajo en sus columnas. Así los bloques de una fila terminan a la misma altura (se estiran al
 * más alto) y la fila siguiente no arranca escalonada. Solo crece: el alto declarado sigue siendo el mínimo.
 */
export function igualarFilas<T extends ConPosicion>(bloques: readonly T[]): T[] {
  const orden = bloques.map((b, i) => ({ b, i })).sort((x, y) => x.b.posicion.fila - y.b.posicion.fila || x.i - y.i);
  const bandas: (typeof orden)[] = [];
  let fin = -1;
  for (const o of orden) {
    const p = o.b.posicion;
    if (!bandas.length || p.fila >= fin) {
      bandas.push([o]);
      fin = p.fila + p.alto;
    } else {
      bandas[bandas.length - 1].push(o);
      fin = Math.max(fin, p.fila + p.alto);
    }
  }
  const altos = new Map<number, number>();
  for (const banda of bandas) {
    const borde = Math.max(...banda.map((o) => o.b.posicion.fila + o.b.posicion.alto));
    for (const o of banda) {
      const p = o.b.posicion;
      const debajo = banda
        .map((x) => x.b.posicion)
        .filter((q) => q !== p && q.fila >= p.fila + p.alto && q.col < p.col + p.ancho && p.col < q.col + q.ancho)
        .reduce((m, q) => Math.min(m, q.fila), borde);
      altos.set(o.i, Math.max(p.alto, debajo - p.fila));
    }
  }
  return bloques.map((b, i) => {
    const alto = altos.get(i) ?? b.posicion.alto;
    return alto === b.posicion.alto ? b : conPosicion(b, { ...b.posicion, alto });
  });
}

/**
 * Sin columnas vacías al lado de un bloque: cada bloque se ensancha, primero a la derecha y después a la izquierda,
 * sobre las columnas que nadie ocupa en ninguna de sus filas. Un bloque de cuatro columnas con dos libres a su lado
 * pasa a seis; uno de media fila que quedó solo pasa al ancho entero. Solo crece y no se solapa con nadie; recorre en
 * orden de lectura, así que el primero gana el hueco que comparten dos.
 */
export function cerrarHuecos<T extends ConPosicion>(bloques: readonly T[], cols: number = 12): T[] {
  const puestos = bloques.map((b) => ({ ...b.posicion }));
  const libre = (yo: number, col: number) => {
    const p = puestos[yo];
    const franja = { col, fila: p.fila, ancho: 1, alto: p.alto };
    return col >= 0 && col < cols && puestos.every((q, i) => i === yo || !choca(franja, q));
  };
  const orden = puestos.map((p, i) => ({ p, i })).sort((x, y) => x.p.fila - y.p.fila || x.p.col - y.p.col || x.i - y.i);
  for (const { p, i } of orden) {
    while (libre(i, p.col + p.ancho)) p.ancho += 1;
    while (libre(i, p.col - 1)) {
      p.col -= 1;
      p.ancho += 1;
    }
  }
  return bloques.map((b, i) => {
    const p = puestos[i];
    return p.col === b.posicion.col && p.ancho === b.posicion.ancho ? b : conPosicion(b, p);
  });
}

/**
 * Acomodar (prototipo, `empacar`; auditoría del editor, E3): la única compactación del editor. La página sin huecos y en su mismo orden de lectura.
 * Los bloques, en orden de lectura, llenan filas de 12 columnas: cada uno entra en la fila en curso si cabe y, si no,
 * abre la siguiente. El ancho que sobra en una fila se reparte entre sus bloques, de izquierda a derecha, y todos los
 * de una fila toman el alto del más alto. Solo crece: ningún bloque queda más chico de lo que era ni por debajo de
 * `minAncho` (el mínimo de su tipo, que pasa quien llama).
 */
export function empacar<T extends ConPosicion>(bloques: readonly T[], minAncho: (b: T) => number = () => 1, cols: number = 12): T[] {
  const orden = ordenDeLectura(bloques);
  const filas: { b: T; ancho: number }[][] = [];
  let fila: { b: T; ancho: number }[] = [];
  const usado = (f: readonly { ancho: number }[]) => f.reduce((s, x) => s + x.ancho, 0);
  for (const b of orden) {
    const ancho = Math.max(1, Math.min(cols, Math.max(minAncho(b), Math.round(b.posicion.ancho))));
    if (fila.length && usado(fila) + ancho > cols) {
      filas.push(fila);
      fila = [];
    }
    fila.push({ b, ancho });
  }
  if (fila.length) filas.push(fila);
  const porId = new Map<string, Posicion>();
  let piso = 0;
  for (const f of filas) {
    let resto = cols - usado(f);
    for (let i = 0; resto > 0; i += 1, resto -= 1) f[i % f.length].ancho += 1;
    const alto = Math.max(...f.map((x) => Math.max(1, Math.round(x.b.posicion.alto))));
    let col = 0;
    for (const x of f) {
      porId.set(x.b.id, { col, fila: piso, ancho: x.ancho, alto });
      col += x.ancho;
    }
    piso += alto;
  }
  return bloques.map((b) => {
    const p = porId.get(b.id);
    return p ? conPosicion(b, p) : b;
  });
}

/**
 * Cada bloque sube, en orden de lectura, hasta la primera fila en que no choca con los ya puestos, sin cambiar de columna
 * ni de tamaño. Conserva lo apilado al lado de un bloque alto (una dona y unas barras junto a un mapa), que `empacar`
 * parte en filas; por eso nunca alarga la página.
 */
export function subir<T extends ConPosicion>(bloques: readonly T[]): T[] {
  const puestos: Posicion[] = [];
  const porId = new Map<string, Posicion>();
  for (const b of ordenDeLectura(bloques)) {
    let fila = 0;
    while (puestos.some((q) => choca({ ...b.posicion, fila }, q))) fila += 1;
    const p = { ...b.posicion, fila };
    puestos.push(p);
    porId.set(b.id, p);
  }
  return bloques.map((b) => {
    const p = porId.get(b.id);
    return p && p.fila !== b.posicion.fila ? conPosicion(b, p) : b;
  });
}

/** Bloques en orden de lectura: fila y después columna. Es el orden del foco por teclado. */
export function ordenDeLectura<T extends ConPosicion>(bloques: readonly T[]): T[] {
  return bloques
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.posicion.fila - y.b.posicion.fila || x.b.posicion.col - y.b.posicion.col || x.i - y.i)
    .map(({ b }) => b);
}
