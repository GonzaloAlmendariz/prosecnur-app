/**
 * La navaja de un gráfico en Presentar: una lista junto a la esfera, como un menú contextual (indicación del dueño del
 * 2026-12-18, "más intuitiva y minimalista"). Es la forma de siempre de las herramientas de un gráfico: el arco alrededor
 * de la esfera queda solo para cuando el panel no cabe en la sala (`colocarSinTapar.ts`). Un panel del color de la esfera
 * con su título arriba (el nivel que se ve) y una fila por herramienta: su icono, su nombre en una o dos líneas y, debajo,
 * lo que tiene puesto (`detalle`, "Sexo: Mujer"). La lista se lee de arriba abajo en el orden de las herramientas.
 *
 * El panel es opaco y se abre pegado a la esfera: mientras está abierto tapa lo que tiene debajo, pero nada se lee encima
 * de otra cosa. Va del lado que menos tapa (un texto pesa más que una marca), dentro de la sala y sin tapar la esfera.
 *
 * Devuelve una `Colocacion` como la del arco (los puestos con su fila y su nombre), con el panel y el alto de cada fila,
 * para que el menú la dibuje igual. Si no caben todas a lo alto, las primeras y "Más". Si el panel no cabe, `null`.
 *
 * Archivo puro: lo prueba `colocarEnLista.test.ts`.
 */

import { area, ROTULO_MAS, type Caja, type Colocacion, type EntradaDeLaEsfera, type Obstaculo, type Puesto } from "./posicionDeLaEsfera";

/** Lo más que mide el nombre de una herramienta en la lista; más largo, se corta con puntos al final (el botón lo dice entero). */
export const TOPE_DEL_NOMBRE_EN_LISTA = 240;
/** Entre una fila y la siguiente. */
const ENTRE_FILAS = 4;
/** Entre el círculo y su nombre. */
const ENTRE_CIRCULO_Y_NOMBRE = 8;
/** Relleno del panel. */
export const RELLENO_DEL_PANEL = 6;
/** Aire con el borde de la sala (que incluye 12 px alrededor de la lámina: el panel queda dentro del papel) y con la esfera. */
const AIRE = 16;

/** Letra del nombre en la lista (más grande que alrededor de la esfera: va sobre el panel, sin halo). */
export const LETRA_EN_LISTA = 12.5;
/** Letra de lo que la herramienta tiene puesto, debajo de su nombre. */
export const LETRA_DEL_DETALLE = 11.5;
/** Alto del título del panel (el nivel que se ve). */
export const ALTO_DEL_TITULO = 26;
/** Sin iconos: el aire antes del nombre y el lugar de la marca de la elegida, al final. */
const AIRE_SIN_ICONO = 8;
const MARCA_AL_FINAL = 22;
/** Con iconos, el lugar del número de cada herramienta al final de su fila (se ve al usar el teclado). */
const NUMERO_AL_FINAL = 20;
/** Relleno vertical de una fila de dos líneas o con detalle. */
const RELLENO_DE_FILA = 10;
/** Un nombre largo se parte en hasta estas líneas; si aún no entra, la última se corta con puntos (el botón lo dice entero). */
export const LINEAS_DEL_NOMBRE = 2;

export type ColocacionEnLista = Colocacion & { lista: true; panel: Caja; altos: number[]; titulo: number; sinIconos: boolean };

/** El nombre en líneas que entran en `tope`, palabra por palabra, hasta `LINEAS_DEL_NOMBRE`. */
export function partirNombre(s: string, medir: (t: string) => number, tope: number): string[] {
  const palabras = s.split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let actual = "";
  for (let i = 0; i < palabras.length; i += 1) {
    const prueba = actual ? `${actual} ${palabras[i]}` : palabras[i];
    if (!actual || medir(prueba) <= tope) {
      actual = prueba;
      continue;
    }
    if (lineas.length === LINEAS_DEL_NOMBRE - 1) {
      actual = [actual, ...palabras.slice(i)].join(" ");
      break;
    }
    lineas.push(actual);
    actual = palabras[i];
  }
  if (actual) lineas.push(actual);
  return lineas.length ? lineas : [s];
}

/** Lo que pesa tapar cada cosa con el panel: un texto o un mando más que una marca. */
const PESO_BAJO_EL_PANEL: Readonly<Record<Obstaculo["tipo"], number>> = { control: 3, texto: 3, dato: 1 };

/**
 * Dónde va el panel de W x H: pegado a la esfera, como un menú contextual, del lado que menos tapa (a la derecha o a la
 * izquierda, hacia abajo, hacia arriba o centrado en ella) y siempre dentro de la sala, sin tapar la esfera.
 */
