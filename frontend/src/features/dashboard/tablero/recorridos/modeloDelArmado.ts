/**
 * Reglas puras de la vista de armado de un recorrido (prototipo aprobado, `armar.js`): qué ofrece cada grupo del
 * panel, cómo se dibuja la miniatura de una página y de una composición, y cómo se mueve una imagen o una forma
 * en el escenario con guías y dentro del margen seguro.
 *
 * Ninguna cifra se calcula aquí: la cifra destacada elige una opción de la pregunta o una agrupación declarada en
 * el tablero (contrato de escenas, 1.5), por su código.
 *
 * Sin React: lo prueba `modeloDelArmado.test.ts`.
 */

import { recortesDistintos } from "../bloques/recorteDistintivo";
import { ZONA, repartir } from "../escenas/reparto";
import { capasDe, baseDeLectura } from "../modelo/bases";
import type { Composicion } from "../modelo/composiciones";
import type { Agrupacion, Bloque, CajaDeElemento, Escena, Filtro, Pagina, Recorrido, Resultado, Tablero } from "../modelo/tipos";
import type { Borrador } from "../estado/useRecorridosStore";

// --- Escena dibujada mientras se escribe ------------------------------------------------------

/** La escena con el texto que se está escribiendo (el escenario lo muestra antes de guardarlo). */
export function conBorrador(e: Escena, borrador: Borrador | null): Escena {
  if (!borrador || borrador.paso !== e.id || e[borrador.campo] === borrador.texto) return e;
  return { ...e, [borrador.campo]: borrador.texto };
}

// --- Bloques de la escena -----------------------------------------------------------------------

/** ¿El id es un gráfico propio del recorrido? */
export const esPropioDe = (recorrido: Pick<Recorrido, "graficos">) => (id: string): boolean => recorrido.graficos.some((g) => g.id === id);

// --- Filtros ----------------------------------------------------------------------------------

export type OpcionDeFiltro = { valor: string; rotulo: string; filtro: Filtro };

/** Valor de un filtro en un desplegable: `variable|codigo`. */
export const valorDeFiltro = (f: Filtro): string => `${f.variable}|${f.codigo}`;

/** Cada categoría con casos de cada filtro declarado en el tablero (el filtro de una escena no admite otro). */
export function opcionesDeFiltro(
  t: Pick<Tablero, "cortes">,
  categorias: (variable: string) => readonly { codigo: string; etiqueta: string }[],
  rotulo: (variable: string) => string,
): OpcionDeFiltro[] {
  return t.cortes.variables.flatMap((variable) =>
    categorias(variable).map((c) => ({ valor: `${variable}|${c.codigo}`, rotulo: `${rotulo(variable)}: ${c.etiqueta}`, filtro: { variable, codigo: c.codigo } })),
  );
}

/** El filtro que nombra un valor del desplegable, o ninguno. */
export function filtroDeValor(valor: string, opciones: readonly OpcionDeFiltro[]): Filtro | null {
  return opciones.find((o) => o.valor === valor)?.filtro ?? null;
}

// --- Cifra destacada --------------------------------------------------------------------------

export type OpcionDeCifra = { codigo: string | null; rotulo: string; agrupacion: boolean };

/** Las agrupaciones que el tablero declara para la pregunta del bloque, en su base. */
export function agrupacionesDelBloque(t: Tablero, pagina: Pick<Pagina, "base_datos"> | null, bloque: Pick<Bloque, "consulta">, activa?: string | null): Agrupacion[] {
  const variable = bloque.consulta?.variables.length === 1 ? bloque.consulta.variables[0] : null;
  if (!variable) return [];
  return capasDe(t, baseDeLectura(t, pagina, bloque, activa)).agrupaciones[variable] ?? [];
}

/**
 * Lo que una cifra destacada puede mostrar de un bloque: su cifra principal, cada opción de la pregunta y cada
 * agrupación declarada (la suma de opciones solo puede ser una agrupación: no se suma en el navegador).
 */
