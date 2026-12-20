/**
 * Operaciones del documento en el editor (plan de construcción, sección 3.1; etapa E2).
 *
 * Cada función recibe el tablero y devuelve uno nuevo: no muta lo que recibe y no
 * toca la revisión (la pone el guardado). Después de mover, redimensionar, agregar o
 * cambiar de tipo, la página queda sin solapes (`rejilla.apartar`), porque R rechaza
 * dos bloques en la misma celda (`E_TABLERO_SOLAPE`). El bloque queda donde se puso y
 * solo baja el vecino que comparte celdas con él: nadie sube a un hueco, y la página se
 * compacta solo con "Acomodar" (`rejilla.empacar`).
 *
 * Las previas (`previaDeMovimiento`, `previaDeTamano`) son lo mismo sin el documento:
 * el lienzo las usa en cada cuadro de un arrastre y escribe el resultado solo al soltar.
 *
 * API para la biblioteca y el inspector (carril B): `bloqueNuevo`, `agregarBloque`,
 * `actualizarBloque` y `cambiarTipo`.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import { conCompararDePartida } from "./compararDePartida";
import { capasDe, conCapa } from "./bases";
import { filtrosParaComparar } from "./filtrosParaComparar";
import { altoMinimoDeForma, tamanoMinimo, tamanoMinimoDelBloque } from "./capacidadDeTipos";
import { CATALOGO, tamanoPermitido } from "./catalogo";
import { aspectoDePartida } from "./estiloDeBloque";
import { apartar, filasOcupadas, ordenDeLectura } from "./rejilla";
import { recorridosSinBloques } from "./escenasSinBloques";
import {
  TABLERO_COLUMNAS,
  type Agrupacion,
  type Bloque,
  type Consulta,
  type Escalas,
  type Filtro,
  type FormaDeCorte,
  type FuenteDelTablero,
  type NivelTerritorio,
  type OpcionDeVariable,
  type Pagina,
  type Posicion,
  type Tablero,
  type TipoBloque,
} from "./tipos";

const COLS = TABLERO_COLUMNAS;
/** Largo máximo de los textos que R guarda (`.tablero_texto`). */
export const LARGO_NOMBRE_PAGINA = 120;
export const LARGO_TITULO_TABLERO = 200;

/** Una operación pedida sobre algo que no existe: es un error de quien llama, no del analista. */
export class ErrorDeOperacion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeOperacion";
  }
}

/** Fuente de azar para los ids nuevos; los tests pasan una fija. */
export type Azar = () => number;

// --- Ids --------------------------------------------------------------------------

/** Ids de páginas y bloques del tablero. Un id nuevo no repite ninguno. */
export function idsDelTablero(t: Pick<Tablero, "paginas">): Set<string> {
  const ids = new Set<string>();
  for (const p of t.paginas) {
    ids.add(p.id);
    for (const b of p.bloques) ids.add(b.id);
  }
  return ids;
}

/**
 * Id con el patrón que R acepta (`^[A-Za-z0-9_-]{1,64}$`) y que no está en `usados`.
 * Sin guion bajo ni mayúsculas: el id de una página viaja en `pestana` y la dirección
 * los normaliza (`p_x` vuelve como `p-x`); así llega igual que se escribió.
 */
export function idNuevo(prefijo: "b" | "p", usados: ReadonlySet<string>, azar: Azar = Math.random): string {
  for (let intento = 0; intento < 20; intento += 1) {
    const id = `${prefijo}-${Math.floor(azar() * 36 ** 6).toString(36).padStart(6, "0")}`;
    if (!usados.has(id)) return id;
  }
  // Un azar que se repite (en tests, por ejemplo) no deja la operación sin id.
  let n = usados.size + 1;
  while (usados.has(`${prefijo}-${n}`)) n += 1;
  return `${prefijo}-${n}`;
}

// --- Lecturas ---------------------------------------------------------------------

export function paginaPorId(t: Pick<Tablero, "paginas">, paginaId: string): Pagina {
  const p = t.paginas.find((x) => x.id === paginaId);
  if (!p) throw new ErrorDeOperacion(`La página '${paginaId}' no está en el tablero.`);
  return p;
}

/** La página de un bloque, buscada en todo el tablero. */
export function paginaDelBloque(t: Pick<Tablero, "paginas">, bloqueId: string): Pagina {
  const p = t.paginas.find((x) => x.bloques.some((b) => b.id === bloqueId));
  if (!p) throw new ErrorDeOperacion(`El bloque '${bloqueId}' no está en el tablero.`);
  return p;
}

function conPagina(t: Tablero, paginaId: string, cambiar: (p: Pagina) => Pagina): Tablero {
  paginaPorId(t, paginaId);
  return { ...t, paginas: t.paginas.map((p) => (p.id === paginaId ? cambiar(p) : p)) };
}

function conBloques(t: Tablero, paginaId: string, cambiar: (bloques: Bloque[]) => Bloque[]): Tablero {
  return conPagina(t, paginaId, (p) => ({ ...p, bloques: cambiar(p.bloques) }));
}

/**
 * Como `conBloques`, pero si ninguna posición cambió devuelve el mismo tablero: un
 * movimiento que no llega a mover nada (el borde de la página lo detiene) no ocupa un
 * paso de deshacer ni una escritura.
 */
function conPosicionesDe(t: Tablero, paginaId: string, cambiar: (bloques: Bloque[]) => Bloque[]): Tablero {
  const antes = paginaPorId(t, paginaId).bloques;
  const despues = cambiar(antes);
  return posicionesIguales(antes, despues) ? t : conPagina(t, paginaId, (p) => ({ ...p, bloques: despues }));
}

const conPosicion = (b: Bloque, posicion: Posicion): Bloque => ({ ...b, posicion });

const mismaPosicion = (a: Posicion, b: Posicion) => a.col === b.col && a.fila === b.fila && a.ancho === b.ancho && a.alto === b.alto;

