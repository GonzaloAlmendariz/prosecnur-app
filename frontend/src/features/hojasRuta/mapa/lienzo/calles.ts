/**
 * Calles de la vista de distrito de Territorio (checklist de Cálculo de zonas, Z3 y Z4): qué vías se dibujan a cada
 * escala, con qué grosor, dónde va el nombre de cada una sin pisar otro, y la lista de vías principales de la tarjeta.
 * Todo es puro y tiene test; el dibujo en Canvas vive en `trazoCalles.ts`.
 *
 * El criterio de rótulos sigue al del PDF de hojas de ruta (`.hojas_ruta_pdf_street_label_candidates_map` en
 * api/R/hojas_ruta_engine.R): primero las vías de mayor jerarquía y más largas, el nombre a lo largo del tramo recto
 * más largo, a lo sumo dos veces por vía, y el que choca con uno ya puesto se descarta (no se corre: un nombre movido
 * termina señalando la calle vecina).
 */

import type { RangoVia } from "../../../../api/hojasRuta";
import { nombreDistrito } from "../nombres";
import { unirCajas, type PiezaVia } from "./piezas";
import type { Caja } from "./camara";

// ---------- Escala y grosor ----------

/** Desde esta escala (píxeles por metro) se dibujan los jirones; antes, sólo avenidas y vías expresas. */
export const ESCALA_JIRONES = 0.3;
/** Desde esta escala se rotulan los jirones; las avenidas y vías expresas, siempre que su nombre quepa. */
export const ESCALA_ROTULO_JIRONES = 0.55;

export function rangoVisible(rango: RangoVia, escala: number): boolean {
  return rango >= 2 || escala >= ESCALA_JIRONES;
}

/** Grosor del relleno en píxeles de pantalla: crece con el acercamiento, con piso y techo por rango. */
export function anchoVia(rango: RangoVia, escala: number): number {
  const [piso, porEscala, techo] = rango === 3 ? [4.5, 24, 13] : rango === 2 ? [3.2, 16, 10] : [1.6, 9, 6.5];
  return Math.min(techo, Math.max(piso, porEscala * escala));
}

/** El borde (casing) que separa la vía de lo que la rodea, a cada lado. */
export const BORDE_VIA_PX = 1;

// ---------- Nombres ----------