export function opcionesDeCifra(opciones: readonly { codigo: string; etiqueta: string }[], agrupaciones: readonly Agrupacion[]): OpcionDeCifra[] {
  return [
    { codigo: null, rotulo: "Cifra principal", agrupacion: false },
    ...opciones.map((o) => ({ codigo: o.codigo, rotulo: o.etiqueta || o.codigo, agrupacion: false })),
    ...agrupaciones.map((a) => ({ codigo: a.id, rotulo: a.etiqueta || a.id, agrupacion: true })),
  ];
}

/**
 * Las opciones que el resultado publicado de un bloque trae, por su código y con el rótulo que el lector ve (las
 * de la fuente pueden nombrarse distinto en el bloque). Sin segmentar: una fila por opción.
 */
export function opcionesDelResultado(r: Pick<Resultado, "celdas">): { codigo: string; etiqueta: string }[] {
  const vistas = new Set<string>();
  const out: { codigo: string; etiqueta: string }[] = [];
  for (const c of r.celdas) {
    if (c.codigo === null || c.segmento_codigo !== null || vistas.has(c.codigo)) continue;
    vistas.add(c.codigo);
    out.push({ codigo: c.codigo, etiqueta: c.etiqueta });
  }
  return out;
}

// --- Comparación ------------------------------------------------------------------------------------

/**
 * Filtros con que parte cada lado al pasar a Comparación. Con el mismo gráfico en los dos lados, una categoría por
 * lado (si no, los dos lados serían iguales). Con dos gráficos distintos la comparación ya está entre ellos: parte
 * sin filtro por lado, y el analista pone uno si lo quiere.
 */
export function ladosDePartida(distintos: number, par: readonly [Filtro, Filtro] | null): [Filtro[], Filtro[]] | null {
  return distintos === 1 && par ? [[par[0]], [par[1]]] : null;
}

// --- Plano de una página (encuadre) ---------------------------------------------------------------

/** Una ficha del plano: el bloque y su ancho en la rejilla de 12 columnas de la página. */
export type FichaDelPlano = { id: string; ancho: number };
/** Una fila del plano: sus fichas en el orden de la página y lo que queda libre a la derecha (en columnas). */
export type FilaDelPlano = { fichas: FichaDelPlano[]; libre: number };

/**
 * La página en filas de fichas (prototipo aprobado, `armar-1-bloque` y `armar-3-bloques`): conserva el orden de
 * lectura (fila, luego columna) y la proporción de anchos, y ninguna ficha pisa a otra. Un bloque abre fila nueva
 * cuando empieza a la izquierda de donde terminó el anterior, como la colocación automática de una rejilla: así dos
 * columnas apiladas de la página quedan en filas que se leen en orden y un bloque montado sobre otro baja a la
 * siguiente. Quien dibuja reparte cada fila con el ancho de cada ficha y deja `libre` como hueco a la derecha.
 */
export function planoEnFilas(pagina: Pick<Pagina, "bloques">): FilaDelPlano[] {
  const orden = [...pagina.bloques].sort((a, b) => a.posicion.fila - b.posicion.fila || a.posicion.col - b.posicion.col);
  const filas: FilaDelPlano[] = [];
  let fin = Number.POSITIVE_INFINITY;
  for (const b of orden) {
    const ancho = Math.min(12, Math.max(1, b.posicion.ancho));
    const col = Math.min(12 - ancho, Math.max(0, b.posicion.col));
    const fila = filas[filas.length - 1];
    if (!fila || col < fin) filas.push({ fichas: [{ id: b.id, ancho }], libre: 0 });
    else fila.fichas.push({ id: b.id, ancho });
    fin = col + ancho;
  }
  for (const f of filas) f.libre = Math.max(0, 12 - f.fichas.reduce((s, x) => s + x.ancho, 0));
  return filas;
}