/** ¿Cambió alguna posición? Un arrastre que vuelve a su sitio no ocupa un paso de deshacer. */
export function posicionesIguales(a: readonly Bloque[], b: readonly Bloque[]): boolean {
  if (a.length !== b.length) return false;
  const porId = new Map(b.map((x) => [x.id, x.posicion]));
  return a.every((x) => {
    const otra = porId.get(x.id);
    return otra !== undefined && mismaPosicion(x.posicion, otra);
  });
}

// --- Mover ------------------------------------------------------------------------

/**
 * Desplazamiento que el grupo admite sin salirse de las 12 columnas ni subir de la
 * fila 0: todos los seleccionados se mueven lo mismo.
 */
function deltaDelGrupo(grupo: readonly Bloque[], dc: number, df: number): { dc: number; df: number } {
  if (!grupo.length) return { dc: 0, df: 0 };
  const minCol = Math.min(...grupo.map((b) => b.posicion.col));
  const maxFin = Math.max(...grupo.map((b) => b.posicion.col + b.posicion.ancho));
  const minFila = Math.min(...grupo.map((b) => b.posicion.fila));
  return {
    dc: Math.max(-minCol, Math.min(COLS - maxFin, Math.round(dc))),
    df: Math.max(-minFila, Math.round(df)),
  };
}

/**
 * Cómo queda la página si el bloque `principal` (y con él el resto de `ids`) se lleva
 * a `destino`. Los que se mueven quedan ahí, también con un hueco encima. El vecino
 * sobre el que cae un bloque solo toma el lugar que ese bloque dejó, si cabe; si no,
 * baja lo justo. Los demás no se mueven.
 */
export function previaDeMovimiento(
  bloques: readonly Bloque[],
  ids: readonly string[],
  principal: string,
  destino: { col: number; fila: number },
): Bloque[] {
  const p = bloques.find((b) => b.id === principal);
  if (!p) return bloques.slice();
  const seleccion = new Set([...ids, principal]);
  const grupo = bloques.filter((b) => seleccion.has(b.id));
  const { dc, df } = deltaDelGrupo(grupo, destino.col - p.posicion.col, destino.fila - p.posicion.fila);
  const lista = bloques.map((b) =>
    seleccion.has(b.id) ? conPosicion(b, { ...b.posicion, col: b.posicion.col + dc, fila: b.posicion.fila + df }) : b,
  );
  const fijos = [principal, ...ordenDeLectura(lista.filter((b) => seleccion.has(b.id) && b.id !== principal)).map((b) => b.id)];
  return apartar(lista, fijos, COLS, grupo.length === 1 && (dc !== 0 || df !== 0) ? p.posicion : null);
}

export function moverBloques(
  t: Tablero,
  paginaId: string,
  ids: readonly string[],
  principal: string,
  destino: { col: number; fila: number },
): Tablero {
  return conPosicionesDe(t, paginaId, (bloques) => previaDeMovimiento(bloques, ids, principal, destino));
}

/**
 * Flechas del teclado. En horizontal, una columna. En vertical, una fila; un bloque solo que tiene un vecino pegado
 * en esa dirección (comparte columnas con él) salta al otro lado, y el vecino toma su lugar. Sin vecino pegado, el
 * bloque se separa una fila y deja el hueco: es lo mismo que soltarlo ahí con el puntero.
 */
export function moverConTeclado(t: Tablero, paginaId: string, ids: readonly string[], dx: number, dy: number): Tablero {
  const pagina = paginaPorId(t, paginaId);
  const sel = pagina.bloques.filter((b) => ids.includes(b.id));
  if (!sel.length || (!dx && !dy)) return t;
  const primero = ordenDeLectura(sel)[0];
  if (dx) {
    const { dc } = deltaDelGrupo(sel, dx, 0);
    if (!dc) return t;
    return moverBloques(t, paginaId, ids, primero.id, { col: primero.posicion.col + dc, fila: primero.posicion.fila });
  }
  const b = primero.posicion;
  let paso = dy > 0 ? 1 : -1;
  if (sel.length === 1) {
    const pegado = pagina.bloques.find(
      (o) =>
        o.id !== primero.id &&
        o.posicion.col < b.col + b.ancho &&
        b.col < o.posicion.col + o.posicion.ancho &&
        (dy > 0 ? o.posicion.fila === b.fila + b.alto : o.posicion.fila + o.posicion.alto === b.fila),
    );
    if (pegado) paso = dy > 0 ? pegado.posicion.alto : -pegado.posicion.alto;
  }
  const { df } = deltaDelGrupo(sel, 0, paso);
  if (!df) return t;
  return moverBloques(t, paginaId, ids, primero.id, { col: b.col, fila: b.fila + df });
}

// --- Redimensionar ------------------------------------------------------------------

/** Asa del bloque: lados (n, s, e, w) y esquinas. */
export const ASAS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
export type Asa = (typeof ASAS)[number];

/**
 * Posición del bloque tras tirar del asa `dc` columnas y `df` filas, dentro de los
 * mínimos de su tipo y de las 12 columnas (prototipo, `moverAsa`).
 */
export function tamanoConAsa(bloque: Bloque, asa: Asa, dc: number, df: number): Posicion {
  const s = bloque.posicion;
  const c = { minAncho: CATALOGO[bloque.tipo].minAncho, minAlto: Math.min(CATALOGO[bloque.tipo].minAlto, tamanoMinimoDelBloque(bloque).alto) };
  let { col, fila, ancho, alto } = s;
  const dcol = Math.round(dc);
  const dfil = Math.round(df);
  if (asa.includes("e")) ancho = Math.max(c.minAncho, Math.min(COLS - col, s.ancho + dcol));
  if (asa.includes("w")) {
    const nc = Math.max(0, Math.min(s.col + s.ancho - c.minAncho, s.col + dcol));
    ancho = s.ancho + (s.col - nc);
    col = nc;
  }
  if (asa.includes("s")) alto = Math.max(c.minAlto, s.alto + dfil);
  if (asa.includes("n")) {
    const nf = Math.max(0, Math.min(s.fila + s.alto - c.minAlto, s.fila + dfil));
    alto = s.alto + (s.fila - nf);
    fila = nf;
  }
  return { col, fila, ancho, alto };
}