/** Clave para agrupar tramos de una misma vía: sin tildes, mayúsculas y espacios simples. */
export function claveDeVia(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Nombre legible: la cartografía del INEI lo trae en mayúsculas ("AV. NICOLAS AYLLON"). Los romanos siguen en mayúscula. */
export function nombreVia(nombre: string): string {
  // "Av. Los Alisos": tras la abreviatura del tipo de vía, la partícula abre el nombre propio y va en mayúscula.
  return nombreDistrito(nombre.replace(/\s+/g, " ").trim())
    .replace(/^(\S+\.\s+)(de|del|la|las|los|el|y)\b/, (_, tipo: string, p: string) => tipo + p.charAt(0).toUpperCase() + p.slice(1))
    .replace(/\b([ivxl]+)\b/gi, (m) => (/^[ivxl]+$/i.test(m) && m.length <= 4 ? m.toUpperCase() : m));
}

// ---------- Lista de vías principales (Z4) ----------

export type ViaAgregada = {
  clave: string;
  nombre: string;
  /** El rango mayor de sus tramos. */
  rango: RangoVia;
  /** Suma de sus tramos, en metros. */
  longitudM: number;
  tramos: number;
  caja: Caja;
};

export type GrupoVias = { rango: RangoVia; titulo: string; vias: ViaAgregada[] };

export const TITULO_RANGO: Record<RangoVia, string> = { 3: "Vías expresas", 2: "Avenidas", 1: "Jirones" };

/**
 * Cada vía una vez: los tramos con el mismo nombre se suman. Sin nombre no entra (no hay cómo nombrarla en la lista).
 * Grupos de mayor a menor jerarquía, y dentro de cada uno, de la más larga a la más corta.
 */
export function agruparVias(vias: readonly Pick<PiezaVia, "nombre" | "rango" | "longitudM" | "caja">[]): GrupoVias[] {
  const porClave = new Map<string, ViaAgregada & { cajas: Caja[]; nombres: Map<string, number> }>();
  for (const v of vias) {
    const clave = claveDeVia(v.nombre);
    if (!clave) continue;
    const previa = porClave.get(clave);
    if (previa) {
      previa.rango = Math.max(previa.rango, v.rango) as RangoVia;
      previa.longitudM += v.longitudM;
      previa.tramos += 1;
      previa.cajas.push(v.caja);
      previa.nombres.set(v.nombre, (previa.nombres.get(v.nombre) ?? 0) + v.longitudM);
    } else {
      porClave.set(clave, { clave, nombre: "", rango: v.rango, longitudM: v.longitudM, tramos: 1, caja: v.caja, cajas: [v.caja], nombres: new Map([[v.nombre, v.longitudM]]) });
    }
  }
  const grupos: GrupoVias[] = [];
  for (const rango of [3, 2, 1] as const) {
    const lista = [...porClave.values()]
      .filter((v) => v.rango === rango)
      .map(({ cajas, nombres, ...v }): ViaAgregada => {
        // El nombre que más metros cubre (un tramo con otra grafía no gana por ser el primero).
        const [crudo] = [...nombres.entries()].sort((a, b) => b[1] - a[1])[0];
        return { ...v, nombre: nombreVia(crudo), caja: unirCajas(cajas) ?? v.caja };
      })
      .sort((a, b) => b.longitudM - a.longitudM || a.nombre.localeCompare(b.nombre, "es"));
    if (lista.length) grupos.push({ rango, titulo: TITULO_RANGO[rango], vias: lista });
  }
  return grupos;
}

/**
 * Lo que de cada vía cae dentro del distrito: la geometría trae también los ejes de los vecinos (la caja ampliada un
 * 10 %), y la lista de la tarjeta es del distrito. Cuenta cada segmento cuyo punto medio cae dentro del contorno; la
 * longitud pasa a ser la de esos segmentos. Una avenida de borde cuenta en los dos distritos que separa (su punto medio
 * cae en uno u otro según el trazo), y la que sólo toca el distrito cuenta por lo que recorre en él.
 */
export function recortarAlDistrito<T extends Pick<PiezaVia, "anillos" | "longitudM">>(vias: readonly T[], dentro: (x: number, y: number) => boolean): T[] {
  const out: T[] = [];
  for (const v of vias) {
    let largo = 0;
    for (const l of v.anillos) {
      for (let i = 2; i < l.length - 1; i += 2) {
        if (dentro((l[i] + l[i - 2]) / 2, (l[i + 1] + l[i - 1]) / 2)) largo += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]);
      }
    }
    if (largo >= 1) out.push({ ...v, longitudM: Math.round(largo) });
  }
  return out;
}

/** "850 m", "1.2 km", "12 km" (es-PE usa punto decimal). */
export function longitudLegible(metros: number): string {
  if (metros < 1000) return `${Math.max(10, Math.round(metros / 10) * 10)} m`;
  const km = metros / 1000;
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

// ---------- Rótulos a lo largo de la vía (Z3) ----------

export type Punto = readonly [number, number];

export type CandidatoCalle = {
  clave: string;
  texto: string;
  rango: RangoVia;
  /** Longitud de la vía entera (todos sus tramos), en metros: desempata dentro del rango. */
  longitudM: number;
  /** Las líneas del tramo, ya en píxeles de pantalla. */
  lineas: readonly (readonly Punto[])[];
};

export type RotuloCalle = {
  clave: string;
  texto: string;
  rango: RangoVia;
  x: number;
  y: number;
  /** Radianes, siempre entre −π/2 y π/2: el texto nunca queda de cabeza. */
  angulo: number;
  w: number;
  h: number;
};

/** Alto del rótulo por rango, en píxeles. */
export const ALTO_ROTULO: Record<RangoVia, number> = { 3: 13, 2: 12, 1: 11 };

type Tramo = { x: number; y: number; angulo: number; largo: number };

/** Cuánto puede doblar una vía (radianes) sin dejar de contar como tramo recto para un rótulo. */
const DOBLEZ_MAX = 0.3;

/** Los tramos casi rectos de una línea, del más largo al más corto. */
export function tramosRectos(linea: readonly Punto[]): Tramo[] {
  const out: Tramo[] = [];
  let i = 0;
  while (i < linea.length - 1) {
    const [x0, y0] = linea[i];
    let j = i + 1;
    const dir = Math.atan2(linea[j][1] - y0, linea[j][0] - x0);
    while (j < linea.length - 1) {
      const d = Math.atan2(linea[j + 1][1] - linea[j][1], linea[j + 1][0] - linea[j][0]);
      let giro = Math.abs(d - dir);
      if (giro > Math.PI) giro = 2 * Math.PI - giro;
      if (giro > DOBLEZ_MAX) break;
      j++;
    }
    const [x1, y1] = linea[j];
    const largo = Math.hypot(x1 - x0, y1 - y0);
    if (largo > 0) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, angulo: derecho(Math.atan2(y1 - y0, x1 - x0)), largo });
    i = j;
  }
  return out.sort((a, b) => b.largo - a.largo);
}