/** Lo que el plano sabe de cada bloque para nombrarlo. */
export type NombreDeBloque = { id: string; corto: string; completo: string; tipo: string };

/** Hasta cuántos caracteres se deja el nombre de una ficha que se alarga para distinguirse de otra. */
export const LARGO_DISTINTIVO = 36;

/**
 * El nombre visible de cada ficha. Dos bloques con el mismo nombre corto se distinguen: si sus enunciados difieren,
 * con el recorte del enunciado que los separa (`recortesDistintos`); si son iguales, con el tipo de gráfico ("Sexo,
 * barras" y "Sexo, dona"); y si también el tipo coincide, con su número de orden. El nombre completo (el enunciado)
 * va siempre aparte, para `title` y el nombre accesible.
 */
export function nombresDelPlano(bloques: readonly NombreDeBloque[]): Map<string, { visible: string; completo: string }> {
  const clave = (t: string) => t.trim().toLocaleLowerCase("es");
  const visibles = bloques.map((b) => b.corto.trim());
  const porCorto = new Map<string, number[]>();
  visibles.forEach((v, i) => porCorto.set(clave(v), [...(porCorto.get(clave(v)) ?? []), i]));
  for (const indices of porCorto.values()) {
    if (indices.length < 2) continue;
    const enteros = indices.map((i) => bloques[i].completo.trim() || bloques[i].corto.trim());
    const puestos = indices.map((i) => visibles[i]);
    const recortados = recortesDistintos(enteros, puestos, (_, t) => t.length <= LARGO_DISTINTIVO);
    // El recorte termina en la última palabra del enunciado: sin su punto final, que en un rótulo sobra.
    indices.forEach((i, k) => {
      visibles[i] = recortados[k].replace(/[.,;:!?]+$/, "");
    });
  }
  // Lo que sigue igual (mismo enunciado): el tipo de gráfico y, si también coincide, el número de orden.
  const conTipo = [...visibles];
  const iguales = new Map<string, number[]>();
  visibles.forEach((v, i) => iguales.set(clave(v), [...(iguales.get(clave(v)) ?? []), i]));
  for (const indices of iguales.values()) {
    if (indices.length < 2) continue;
    for (const i of indices) conTipo[i] = `${visibles[i]}, ${bloques[i].tipo.toLocaleLowerCase("es")}`;
    const porTipo = new Map<string, number[]>();
    indices.forEach((i) => porTipo.set(clave(conTipo[i]), [...(porTipo.get(clave(conTipo[i])) ?? []), i]));
    for (const mismos of porTipo.values()) if (mismos.length > 1) mismos.forEach((i, k) => (conTipo[i] = `${conTipo[i]} ${k + 1}`));
  }
  return new Map(bloques.map((b, i) => [b.id, { visible: conTipo[i], completo: b.completo.trim() || b.corto.trim() }]));
}

// --- Miniatura de una composición ---------------------------------------------------------------

/** Las cajas de una composición en fracciones de la zona de evidencia, y la columna de texto si la tiene. */
export function esquemaDeComposicion(c: Composicion, division: number | null = null): { cajas: { x: number; y: number; w: number; h: number }[]; texto: { x: number; w: number } | null } {
  if (c === "pagina") {
    return { cajas: Array.from({ length: 8 }, (_, i) => ({ x: (i % 4) * 0.25 + 0.01, y: Math.floor(i / 4) * 0.5 + 0.02, w: 0.23, h: 0.46 })), texto: null };
  }
  const n = c === "comparacion" ? 2 : c.startsWith("uno") ? 1 : c.startsWith("dos") ? 2 : c.startsWith("tres") ? 3 : 4;
  const r = repartir({ composicion: c, claves: Array.from({ length: n }, (_, i) => String(i)), division, conFranja: false });
  const fr = (b: { x: number; y: number; w: number; h: number }) => ({ x: (b.x - ZONA.x) / ZONA.w, y: (b.y - ZONA.y) / ZONA.h, w: b.w / ZONA.w, h: b.h / ZONA.h });
  return { cajas: r.bloques.map(fr), texto: r.texto ? { x: (r.texto.x - ZONA.x) / ZONA.w, w: r.texto.w / ZONA.w } : null };
}

