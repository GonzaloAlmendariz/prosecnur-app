/**
 * Cuando las herramientas no entran alrededor de la esfera sin tapar el gráfico (sus marcas, sus textos o un mando), van en
 * una lista junto a ella: un panel del color de la esfera con una fila por herramienta, su círculo y su nombre en una línea
 * (QA de la sala del 2026-11-25: en "Traer un gráfico" y en "Comparar" el arco caía sobre el anillo de la dona y los nombres
 * largos sobre la escena). La lista se lee de arriba abajo en el orden de las herramientas.
 *
 * El panel es opaco y se abre pegado a la esfera, como un menú contextual: mientras está abierto tapa lo que tiene debajo,
 * pero nada se lee encima de otra cosa. Va del lado que menos tapa (un texto pesa más que una marca), dentro de la sala y
 * sin tapar la esfera.
 *
 * Devuelve una `Colocacion` como la del arco (los puestos con su círculo y su nombre), para que el menú la dibuje igual,
 * con el panel. Si no caben todas a lo alto, las primeras y "Más". Si el panel no cabe en la sala, `null`.
 *
 * Archivo puro: lo prueba `colocarEnLista.test.ts`.
 */

import { area, ROTULO_MAS, type Caja, type Colocacion, type EntradaDeLaEsfera, type Obstaculo, type Puesto } from "./posicionDeLaEsfera";

/** Lo más que mide el nombre de una herramienta en la lista; más largo, se corta con puntos al final (el botón lo dice entero). */
export const TOPE_DEL_NOMBRE_EN_LISTA = 220;
/** Entre una fila y la siguiente. */
const ENTRE_FILAS = 4;
/** Entre el círculo y su nombre. */
const ENTRE_CIRCULO_Y_NOMBRE = 8;
/** Relleno del panel. */
export const RELLENO_DEL_PANEL = 6;
/** Aire con el borde de la sala (que incluye 12 px alrededor de la lámina: el panel queda dentro del papel) y con la esfera. */
const AIRE = 16;

export type ColocacionEnLista = Colocacion & { lista: true; panel: Caja };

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
  const letra = e.letra ?? 11.5;
  const esfera = e.esfera || 44;
  const altoNombre = Math.round(letra * 1.22) + 4;
  const ancho = (s: string) => Math.min(e.ancho(s, letra), TOPE_DEL_NOMBRE_EN_LISTA) + 12;
  const todos = e.items.map((it) => it.rotulo);
  const caben = Math.floor((e.caja.h - 2 * AIRE - 2 * RELLENO_DEL_PANEL + ENTRE_FILAS) / (lado + ENTRE_FILAS));
  // Todas o, si no caben a lo alto, las primeras y "Más".
  const v = todos.length <= caben ? todos.length : caben - 1;
  if (v < 1) return null;
  const rotulos = v === todos.length ? todos : [...todos.slice(0, v), ROTULO_MAS];
  const anchos = rotulos.map(ancho);
  const W = 2 * RELLENO_DEL_PANEL + lado + ENTRE_CIRCULO_Y_NOMBRE + Math.max(...anchos);
  const H = 2 * RELLENO_DEL_PANEL + rotulos.length * lado + (rotulos.length - 1) * ENTRE_FILAS;
  const panel = lugar(e, W, H, esfera);
  if (!panel) return null;
  const puestos: Puesto[] = anchos.map((w, i) => {
    const top = panel.y + RELLENO_DEL_PANEL + i * (lado + ENTRE_FILAS);
    const left = panel.x + RELLENO_DEL_PANEL;
    const c = { x: left, y: top, w: lado, h: lado };
    const n = { x: left + lado + ENTRE_CIRCULO_Y_NOMBRE, y: top + (lado - altoNombre) / 2, w, h: altoNombre };
    return { c, n, u: { x: left, y: top, w: lado + ENTRE_CIRCULO_Y_NOMBRE + w, h: lado }, i, x: left + lado / 2, y: top + lado / 2, r: 0, ang: 0, arriba: false, anillo: 0, t: { fuera: 0, control: 0, texto: 0, dato: 0, p: 0 } };
  });
  return {
    lista: true,
    panel,
    v: 0,
    rr: 0,
    puestos,
    puntaje: { fuera: 0, control: 0, texto: 0, dato: 0 },
    radio: 0,
    anillos: 1,
    entre: 0,
    centro: e.centro,
    its: rotulos.map((s, i) => ({ lineas: [s], w: anchos[i], h: altoNombre })),
    esfera,
    lado,
    hueco,
    letra,
    visibles: v,
  };
}