export function previaDeTamano(bloques: readonly Bloque[], id: string, asa: Asa, dc: number, df: number): Bloque[] {
  const b = bloques.find((x) => x.id === id);
  if (!b) return bloques.slice();
  const posicion = tamanoConAsa(b, asa, dc, df);
  return apartar(bloques.map((x) => (x.id === id ? conPosicion(x, posicion) : x)), [id], COLS);
}

export function redimensionarBloque(t: Tablero, paginaId: string, id: string, asa: Asa, dc: number, df: number): Tablero {
  return conPosicionesDe(t, paginaId, (bloques) => previaDeTamano(bloques, id, asa, dc, df));
}

/** Mayús y flechas: una columna o una fila más o menos, desde el borde derecho o el inferior. */
export function redimensionarConTeclado(t: Tablero, paginaId: string, id: string, dw: number, dh: number): Tablero {
  const pagina = paginaPorId(t, paginaId);
  const b = pagina.bloques.find((x) => x.id === id);
  if (!b) return t;
  const antes = b.posicion;
  const siguiente = tamanoConAsa(b, dw ? "e" : "s", dw, dh);
  if (mismaPosicion(antes, siguiente)) return t;
  return conPosicionesDe(t, paginaId, (bloques) => apartar(bloques.map((x) => (x.id === id ? conPosicion(x, siguiente) : x)), [id], COLS));
}

/** Las posiciones que dejó un arrastre, tal cual (ya vienen sin solapes; si no, cede el vecino de `movido`). */
export function fijarPosiciones(t: Tablero, paginaId: string, bloques: readonly Bloque[], movido: string | null = null): Tablero {
  const porId = new Map(bloques.map((b) => [b.id, b.posicion]));
  return conPosicionesDe(t, paginaId, (actuales) =>
    apartar(actuales.map((b) => { const p = porId.get(b.id); return p ? conPosicion(b, p) : b; }), movido ? [movido] : [], COLS),
  );
}

// --- Alinear (selección múltiple) ----------------------------------------------------

export const ALINEACIONES = ["izquierda", "arriba", "ancho", "alto", "repartir"] as const;
export type Alineacion = (typeof ALINEACIONES)[number];

/**
 * Orden y alineación de la selección (prototipo, `alineacion.js`). Los elegidos
 * quedan donde se pidió; los demás bajan lo justo para no solaparse.
 */
export function alinearBloques(t: Tablero, paginaId: string, ids: readonly string[], accion: Alineacion): Tablero {
  const pagina = paginaPorId(t, paginaId);
  const sel = ordenDeLectura(pagina.bloques.filter((b) => ids.includes(b.id)));
  if (sel.length < 2) return t;
  const minCol = Math.min(...sel.map((b) => b.posicion.col));
  const minFila = Math.min(...sel.map((b) => b.posicion.fila));
  const maxAncho = Math.max(...sel.map((b) => b.posicion.ancho));
  const maxAlto = Math.max(...sel.map((b) => b.posicion.alto));
  const nuevas = new Map<string, Posicion>();
  if (accion === "repartir") {
    const base = Math.floor(COLS / sel.length);
    let resto = COLS - base * sel.length;
    let col = 0;
    for (const b of sel) {
      const ancho = Math.max(CATALOGO[b.tipo].minAncho, base + (resto > 0 ? 1 : 0));
      resto -= 1;
      nuevas.set(b.id, { col: Math.min(col, COLS - ancho), fila: minFila, ancho, alto: maxAlto });
      col += ancho;
    }
  } else {
    for (const b of sel) {
      const p = { ...b.posicion };
      if (accion === "izquierda") p.col = minCol;
      if (accion === "arriba") p.fila = minFila;
      if (accion === "ancho") p.ancho = Math.min(COLS - p.col, maxAncho);
      if (accion === "alto") p.alto = maxAlto;
      nuevas.set(b.id, p);
    }
  }
  const lista = pagina.bloques.map((b) => { const p = nuevas.get(b.id); return p ? conPosicion(b, p) : b; });
  const acomodados = apartar(lista, sel.map((b) => b.id), COLS);
  if (posicionesIguales(acomodados, pagina.bloques)) return t;
  return conBloques(t, paginaId, () => acomodados);
}

// --- Crear, duplicar, borrar ----------------------------------------------------------

/**
 * Un bloque nuevo del tipo, con el tamaño de partida del catálogo y un id que el
 * tablero no usa. Sin posición elegida: `agregarBloque` lo pone al final de la página.
 */
export function bloqueNuevo(t: Pick<Tablero, "paginas">, tipo: TipoBloque, consulta: Consulta | null = null, azar: Azar = Math.random): Bloque {
  const c = CATALOGO[tipo];
  // El ranking de una pregunta de ordenamiento lleva una barra de lugares por opción, con sus cifras chicas fuera:
  // nace más grande que el de frecuencias para que sus filas no se recorten.
  const orden = consulta?.medida === "orden";
  return {
    id: idNuevo("b", idsDelTablero(t), azar),
    tipo,
    posicion: { col: 0, fila: 0, ancho: orden ? Math.max(c.ancho, 8) : c.ancho, alto: orden ? Math.max(c.alto, 8) : c.alto },
    consulta: c.conConsulta ? conCompararDePartida(tipo, consulta) : null,
    aspecto: aspectoDePartida(tipo),
    interaccion: {},
    animacion: {},
  };
}

