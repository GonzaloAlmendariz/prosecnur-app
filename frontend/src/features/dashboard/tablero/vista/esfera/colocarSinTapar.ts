/**
 * La esfera de la app no tapa el gráfico si hay cómo evitarlo: ni un mando, ni un texto, ni una marca de dato (una barra, el
 * anillo de una dona). La colocación del prototipo (`posicionDeLaEsfera.ts`, `colocarOAgrupar`) solo evita los mandos y
 * pasa por encima de los datos con una penalización mínima: en "Traer un gráfico" y en "Comparar" sus herramientas caían
 * sobre el anillo de la dona (QA de la sala del 2026-11-25). Aquí, en este orden:
 *
 * 1. Todas alrededor de la esfera, en arco o en anillos, sin tocar nada (las marcas cuentan como mandos).
 * 2. Si no, en una lista: un panel opaco pegado a la esfera, como un menú contextual, del lado que menos tapa
 *    (`colocarEnLista.ts`). Mientras está abierto tapa lo que tiene debajo, pero ningún nombre se lee encima de un texto
 *    ni de una marca: es lo que pedía la indicación del dueño del 2026-11-25 (nada sobre los rótulos de las filas), con
 *    todas las herramientas a la vista en lugar de pocas y "Más".
 * 3. Si el panel no cabe en la sala, pocas alrededor (cuatro, tres o dos, más "Más") en un arco limpio.
 * 4. Si nada entra limpio, la del prototipo con las marcas como datos y, si tapa un mando, la que menos tapa.
 *
 * El nombre de cada herramienta va en una línea: más largo que `TOPE_DEL_NOMBRE`, se corta con puntos al final y su nombre
 * entero queda en el del botón (`aria-label`). No cambia la colocación del prototipo: la llama.
 *
 * Archivo puro: lo prueba `colocarSinTapar.test.ts`.
 */

import { colocarEnLista, type ColocacionEnLista } from "./colocarEnLista";
import { colocar, colocarOAgrupar, ROTULO_MAS, type Colocacion, type EntradaDeLaEsfera, type Obstaculo } from "./posicionDeLaEsfera";

/** Cuántas herramientas quedan a la vista, de más a menos, cuando no entran todas limpias. */
export const A_LA_VISTA_SIN_TAPAR = [4, 3, 2] as const;

/** Lo más que mide el nombre de una herramienta alrededor de la esfera, en una línea. */
export const TOPE_DEL_NOMBRE = 150;

export type ColocacionDeLaEsfera = Colocacion | ColocacionEnLista;

/** ¿La colocación no se sale de su caja ni tapa un mando o un texto? */
export const limpia = (c: Pick<Colocacion, "puntaje">): boolean => c.puntaje.fuera < 1 && c.puntaje.control < 1;

/** Los nombres en una línea: su ancho, con tope. */
export function enUnaLinea(entrada: EntradaDeLaEsfera): EntradaDeLaEsfera {
  return { ...entrada, maxNombre: TOPE_DEL_NOMBRE, ancho: (s, t) => Math.min(entrada.ancho(s, t), TOPE_DEL_NOMBRE) };
}

/**
 * Lo que la caja de una marca no cubre de su trazo: el anillo de una dona se mide por su línea central y su grosor sale a
 * cada lado.
 */
export const TRAZO_DE_LA_MARCA = 8;

/** Las marcas de dato cuentan como mandos, con su trazo: la colocación las evita como evita un rótulo. */
export const conLasMarcas = (obstaculos: readonly Obstaculo[] | undefined): Obstaculo[] =>
  (obstaculos ?? []).map((o) => (o.tipo === "control" ? o : o.tipo === "dato" ? { x: o.x - TRAZO_DE_LA_MARCA, y: o.y - TRAZO_DE_LA_MARCA, w: o.w + 2 * TRAZO_DE_LA_MARCA, h: o.h + 2 * TRAZO_DE_LA_MARCA, tipo: "control" as const } : { ...o, tipo: "control" as const }));

/** Pocas a la vista y "Más", en un solo arco limpio; si ninguna lo está, la que menos tapa (o `null`). */
function pocasConMas(e: EntradaDeLaEsfera, desde: number): { limpia: Colocacion | null; menos: Colocacion | null } {
  const n = e.items.length;
  let menos: Colocacion | null = null;
  for (const v of A_LA_VISTA_SIN_TAPAR) {
    if (v >= Math.min(n - 1, desde)) continue;
    const c = colocar({ ...e, maxAnillos: 1, items: e.items.slice(0, v).concat([{ rotulo: ROTULO_MAS }]) });
    if (!c) continue;
    const con = { ...c, visibles: v };
    if (limpia(con)) return { limpia: con, menos };
    const peor = (x: Colocacion) => x.puntaje.fuera * 1000 + x.puntaje.control;
    if (!menos || peor(con) < peor(menos)) menos = con;
  }
  return { limpia: null, menos };
}

export function colocarSinTapar(entrada: EntradaDeLaEsfera): ColocacionDeLaEsfera | null {
  // La esfera de esquina abre los controles de la presentación sobre un velo: no esquiva el gráfico.
  if (entrada.esquina) return colocarOAgrupar(entrada);
  const e = enUnaLinea(entrada);
  const n = e.items.length;
  const estricta = { ...e, obstaculos: conLasMarcas(e.obstaculos) };
  // 1. Todas alrededor de la esfera, sin tocar nada.
  const todas = colocarOAgrupar(estricta);
  if (todas && limpia(todas) && todas.visibles >= n) return todas;
  // 2. En una lista: un panel opaco pegado a la esfera, del lado que menos tapa.
  const lista = colocarEnLista({ ...e, ancho: entrada.ancho });
  if (lista) return lista;
  // 3. Sin sitio para el panel: las que entran limpias con "Más".
  if (todas && limpia(todas)) return todas;
  const pocas = pocasConMas(estricta, todas?.visibles ?? n);
  if (pocas.limpia) return pocas.limpia;
  // 4. Como el prototipo: las marcas son datos (se pueden tapar); si tapa un mando, la que menos.
  const q = colocarOAgrupar(e);
  if (!q || limpia(q)) return q;
  const sobreDatos = pocasConMas(e, q.visibles);
  if (sobreDatos.limpia) return sobreDatos.limpia;
  const peor = (x: Colocacion) => x.puntaje.fuera * 1000 + x.puntaje.control;
  return sobreDatos.menos && peor(sobreDatos.menos) < peor(q) ? sobreDatos.menos : q;
}

/** ¿La colocación es una lista (el nombre a la derecha, sin arco)? */
export const esLista = (c: ColocacionDeLaEsfera | null): c is ColocacionEnLista => !!c && "lista" in c && c.lista === true;
