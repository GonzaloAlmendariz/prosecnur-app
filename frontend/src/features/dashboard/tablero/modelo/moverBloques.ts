/**
 * Copiar y mover bloques a otra página del tablero.
 *
 * - Un bloque conserva su tipo, consulta, formato e interacción, y la base con que se calcula: si su página y la de
 *   destino son de bases distintas, la base queda escrita en el bloque.
 * - En la página de destino entra sin mover lo que ya hay: un bloque, en el primer hueco de la última fila
 *   (`lugarLibre`); varios, debajo de todo, con la disposición que tenían entre ellos y la compactación del lienzo.
 * - Las reglas de clic por bloque (`interaccion.destinos`) solo valen dentro de una página: se conservan las que
 *   apuntan a un bloque que va en el mismo grupo y se quitan las demás, también en la página de origen al mover.
 * - Un bloque que muestra una escena de un recorrido no se mueve: el encuadre de la escena es de una página. Se copia.
 * - Los gráficos propios de los recorridos no se tocan y ningún id nuevo repite el suyo.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import { baseDeBloque, baseDePagina } from "./bases";
import { tamanoPermitido } from "./catalogo";
import { efectoDeBorrarBloques } from "./escenasSinBloques";
import { lugarLibre } from "./lugarDeBloque";
import { agregarBloque, borrarBloques, idNuevo, idsDelTablero, paginaPorId, type Azar } from "./operaciones";
import { idsDeBloques } from "./operacionesDeEscenas";
import { filasOcupadas, ordenDeLectura } from "./rejilla";
import type { Bloque, Filtro, ObjetoLibre, Pagina, Tablero } from "./tipos";

/** Cuántas escenas de los recorridos muestran alguno de los bloques: con una o más, no se mueven. */
export function escenasQueLosUsan(t: Tablero, ids: readonly string[]): number {
  return efectoDeBorrarBloques(t, ids).mostradas;
}

// --- Avisos antes de terminar -------------------------------------------------------------

export type CambiosEnElDestino = {
  /** El filtro fijo con que se calcularían en la página de destino, si no es el que tienen ahora. */
  filtro: { antes: Filtro | null; despues: Filtro | null } | null;
  /** Base con que siguen calculándose los bloques que no son de la base de la página de destino. */
  bases: string[];
};

const mismoFiltro = (a: Filtro | null, b: Filtro | null) => a?.variable === b?.variable && a?.codigo === b?.codigo;

/** El filtro fijo de la página que vale para el bloque: el de su misma base y, si el bloque tiene uno de esa pregunta, ninguno. */
function filtroDePagina(b: Bloque, base: string | null, filtro: Filtro | null, baseDeLaPagina: string): Filtro | null {
  if (!filtro || (base !== null && base !== baseDeLaPagina)) return null;
  return b.consulta?.filtro?.variable === filtro.variable ? null : filtro;
}

/** Lo que cambia para los bloques en la página de destino: su filtro fijo y su base. */
export function cambiosEnElDestino(t: Tablero, origenId: string, destinoId: string, ids: readonly string[], activa: string | null = null): CambiosEnElDestino {
  const origen = paginaPorId(t, origenId);
  const destino = paginaPorId(t, destinoId);
  const baseOrigen = baseDePagina(t, origen, activa);
  const baseDestino = baseDePagina(t, destino, activa);
  let filtro: CambiosEnElDestino["filtro"] = null;
  const bases = new Set<string>();
  for (const b of origen.bloques) {
    if (!ids.includes(b.id) || !b.consulta) continue;
    const base = baseDeBloque(t, origen, b, activa);
    const antes = filtroDePagina(b, base, origen.filtro, baseOrigen);
    const despues = filtroDePagina(b, base, destino.filtro, baseDestino);
    if (!filtro && !mismoFiltro(antes, despues)) filtro = { antes, despues };
    if (base !== null && base !== baseDestino) bases.add(base);
  }
  return { filtro, bases: [...bases] };
}

// --- Operaciones --------------------------------------------------------------------------

/** Reglas de clic de `interaccion.destinos` con cada id cambiado por `ids`; las que no están en el mapa se quitan. */
function conDestinos(interaccion: ObjetoLibre, ids: ReadonlyMap<string, string>): ObjetoLibre {
  const previos = interaccion.destinos;
  if (!previos || typeof previos !== "object" || Array.isArray(previos)) return interaccion;
  const vigentes = Object.fromEntries(Object.entries(previos).flatMap(([id, modo]) => (ids.has(id) ? [[ids.get(id) as string, modo]] : [])));
  const { destinos: _previos, ...resto } = interaccion;
  return Object.keys(vigentes).length ? { ...resto, destinos: vigentes } : resto;
}