/**
 * Agrega un bloque a una página. Sin `posicion`, va al final, en la columna 0; con
 * ella, entra ahí y los vecinos ceden. El tamaño se ajusta a los mínimos del tipo.
 * El id del bloque no puede repetir otro del tablero (usa `bloqueNuevo`).
 */
export function agregarBloque(t: Tablero, paginaId: string, bloque: Bloque, posicion?: Partial<Posicion>): Tablero {
  if (idsDelTablero(t).has(bloque.id)) throw new ErrorDeOperacion(`El id '${bloque.id}' ya está en el tablero.`);
  const pagina = paginaPorId(t, paginaId);
  const tam = tamanoPermitido(bloque.tipo, posicion?.ancho ?? bloque.posicion.ancho, posicion?.alto ?? bloque.posicion.alto);
  const lugar: Posicion = {
    col: Math.max(0, Math.min(COLS - tam.ancho, Math.round(posicion?.col ?? 0))),
    fila: Math.max(0, Math.round(posicion?.fila ?? filasOcupadas(pagina.bloques))),
    ...tam,
  };
  return conBloques(t, paginaId, (bloques) => apartar([...bloques, conPosicion(bloque, lugar)], [bloque.id], COLS));
}

/** Copia de los bloques, debajo de cada original. Devuelve los ids nuevos en el mismo orden. */
export function duplicarBloques(
  t: Tablero,
  paginaId: string,
  ids: readonly string[],
  azar: Azar = Math.random,
): { documento: Tablero; ids: string[] } {
  const pagina = paginaPorId(t, paginaId);
  const sel = ordenDeLectura(pagina.bloques.filter((b) => ids.includes(b.id)));
  if (!sel.length) return { documento: t, ids: [] };
  const usados = idsDelTablero(t);
  const copias = sel.map((b) => {
    const id = idNuevo("b", usados, azar);
    usados.add(id);
    return { ...structuredCloneBloque(b), id, posicion: { ...b.posicion, fila: b.posicion.fila + b.posicion.alto } };
  });
  const documento = conBloques(t, paginaId, (bloques) => apartar([...bloques, ...copias], copias.map((c) => c.id), COLS));
  return { documento, ids: copias.map((c) => c.id) };
}

/** Copia profunda de un bloque: lo que cuelga de él (aspecto, consulta) no se comparte con el original. */
function structuredCloneBloque(b: Bloque): Bloque {
  return JSON.parse(JSON.stringify(b)) as Bloque;
}

/**
 * Quita bloques de una página; los demás quedan donde estaban. En los recorridos, cada escena que los mostraba los saca
 * de su encuadre y se recompone con los que le quedan; solo se borra la escena que queda
 * sin bloques (`escenasSinBloques.ts`, que también dice cuántas eran para el aviso).
 */
export function borrarBloques(t: Tablero, paginaId: string, ids: readonly string[]): Tablero {
  const quitar = new Set(ids);
  const pagina = paginaPorId(t, paginaId);
  if (!pagina.bloques.some((b) => quitar.has(b.id))) return t;
  const sinBloques = conBloques(t, paginaId, (bloques) => bloques.filter((b) => !quitar.has(b.id)));
  return { ...sinBloques, recorridos: recorridosSinBloques(t, sinBloques, ids) };
}

// --- Cambiar un bloque ----------------------------------------------------------------

export type ParcheDeBloque = Partial<Omit<Bloque, "id">>;

/**
 * Cambia campos de un bloque, donde esté. Si el parche trae posición o tipo, el
 * tamaño se ajusta a los mínimos del tipo y la página se acomoda.
 */
export function actualizarBloque(t: Tablero, bloqueId: string, parche: ParcheDeBloque): Tablero {
  const pagina = paginaDelBloque(t, bloqueId);
  const cambiaGeometria = parche.posicion !== undefined || parche.tipo !== undefined;
  return conBloques(t, pagina.id, (bloques) => {
    const lista = bloques.map((b) => {
      if (b.id !== bloqueId) return b;
      const siguiente: Bloque = { ...b, ...parche, id: b.id };
      if (!cambiaGeometria) return siguiente;
      const tam = tamanoPermitido(siguiente.tipo, siguiente.posicion.ancho, siguiente.posicion.alto);
      return conPosicion(siguiente, {
        col: Math.max(0, Math.min(COLS - tam.ancho, Math.round(siguiente.posicion.col))),
        fila: Math.max(0, Math.round(siguiente.posicion.fila)),
        ...tam,
      });
    });
    return cambiaGeometria ? apartar(lista, [bloqueId], COLS) : lista;
  });
}

/**
 * El tamaño de un bloque que pasa a ser `tipo` (auditoría del editor, E11). Si el que tiene llega al mínimo del tipo
 * nuevo (la tabla de capacidad, `tamanoMinimo`), se queda: quien arma ya lo eligió. Si no le alcanza, el bloque toma
 * el tamaño de partida del tipo nuevo (el del catálogo, con el que entra desde la biblioteca), sin achicar el lado que
 * ya era mayor.
 */
export function tamanoAlCambiarDeTipo(p: Posicion, tipo: TipoBloque): Posicion {
  const minimo = tamanoMinimo(tipo);
  if (p.ancho >= minimo.ancho && p.alto >= minimo.alto) return p;
  const c = CATALOGO[tipo];
  const ancho = Math.min(COLS, Math.max(p.ancho, c.ancho, minimo.ancho));
  return { ...p, col: Math.min(p.col, COLS - ancho), ancho, alto: Math.max(p.alto, c.alto, minimo.alto) };
}

/**
 * El bloque con el alto que pide su forma (`altoMinimoDeForma`: columnas, barras agrupadas, barras que comparan bases),
 * si el que tiene no le alcanza; los vecinos de abajo se apartan. Elegir la forma en el inspector no deja el bloque
 * por debajo de su mínimo (revisión de la guía, 2026-12-08).
 */