/** Lleva un ángulo a (−π/2, π/2]: el nombre se lee de izquierda a derecha. */
export function derecho(angulo: number): number {
  let a = angulo;
  while (a > Math.PI / 2) a -= Math.PI;
  while (a <= -Math.PI / 2) a += Math.PI;
  return a;
}

type Rect = { x: number; y: number; w: number; h: number; angulo: number };

/** Si dos rectángulos girados se pisan (ejes separadores), con un margen alrededor de cada uno. */
export function sePisan(a: Rect, b: Rect, margen = 0): boolean {
  const ejes = [a.angulo, a.angulo + Math.PI / 2, b.angulo, b.angulo + Math.PI / 2];
  for (const t of ejes) {
    const ux = Math.cos(t), uy = Math.sin(t);
    const radio = (r: Rect) => (Math.abs(Math.cos(r.angulo - t)) * (r.w / 2 + margen)) + (Math.abs(Math.sin(r.angulo - t)) * (r.h / 2 + margen));
    const d = Math.abs((b.x - a.x) * ux + (b.y - a.y) * uy);
    if (d > radio(a) + radio(b)) return false;
  }
  return true;
}

export type OpcionesRotulos = {
  ancho: number;
  alto: number;
  /** Franja de pantalla donde no se rotula (la miga y los controles arriba, la leyenda y el zoom abajo). */
  reservaArriba?: number;
  reservaAbajo?: number;
  /** Cajas ya ocupadas en pantalla (otros rótulos del mapa). */
  ocupadas?: readonly { x: number; y: number; w: number; h: number }[];
  maximo?: number;
};

/**
 * Elige dónde va el nombre de cada vía: en el tramo recto más largo donde quepa entero, por orden de rango y longitud,
 * a lo sumo dos veces por vía (la segunda, lejos de la primera) y sin pisar otro nombre ni salir del recuadro.
 */
export function ubicarRotulosCalles(candidatos: readonly CandidatoCalle[], medir: (texto: string, rango: RangoVia) => number, o: OpcionesRotulos): RotuloCalle[] {
  const arriba = o.reservaArriba ?? 0, abajo = o.alto - (o.reservaAbajo ?? 0);
  const ordenados = [...candidatos].sort((a, b) => b.rango - a.rango || b.longitudM - a.longitudM);
  const puestos: RotuloCalle[] = [];
  const porClave = new Map<string, RotuloCalle[]>();
  const ocupadas: Rect[] = (o.ocupadas ?? []).map((c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h, angulo: 0 }));
  const maximo = o.maximo ?? 140;
  for (const c of ordenados) {
    if (puestos.length >= maximo) break;
    const previos = porClave.get(c.clave) ?? [];
    if (previos.length >= 2) continue;
    const w = medir(c.texto, c.rango), h = ALTO_ROTULO[c.rango];
    const tramos = c.lineas.flatMap(tramosRectos).sort((a, b) => b.largo - a.largo);
    for (const t of tramos) {
      // El nombre entero cabe en el tramo, con aire a los lados; si no, ninguno más corto sirve.
      if (t.largo < w + 14) break;
      const r: RotuloCalle = { clave: c.clave, texto: c.texto, rango: c.rango, x: t.x, y: t.y, angulo: t.angulo, w, h };
      const medioX = (Math.abs(Math.cos(r.angulo)) * w + Math.abs(Math.sin(r.angulo)) * h) / 2;
      const medioY = (Math.abs(Math.sin(r.angulo)) * w + Math.abs(Math.cos(r.angulo)) * h) / 2;
      if (r.x - medioX < 4 || r.x + medioX > o.ancho - 4 || r.y - medioY < arriba || r.y + medioY > abajo) continue;
      // La segunda vez, lejos de la primera: si no, se lee como dos calles.
      if (previos.some((p) => Math.hypot(p.x - r.x, p.y - r.y) < Math.max(220, w * 3))) continue;
      if (ocupadas.some((x) => sePisan(x, r, 3)) || puestos.some((p) => sePisan(p, r, p.clave === r.clave ? 2 : 5))) continue;
      puestos.push(r);
      porClave.set(c.clave, [...previos, r]);
      break;
    }
  }
  return puestos;
}