/** El bloque listo para la otra página: con su id, sus reglas de clic y la base con que se calculaba. */
function paraElDestino(t: Tablero, origen: Pagina, destino: Pagina, b: Bloque, ids: ReadonlyMap<string, string>, activa: string | null): Bloque {
  const copia = JSON.parse(JSON.stringify(b)) as Bloque;
  const base = b.consulta ? baseDeBloque(t, origen, b, activa) : null;
  const fijar = copia.consulta !== null && copia.consulta.base_datos === null && base !== null && base !== baseDePagina(t, destino, activa);
  return {
    ...copia,
    id: ids.get(b.id) ?? b.id,
    consulta: fijar && copia.consulta ? { ...copia.consulta, base_datos: base } : copia.consulta,
    interaccion: conDestinos(copia.interaccion, ids),
  };
}

/** Agrega los bloques a la página sin mover los que ya tiene. */
function colocar(t: Tablero, destinoId: string, bloques: readonly Bloque[]): Tablero {
  if (bloques.length === 1) {
    const [b] = bloques;
    const tamano = tamanoPermitido(b.tipo, b.posicion.ancho, b.posicion.alto);
    return agregarBloque(t, destinoId, b, { ...lugarLibre(paginaPorId(t, destinoId).bloques, tamano), ...tamano });
  }
  // Varios bloques bajan juntos: la disposición del grupo empieza en la fila siguiente a la última de la página.
  const desde = filasOcupadas(paginaPorId(t, destinoId).bloques);
  const primera = Math.min(...bloques.map((b) => b.posicion.fila));
  return bloques.reduce((doc, b) => agregarBloque(doc, destinoId, b, { ...b.posicion, fila: desde + b.posicion.fila - primera }), t);
}

function elegidos(t: Tablero, origenId: string, destinoId: string, ids: readonly string[]): Bloque[] {
  paginaPorId(t, destinoId);
  if (origenId === destinoId) return [];
  return ordenDeLectura(paginaPorId(t, origenId).bloques.filter((b) => ids.includes(b.id)));
}

/** Copia los bloques a otra página, con ids nuevos. Devuelve los ids en orden de lectura. */
export function copiarBloquesAPagina(
  t: Tablero,
  origenId: string,
  destinoId: string,
  ids: readonly string[],
  activa: string | null = null,
  azar: Azar = Math.random,
): { documento: Tablero; ids: string[] } {
  const sel = elegidos(t, origenId, destinoId, ids);
  if (!sel.length) return { documento: t, ids: [] };
  const usados = new Set([...idsDelTablero(t), ...idsDeBloques(t)]);
  const nuevos = new Map<string, string>();
  for (const b of sel) {
    const id = idNuevo("b", usados, azar);
    usados.add(id);
    nuevos.set(b.id, id);
  }
  const origen = paginaPorId(t, origenId);
  const destino = paginaPorId(t, destinoId);
  const copias = sel.map((b) => paraElDestino(t, origen, destino, b, nuevos, activa));
  return { documento: colocar(t, destinoId, copias), ids: copias.map((c) => c.id) };
}

/**
 * Mueve los bloques a otra página, con sus mismos ids. Si una escena de un recorrido los muestra no cambia nada y
 * `escenas` dice cuántas son.
 */
export function moverBloquesAPagina(
  t: Tablero,
  origenId: string,
  destinoId: string,
  ids: readonly string[],
  activa: string | null = null,
): { documento: Tablero; ids: string[]; escenas: number } {
  const sel = elegidos(t, origenId, destinoId, ids);
  if (!sel.length) return { documento: t, ids: [], escenas: 0 };
  const movidos = sel.map((b) => b.id);
  const escenas = escenasQueLosUsan(t, movidos);
  if (escenas) return { documento: t, ids: [], escenas };
  const origen = paginaPorId(t, origenId);
  const destino = paginaPorId(t, destinoId);
  const mismos = new Map(movidos.map((id) => [id, id]));
  const bloques = sel.map((b) => paraElDestino(t, origen, destino, b, mismos, activa));
  const sinEllos = borrarBloques(t, origenId, movidos);
  // Los que se quedan sueltan las reglas de clic hacia los que se van.
  const quedan = new Map(paginaPorId(sinEllos, origenId).bloques.map((b) => [b.id, b.id]));
  const limpio: Tablero = {
    ...sinEllos,
    recorridos: t.recorridos,
    paginas: sinEllos.paginas.map((p) => (p.id === origenId ? { ...p, bloques: p.bloques.map((b) => ({ ...b, interaccion: conDestinos(b.interaccion, quedan) })) } : p)),
  };
  return { documento: colocar(limpio, destinoId, bloques), ids: movidos, escenas: 0 };
}