export function conAltoDeSuForma(t: Tablero, bloqueId: string): Tablero {
  const b = paginaDelBloque(t, bloqueId).bloques.find((x) => x.id === bloqueId);
  const alto = b ? altoMinimoDeForma(b) : null;
  if (!b || alto === null || b.posicion.alto >= alto) return t;
  return actualizarBloque(t, bloqueId, { posicion: { ...b.posicion, alto } });
}

/**
 * Cambia el tipo del bloque conservando su consulta (prototipo, `cambiarA`), con el
 * tamaño de `tamanoAlCambiarDeTipo`. Un tipo sin consulta (texto, imagen) la deja en
 * `null`. Qué cambios tienen sentido lo decide `modelo/compatibles.ts`; aquí no se valida.
 */
export function cambiarTipo(t: Tablero, bloqueId: string, tipo: TipoBloque): Tablero {
  const pagina = paginaDelBloque(t, bloqueId);
  const b = pagina.bloques.find((x) => x.id === bloqueId);
  if (!b || b.tipo === tipo) return t;
  const c = CATALOGO[tipo];
  return actualizarBloque(t, bloqueId, {
    tipo,
    consulta: c.conConsulta ? b.consulta : null,
    posicion: tamanoAlCambiarDeTipo(b.posicion, tipo),
  });
}

// --- Páginas ------------------------------------------------------------------------

function nombreLimpio(nombre: string): string {
  return nombre.replace(/\s+/g, " ").trim().slice(0, LARGO_NOMBRE_PAGINA);
}

/** Nombre de partida que no repite otro: "Página 2", "Página 3". */
export function nombreDePaginaNueva(t: Pick<Tablero, "paginas">): string {
  const usados = new Set(t.paginas.map((p) => p.nombre));
  let n = t.paginas.length + 1;
  while (usados.has(`Página ${n}`)) n += 1;
  return `Página ${n}`;
}

/** Página vacía al final del tablero. */
export function agregarPagina(t: Tablero, nombre?: string, azar: Azar = Math.random): { documento: Tablero; id: string } {
  const id = idNuevo("p", idsDelTablero(t), azar);
  const pagina: Pagina = { id, nombre: nombreLimpio(nombre ?? "") || nombreDePaginaNueva(t), icono: "", base_datos: null, filtro: null, bloques: [] };
  return { documento: { ...t, paginas: [...t.paginas, pagina] }, id };
}

/** Un nombre vacío no se guarda: la página conserva el que tenía. */
export function renombrarPagina(t: Tablero, paginaId: string, nombre: string): Tablero {
  const limpio = nombreLimpio(nombre);
  const p = paginaPorId(t, paginaId);
  if (!limpio || limpio === p.nombre) return t;
  return conPagina(t, paginaId, (x) => ({ ...x, nombre: limpio }));
}

/**
 * Copia de la página, justo después de ella, con bloques de ids nuevos. Con
 * `filtro`, la copia muestra solo esa categoría (filtro fijo de página, fila 6 del
 * plan); el nombre de partida lo dice.
 */
export function duplicarPagina(
  t: Tablero,
  paginaId: string,
  opciones: { nombre?: string; filtro?: Filtro | null } = {},
  azar: Azar = Math.random,
): { documento: Tablero; id: string } {
  const original = paginaPorId(t, paginaId);
  const usados = idsDelTablero(t);
  const id = idNuevo("p", usados, azar);
  usados.add(id);
  const bloques = original.bloques.map((b) => {
    const bid = idNuevo("b", usados, azar);
    usados.add(bid);
    return { ...structuredCloneBloque(b), id: bid };
  });
  const copia: Pagina = {
    ...original,
    id,
    nombre: nombreLimpio(opciones.nombre ?? `${original.nombre} (copia)`) || nombreDePaginaNueva(t),
    filtro: opciones.filtro !== undefined ? opciones.filtro : original.filtro,
    bloques,
  };
  const i = t.paginas.findIndex((p) => p.id === paginaId);
  const paginas = [...t.paginas.slice(0, i + 1), copia, ...t.paginas.slice(i + 1)];
  return { documento: { ...t, paginas }, id };
}

/**
 * Quita una página. La última no se borra (el tablero sin páginas vuelve a Empezar,
 * y eso es otra decisión). Las vistas guardadas y las láminas que la usaban se van
 * con ella. Devuelve la página que queda abierta: la anterior, o la siguiente si
 * era la primera.
 */
export function borrarPagina(t: Tablero, paginaId: string): { documento: Tablero; abierta: string } {
  const i = t.paginas.findIndex((p) => p.id === paginaId);
  if (i < 0) throw new ErrorDeOperacion(`La página '${paginaId}' no está en el tablero.`);
  if (t.paginas.length < 2) return { documento: t, abierta: paginaId };
  const paginas = t.paginas.filter((p) => p.id !== paginaId);
  const abierta = paginas[Math.max(0, i - 1)].id;
  return {
    documento: {
      ...t,
      paginas,
      vistas: t.vistas.filter((v) => v.pagina !== paginaId),
      recorridos: t.recorridos.map((r) => ({ ...r, pasos: r.pasos.filter((p) => p.pagina !== paginaId) })),
    },
    abierta,
  };
}

/** Título del tablero (`identidad.titulo`). Vacío vale: el tablero queda sin título. */
export function renombrarTablero(t: Tablero, titulo: string): Tablero {
  const limpio = titulo.replace(/\s+/g, " ").trim().slice(0, LARGO_TITULO_TABLERO);
  if (limpio === t.identidad.titulo) return t;
  return { ...t, identidad: { ...t.identidad, titulo: limpio } };
}

// --- Datos del tablero (sección Datos, etapa E3) ----------------------------------------