// --- Imagen y formas: mover con guías dentro del área segura ----------------------------------------

/** Distancia (en fracción del área segura) a la que una caja se pega a una guía. */
export const IMAN = 0.012;

export type Guia = { eje: "x" | "y"; en: number };

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const redondear = (v: number) => Math.round(v * 1000) / 1000;

/** Las guías a las que se pega una caja: bordes y centro del área segura y los bordes y centros de las otras cajas. */
export function guiasDe(otras: readonly CajaDeElemento[]): { x: number[]; y: number[] } {
  const x = [0, 0.5, 1];
  const y = [0, 0.5, 1];
  for (const c of otras) {
    x.push(c.x, c.x + c.ancho / 2, c.x + c.ancho);
    y.push(c.y, c.y + c.alto / 2, c.y + c.alto);
  }
  return { x, y };
}

function pegar(inicio: number, largo: number, guias: readonly number[]): { inicio: number; guia: number | null } {
  let mejor: { d: number; inicio: number; guia: number } | null = null;
  for (const g of guias) {
    for (const [borde, desplazar] of [
      [inicio, 0],
      [inicio + largo / 2, largo / 2],
      [inicio + largo, largo],
    ] as const) {
      const d = Math.abs(borde - g);
      if (d <= IMAN && (!mejor || d < mejor.d)) mejor = { d, inicio: g - desplazar, guia: g };
    }
  }
  return mejor ? { inicio: mejor.inicio, guia: mejor.guia } : { inicio, guia: null };
}

/**
 * La caja movida `dx`, `dy` (fracciones del área segura): se pega a la guía más cercana y nunca sale del margen
 * seguro. Devuelve las guías que tocó, para dibujarlas mientras se arrastra.
 */
export function moverCaja(caja: CajaDeElemento, dx: number, dy: number, otras: readonly CajaDeElemento[] = []): { caja: CajaDeElemento; guias: Guia[] } {
  const g = guiasDe(otras);
  const px = pegar(caja.x + dx, caja.ancho, g.x);
  const py = pegar(caja.y + dy, caja.alto, g.y);
  const x = limitar(px.inicio, 0, 1 - caja.ancho);
  const y = limitar(py.inicio, 0, 1 - caja.alto);
  const guias: Guia[] = [];
  if (px.guia !== null) guias.push({ eje: "x", en: px.guia });
  if (py.guia !== null) guias.push({ eje: "y", en: py.guia });
  return { caja: { x: redondear(x), y: redondear(y), ancho: caja.ancho, alto: caja.alto }, guias };
}

/** Lo mínimo que mide una imagen o una forma (una línea solo tiene largo). */
export const MINIMO_DE_CAJA = 0.02;

/** La caja con su esquina inferior derecha movida: no baja del mínimo ni sale del área segura. */
export function redimensionarCaja(caja: CajaDeElemento, dx: number, dy: number): CajaDeElemento {
  const ancho = limitar(caja.ancho + dx, MINIMO_DE_CAJA, 1 - caja.x);
  const alto = limitar(caja.alto + dy, MINIMO_DE_CAJA, 1 - caja.y);
  return { x: caja.x, y: caja.y, ancho: redondear(ancho), alto: redondear(alto) };
}

/** Segundos de una escena en la reproducción automática, desde lo escrito: de 2 a 120, o vacío. */
export function segundosDe(texto: string): number | null {
  const n = Math.round(Number(texto));
  return texto.trim() === "" || !Number.isFinite(n) ? null : Math.min(120, Math.max(2, n));
}