function lugar(e: EntradaDeLaEsfera, W: number, H: number, esfera: number): Caja | null {
  const { caja, centro } = e;
  const x0 = caja.x + AIRE;
  const y0 = caja.y + AIRE;
  const x1 = caja.x + caja.w - AIRE - W;
  const y1 = caja.y + caja.h - AIRE - H;
  if (x1 < x0 || y1 < y0) return null;
  const r = esfera / 2 + AIRE;
  const propia = { x: centro.x - r, y: centro.y - r, w: 2 * r, h: 2 * r };
  const obst = (e.obstaculos ?? []).filter((o) => o.w > 0 && o.h > 0);
  const enCaja = (x: number, y: number): Caja => ({ x: Math.min(x1, Math.max(x0, x)), y: Math.min(y1, Math.max(y0, y)), w: W, h: H });
  const xs = [centro.x + r, centro.x - r - W];
  const ys = [centro.y - r, centro.y + r - H, centro.y - H / 2];
  let mejor: { costo: number; caja: Caja } | null = null;
  for (const x of xs)
    for (const y of ys) {
      const p = enCaja(x, y);
      if (area(p, propia) > 0.5) continue;
      const costo = obst.reduce((s, o) => s + area(o, p) * PESO_BAJO_EL_PANEL[o.tipo], 0);
      if (!mejor || costo < mejor.costo - 0.5) mejor = { costo, caja: p };
    }
  return mejor?.caja ?? null;
}

export function colocarEnLista(e: EntradaDeLaEsfera): ColocacionEnLista | null {
  const lado = e.lado ?? 44;
  const hueco = e.hueco ?? 10;
  const letra = LETRA_EN_LISTA;
  const esfera = e.esfera || 44;
  const linea = Math.round(letra * 1.3);
  const lineaDetalle = Math.round(LETRA_DEL_DETALLE * 1.3);
  const sinIconos = e.sinIconos === true;
  const titulo = e.titulo ? ALTO_DEL_TITULO : 0;
  // Sin iconos (una lista de preguntas) no hay círculo: el nombre empieza en el borde de la fila, con su aire, y la
  // elegida lleva su marca al final.
  const icono = sinIconos ? AIRE_SIN_ICONO + MARCA_AL_FINAL : lado + ENTRE_CIRCULO_Y_NOMBRE + NUMERO_AL_FINAL;
  const medir = (s: string) => e.ancho(s, letra);
  const fila = (it: { rotulo: string; detalle?: string }) => {
    const lineas = partirNombre(it.rotulo, medir, TOPE_DEL_NOMBRE_EN_LISTA);
    const anchoNombre = Math.min(Math.max(...lineas.map(medir)), TOPE_DEL_NOMBRE_EN_LISTA);
    const anchoDetalle = it.detalle ? Math.min(e.ancho(it.detalle, LETRA_DEL_DETALLE), TOPE_DEL_NOMBRE_EN_LISTA) : 0;
    const texto = lineas.length * linea + (it.detalle ? lineaDetalle : 0);
    return { lineas, w: Math.max(anchoNombre, anchoDetalle) + 12, h: texto, alto: Math.max(lado, texto + RELLENO_DE_FILA) };
  };
  const todas = e.items.map(fila);
  const disponible = e.caja.h - 2 * AIRE - 2 * RELLENO_DEL_PANEL - titulo;
  const alto = (l: readonly { alto: number }[]) => l.reduce((s, f) => s + f.alto, 0) + Math.max(0, l.length - 1) * ENTRE_FILAS;
  // Todas o, si no caben a lo alto, las primeras y "Más".
  let v = todas.length;
  const mas = fila({ rotulo: ROTULO_MAS });
  if (alto(todas) > disponible) {
    v = 0;
    while (v < todas.length && alto([...todas.slice(0, v + 1), mas]) <= disponible) v += 1;
  }
  if (v < 1) return null;
  const filas = v === todas.length ? todas : [...todas.slice(0, v), mas];
  const W = 2 * RELLENO_DEL_PANEL + icono + Math.max(...filas.map((f) => f.w), e.titulo ? Math.min(e.ancho(e.titulo, LETRA_DEL_DETALLE), TOPE_DEL_NOMBRE_EN_LISTA) + 12 : 0);
  const H = 2 * RELLENO_DEL_PANEL + titulo + alto(filas);
  const panel = lugar(e, W, H, esfera);
  if (!panel) return null;
  let top = panel.y + RELLENO_DEL_PANEL + titulo;
  const puestos: Puesto[] = filas.map((f, i) => {
    const left = panel.x + RELLENO_DEL_PANEL;
    const c = { x: left, y: top + (f.alto - lado) / 2, w: sinIconos ? 0 : lado, h: lado };
    const n = { x: left + (sinIconos ? AIRE_SIN_ICONO : icono), y: top + (f.alto - f.h) / 2, w: f.w, h: f.h };
    const p: Puesto = { c, n, u: { x: left, y: top, w: W - 2 * RELLENO_DEL_PANEL, h: f.alto }, i, x: left + lado / 2, y: top + lado / 2, r: 0, ang: 0, arriba: false, anillo: 0, t: { fuera: 0, control: 0, texto: 0, dato: 0, p: 0 } };
    top += f.alto + ENTRE_FILAS;
    return p;
  });
  return {
    lista: true,
    panel,
    altos: filas.map((f) => f.alto),
    titulo,
    sinIconos,
    v: 0,
    rr: 0,
    puestos,
    puntaje: { fuera: 0, control: 0, texto: 0, dato: 0 },
    radio: 0,
    anillos: 1,
    entre: 0,
    centro: e.centro,
    its: filas.map((f) => ({ lineas: f.lineas, w: f.w, h: f.h })),
    esfera,
    lado,
    hueco,
    letra,
    visibles: v,
  };
}