/** Largo máximo de un rótulo y de la etiqueta de una agrupación (`.tablero_texto_requerido`). */
export const LARGO_ROTULO = 200;
export const LARGO_ETIQUETA_GRUPO = 120;
/** Id reservado de la agrupación "Otros" (`TABLERO_AGRUPACION_OTROS` en R). */
export const ID_OTROS = "_otros";

const limpiar = (texto: string, largo: number) => texto.replace(/\s+/g, " ").trim().slice(0, largo);

/** Saca una pregunta del tablero (o la devuelve). Una pregunta excluida no se ofrece en la biblioteca. */
export function excluirPregunta(t: Tablero, base: string, variable: string, excluida: boolean): Tablero {
  const actuales = capasDe(t, base).excluidas;
  const ya = actuales.includes(variable);
  if (ya === excluida) return t;
  return conCapa(t, base, "excluidas", excluida ? [...actuales, variable] : actuales.filter((v) => v !== variable));
}

/** Rótulo corto de una pregunta en el tablero. Vacío lo quita: el tablero usa el enunciado. */
export function rotularPregunta(t: Tablero, base: string, variable: string, texto: string): Tablero {
  const limpio = limpiar(texto, LARGO_ROTULO);
  const actuales = capasDe(t, base).rotulos;
  if ((actuales[variable] ?? "") === limpio) return t;
  const rotulos = { ...actuales };
  if (limpio) rotulos[variable] = limpio;
  else delete rotulos[variable];
  return conCapa(t, base, "rotulos", rotulos);
}

/** Declara una pregunta como filtro del lector, al final de la barra, o deja de serlo (con su forma). */
export function declararFiltro(t: Tablero, variable: string, declarado: boolean, origen: string | null = null): Tablero {
  const ya = t.cortes.variables.includes(variable);
  if (ya === declarado) return t;
  // `origen`: la base de la que es el filtro cuando no es la predeterminada del tablero (contrato E3, 15.1).
  const conOrigen = (cortes: Tablero["cortes"], base: string | null): Tablero["cortes"] => {
    const resto = { ...(cortes.origen ?? {}) };
    if (base) resto[variable] = base;
    else delete resto[variable];
    const { origen: _previo, ...sinOrigen } = cortes;
    return Object.keys(resto).length ? { ...sinOrigen, origen: resto } : sinOrigen;
  };
  // Un filtro nuevo se ofrece para comparar, como los de un documento sin `comparar`; uno que se quita sale de la lista.
  if (declarado) {
    const variables = [...t.cortes.variables, variable];
    return { ...t, cortes: conComparar(conOrigen({ ...t.cortes, variables }, origen), t.cortes.comparar ? [...t.cortes.comparar, variable] : undefined) };
  }
  const formas = { ...t.cortes.formas };
  delete formas[variable];
  const cortes = conOrigen({ ...t.cortes, variables: t.cortes.variables.filter((v) => v !== variable), formas }, null);
  return { ...t, cortes: conComparar(cortes, t.cortes.comparar?.filter((v) => v !== variable)) };
}

/**
 * `cortes` con la lista de comparar: se escribe solo si deja fuera algún filtro, así un documento que los ofrece todos
 * queda sin la clave, como los armados antes de la enmienda.
 */
function conComparar(cortes: Tablero["cortes"], comparar: readonly string[] | undefined): Tablero["cortes"] {
  const { comparar: _previa, ...sin } = cortes;
  if (!comparar) return sin;
  const ofrecidas = cortes.variables.filter((v) => comparar.includes(v));
  return ofrecidas.length === cortes.variables.length ? sin : { ...sin, comparar: ofrecidas };
}

/** Ofrece o no un filtro declarado en "Comparar por" del lector. */
export function ofrecerParaComparar(t: Tablero, variable: string, ofrecer: boolean): Tablero {
  if (!t.cortes.variables.includes(variable)) return t;
  const actuales = filtrosParaComparar(t.cortes);
  if (actuales.includes(variable) === ofrecer) return t;
  return { ...t, cortes: conComparar(t.cortes, ofrecer ? [...actuales, variable] : actuales.filter((v) => v !== variable)) };
}

/**
 * Muestra u oculta el número de casos de cada opción (`mostrar_casos`, sección 11 del
 * contrato E3). Con `true` R manda `n` y `denominador` por celda, también al paquete.
 */
export function mostrarCasos(t: Tablero, mostrar: boolean): Tablero {
  return t.mostrar_casos === mostrar ? t : { ...t, mostrar_casos: mostrar };
}

/** Cambia el lugar de un filtro en la barra del lector: -1 lo sube, +1 lo baja. */
export function moverFiltro(t: Tablero, variable: string, delta: number): Tablero {
  const lista = [...t.cortes.variables];
  const i = lista.indexOf(variable);
  const j = i + Math.sign(delta);
  if (i < 0 || j < 0 || j >= lista.length) return t;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return { ...t, cortes: { ...t.cortes, variables: lista } };
}

/** Cómo ve el lector un filtro declarado: fichas, segmentado o desplegable. */
export function formaDeFiltro(t: Tablero, variable: string, forma: FormaDeCorte): Tablero {
  if (!t.cortes.variables.includes(variable) || t.cortes.formas[variable] === forma) return t;
  return { ...t, cortes: { ...t.cortes, formas: { ...t.cortes.formas, [variable]: forma } } };
}

/** Si el lector puede usar dos filtros a la vez. */
export function combinarDosFiltros(t: Tablero, combinar: boolean): Tablero {
  if (t.cortes.cruzar_dos === combinar) return t;
  return { ...t, cortes: { ...t.cortes, cruzar_dos: combinar } };
}

/** Enciende o apaga las varias opciones a la vez de cada filtro (`cortes.varias_opciones`; apagado no se escribe). */
export function variasOpcionesALaVez(t: Tablero, si: boolean): Tablero {
  if ((t.cortes.varias_opciones === true) === si) return t;
  const cortes = { ...t.cortes };
  if (si) cortes.varias_opciones = true;
  else delete cortes.varias_opciones;
  return { ...t, cortes };
}

/**
 * Problemas de las agrupaciones de una pregunta, en llano, contra sus opciones reales
 * (por código). Vacío si se pueden guardar. Son las reglas de R más la que impide
 * agrupar un código que la pregunta no tiene (`E_TABLERO_CONSULTA` en el motor).
 */
export function problemasDeAgrupaciones(grupos: readonly Agrupacion[], opciones: readonly OpcionDeVariable[]): string[] {
  const problemas: string[] = [];
  const etiqueta = new Map(opciones.map((o) => [o.codigo, o.etiqueta]));
  const vistos = new Map<string, string>();
  const ids = new Set<string>();
  for (const g of grupos) {
    const nombre = g.etiqueta.trim() || "Una agrupación";
    if (!g.etiqueta.trim()) problemas.push("Cada agrupación necesita un nombre.");
    if (ids.has(g.id)) problemas.push(`${nombre} repite el identificador de otra agrupación.`);
    ids.add(g.id);
    if (!g.codigos.length) problemas.push(`${nombre} no suma ninguna opción.`);
    for (const c of g.codigos) {
      if (!etiqueta.has(c)) problemas.push(`${nombre} suma el código ${c}, que la pregunta no tiene.`);
      const otro = vistos.get(c);
      if (otro !== undefined) problemas.push(`La opción ${etiqueta.get(c) ?? c} está en ${otro} y en ${nombre}: una opción va en una sola agrupación.`);
      vistos.set(c, nombre);
    }
  }
  return [...new Set(problemas)];
}

/**
 * Pone las agrupaciones de una pregunta. Una lista vacía las quita. Si hay problemas
 * (`problemasDeAgrupaciones`) no cambia nada: la pantalla los muestra antes.
 */
export function ponerAgrupaciones(t: Tablero, base: string, variable: string, grupos: readonly Agrupacion[], opciones: readonly OpcionDeVariable[]): Tablero {
  if (problemasDeAgrupaciones(grupos, opciones).length) return t;
  const actuales = capasDe(t, base).agrupaciones;
  const agrupaciones = { ...actuales };
  if (grupos.length) {
    agrupaciones[variable] = grupos.map((g) => ({ id: g.id, etiqueta: limpiar(g.etiqueta, LARGO_ETIQUETA_GRUPO), codigos: [...g.codigos] }));
  } else {
    delete agrupaciones[variable];
  }
  if (JSON.stringify(agrupaciones[variable] ?? null) === JSON.stringify(actuales[variable] ?? null)) return t;
  return conCapa(t, base, "agrupaciones", agrupaciones);
}

/** Largo hasta el que el nombre de un extremo junta las etiquetas ("De acuerdo o totalmente de acuerdo"). */
const LARGO_NOMBRE_EXTREMO = 60;

/** Rótulos de no respuesta: no son un punto de la escala aunque su código siga la racha. */
const NO_SUSTANTIVA = /^(no sabe|no responde|no contesta|prefiere no|prefiero no|no aplica|ns\b|nr\b|ns\/nr|sin inf|sin respuesta|sin dato)/i;

/** Vocabulario del polo negativo, el de R (`.PALETA_ESCALA_NEGATIVO`), para leer el sentido de la escala. */
const POLO_NEGATIVO = /desacuerdo|insatisf|nada|malo|mala|nunca|improbable|ningun/i;

const minusculaInicial = (s: string) => (s ? s.charAt(0).toLocaleLowerCase("es") + s.slice(1) : s);

/**
 * Extremos favorable y desfavorable de una escala, por código: la racha más larga de
 * códigos enteros seguidos (los de no sabe o no responde, como 98 y 99, quedan
 * fuera), de 3 a 7 puntos. Con cuatro o más puntos, los dos de cada punta; con tres, uno. El nombre
 * junta las etiquetas: "De acuerdo o totalmente de acuerdo". `null` si no hay escala.
 */
export function extremosDeEscala(opciones: readonly OpcionDeVariable[]): { favorable: Agrupacion; desfavorable: Agrupacion } | null {
  const enteros = opciones
    // Solo puntos sustantivos: "No sabe", "No responde", "Prefiere no responder" o "No aplica" no son parte de la escala.
    // "SIN INF" con código 8 tras una escala de 1 a 7 alargaba la racha a 8 y la escala dejaba de reconocerse.
    .filter((o) => /^-?\d+$/.test(o.codigo) && o.no_sustantiva !== true && !NO_SUSTANTIVA.test(o.etiqueta.trim()))
    .map((o) => ({ ...o, n: Number(o.codigo) }))
    .sort((a, b) => a.n - b.n);
  let mejor: typeof enteros = [];
  let actual: typeof enteros = [];
  for (const o of enteros) {
    actual = actual.length && o.n === actual[actual.length - 1].n + 1 ? [...actual, o] : [o];
    if (actual.length > mejor.length) mejor = actual;
  }
  // Una escala tiene de 3 a 7 puntos; una racha más larga es una lista numerada (motivos, lugares), no una escala.
  if (mejor.length < 3 || mejor.length > 7) return null;
  const k = mejor.length >= 4 ? 2 : 1;
  // Una escala de lo positivo a lo negativo ("Muy satisfecho" = 1) tiene su lado favorable en los códigos bajos.
  const comparable = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const alReves = !POLO_NEGATIVO.test(comparable(mejor[0].etiqueta)) && POLO_NEGATIVO.test(comparable(mejor[mejor.length - 1].etiqueta));
  const bajos = alReves ? [...mejor.slice(-k)].reverse() : mejor.slice(0, k);
  const altos = alReves ? [...mejor.slice(0, k)].reverse() : mejor.slice(-k);
  const nombre = (xs: typeof mejor) => (xs.length === 1 ? xs[0].etiqueta : `${xs[0].etiqueta} o ${minusculaInicial(xs[1].etiqueta)}`);
  // Un nombre armado con etiquetas largas no se recorta a mitad de palabra: pasa a la forma breve y las opciones
  // completas se ven aparte (QA de E3, G4b).
  const conNombre = (xs: typeof mejor, breve: string) => {
    const largo = nombre(xs);
    return largo.length <= LARGO_NOMBRE_EXTREMO ? largo : breve;
  };
  return {
    favorable: { id: "favorable", etiqueta: conNombre(altos, k === 2 ? "Los dos más altos" : "El más alto"), codigos: altos.map((o) => o.codigo) },
    desfavorable: {
      id: "desfavorable",
      etiqueta: conNombre(bajos.length === 2 ? [bajos[1], bajos[0]] : bajos, k === 2 ? "Los dos más bajos" : "El más bajo"),
      codigos: bajos.map((o) => o.codigo),
    },
  };
}

/** Agrupaciones de la pregunta con los extremos puestos o quitados; conserva las demás. */
export function conExtremos(actuales: readonly Agrupacion[], extremos: { favorable: Agrupacion; desfavorable: Agrupacion } | null, poner: boolean): Agrupacion[] {
  const otras = actuales.filter((g) => g.id !== "favorable" && g.id !== "desfavorable");
  return poner && extremos ? [...otras, extremos.desfavorable, extremos.favorable] : otras;
}

// --- Escalas confirmadas (contrato E3, sección 8) ---------------------------------------

export type DecisionDeEscala = "confirmada" | "descartada" | "pendiente";

/**
 * Las escalas de una fuente: las listas que Analítica tiene por ordinales (`escala_detectada`, declaradas o
 * detectadas allí). Es la única declaración: el Dashboard ya no confirma ni descarta escalas (decisión de Gonzalo
 * del 2026-12-10). `tablero.escalas` queda en el documento por compatibilidad, pero nada lo lee.
 */
export function escalasDeAnalitica(fuente: Pick<FuenteDelTablero, "variables"> | null | undefined): Escalas {
  const confirmadas: string[] = [];
  for (const v of fuente?.variables ?? []) {
    if (v.escala_detectada === true && v.lista && !confirmadas.includes(v.lista)) confirmadas.push(v.lista);
  }
  return { confirmadas, descartadas: [] };
}

/** Listas de opciones que el analista confirmó como escala. */
export function listasDeEscala(escalas: Pick<Escalas, "confirmadas">): Set<string> {
  return new Set(escalas.confirmadas);
}

/**
 * El analista decide si una lista de opciones es una escala. Vale para todas las
 * preguntas que la comparten. Si deja de estar confirmada, los extremos favorable y
 * desfavorable de esas preguntas se quitan: el motor los rechaza fuera de una escala.
 */
export function decidirEscala(t: Tablero, base: string, lista: string, decision: DecisionDeEscala, variablesDeLaLista: readonly string[] = []): Tablero {
  const capas = capasDe(t, base);
  const confirmadas = capas.escalas.confirmadas.filter((x) => x !== lista);
  const descartadas = capas.escalas.descartadas.filter((x) => x !== lista);
  if (decision === "confirmada") confirmadas.push(lista);
  if (decision === "descartada") descartadas.push(lista);
  const igual = confirmadas.join("\u0001") === capas.escalas.confirmadas.join("\u0001") && descartadas.join("\u0001") === capas.escalas.descartadas.join("\u0001");
  let agrupaciones = capas.agrupaciones;
  if (decision !== "confirmada") {
    for (const v of variablesDeLaLista) {
      const grupos = agrupaciones[v];
      if (!grupos?.some((g) => g.id === "favorable" || g.id === "desfavorable")) continue;
      const otras = grupos.filter((g) => g.id !== "favorable" && g.id !== "desfavorable");
      agrupaciones = { ...agrupaciones };
      if (otras.length) agrupaciones[v] = otras;
      else delete agrupaciones[v];
    }
  }
  if (igual && agrupaciones === capas.agrupaciones) return t;
  return conCapa(conCapa(t, base, "escalas", { confirmadas, descartadas }), base, "agrupaciones", agrupaciones);
}

/**
 * Declara la pregunta territorial y su nivel (contrato E6, 12.1). Cambiar de pregunta o
 * de nivel borra las áreas emparejadas: un código de distrito no sirve para una
 * provincia ni para otra pregunta. `null` quita el territorio.
 */
export function declararTerritorio(t: Tablero, base: string, variable: string | null, nivel: NivelTerritorio): Tablero {
  const actual = capasDe(t, base).territorio;
  if (variable === null) return actual === null ? t : conCapa(t, base, "territorio", null);
  if (actual && actual.variable === variable && actual.nivel === nivel) return t;
  // Las zonas declaran sus propias preguntas: siguen al cambiar la pregunta territorial o su nivel.
  return conCapa(t, base, "territorio", { variable, nivel, ambitos: [], ...(actual?.zonas ? { zonas: actual.zonas } : {}) });
}

/**
 * Empareja una categoría de la pregunta territorial con su área por código (ubigeo).
 * `null` la deja sin área. Dos categorías pueden compartir un área (una capital y el
 * resto de su departamento): el motor suma sus casos en ella (enmienda P20).
 */
export function emparejarArea(t: Tablero, base: string, codigo: string, ubigeo: string | null): Tablero {
  const terr = capasDe(t, base).territorio;
  if (!terr) return t;
  const otros = terr.ambitos.filter((a) => a.codigo !== codigo);
  const ambitos = ubigeo === null ? otros : [...otros, { codigo, ubigeo }];
  return conCapa(t, base, "territorio", { ...terr, ambitos });
}
