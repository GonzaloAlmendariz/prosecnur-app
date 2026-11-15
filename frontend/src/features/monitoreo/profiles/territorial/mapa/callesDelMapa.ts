/**
 * Calles de los mapas SVG de Monitoreo territorial (checklist de zonas, M6 y M1): las vías de la geometría v2 de Hojas
 * de ruta (`/api/hojas-ruta/geometria`, ADR 0114 §9) dibujadas con la misma jerarquía y los mismos rótulos que la vista
 * de distrito del lienzo. La lógica de grosores y rótulos no se copia: se importa de `hojasRuta/mapa/lienzo/calles.ts`.
 *
 * La geometría viene en metros con un origen común (`proyectarLonLat`); los mapas de Monitoreo proyectan lon/lat al
 * `viewBox` con `buildTerritorialMapProjection`. Las dos son lineales en lon y en lat, así que metros → viewBox es una
 * transformación afín por eje: se deduce proyectando dos puntos y deja cada vía exactamente donde caería su lon/lat.
 */

import type { RangoVia } from "../../../../../api/hojasRuta";
import { anchoVia, BORDE_VIA_PX, candidatosCalles, claveDeVia, rangoVisible, ubicarRotulosCalles, type Punto } from "../../../../hojasRuta/mapa/lienzo/calles";
import { KX, KY, ORIGEN_LONLAT, type Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { seTocan, type PiezaManzana, type PiezasDistrito, type PiezaVia } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { atribucionCalles } from "../../../../hojasRuta/mapa/territorio/dibujoVistaDistrito";
import { ciudadDeUbigeo, LIMA } from "../../../../hojasRuta/mapa/territorio/ciudades";

// ---------- Metros ↔ viewBox ----------

/** viewBox = a + b · metros, por eje. */
export type Afin = { ax: number; bx: number; ay: number; by: number };

type Proyeccion = { project: (lon: number, lat: number) => { x: number; y: number } };

/** Inversa de `proyectarLonLat` (sin su redondeo al metro). */
export function metrosALonLat(x: number, y: number): { lon: number; lat: number } {
  return { lon: ORIGEN_LONLAT.lon + x / KX, lat: ORIGEN_LONLAT.lat - y / KY };
}

/** La transformación metros → viewBox de una proyección de Monitoreo. */
export function afinDeProyeccion(proyeccion: Proyeccion): Afin {
  const p0 = proyeccion.project(ORIGEN_LONLAT.lon, ORIGEN_LONLAT.lat);
  const uno = metrosALonLat(1000, 1000);
  const p1 = proyeccion.project(uno.lon, uno.lat);
  return { ax: p0.x, bx: (p1.x - p0.x) / 1000, ay: p0.y, by: (p1.y - p0.y) / 1000 };
}

export const metrosAVista = (a: Afin, x: number, y: number): [number, number] => [a.ax + a.bx * x, a.ay + a.by * y];

export function vistaAMetros(a: Afin, vx: number, vy: number): [number, number] {
  return [a.bx ? (vx - a.ax) / a.bx : 0, a.by ? (vy - a.ay) / a.by : 0];
}

/** Una caja del viewBox [x0, y0, x1, y1] en metros. */
export function cajaEnMetros(a: Afin, caja: Caja): Caja {
  const [x0, y0] = vistaAMetros(a, caja[0], caja[1]);
  const [x1, y1] = vistaAMetros(a, caja[2], caja[3]);
  return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
}

// ---------- Cobertura y atribución ----------

/** La app trae calles solo de Lima y Callao (ADR 0114 §9): fuera de ahí no se piden ni se atribuyen. */
export const cubreCalles = (ubigeo: string | null | undefined): boolean => Boolean(ubigeo) && ciudadDeUbigeo(String(ubigeo)) === LIMA;

/** "INEI 2017", "OpenStreetMap" u "Overture Maps" según la fuente que declaró el backend; "" si no se sabe. */
export function fuenteDeVias(fuente: string | null): string {
  return atribucionCalles(fuente).replace(/^Vías:\s*/, "");
}

/**
 * Las fuentes de las vías dibujadas, una vez cada una ("vías INEI 2017"). Vacío si no se dibujó ninguna vía: un mapa
 * sin calles no atribuye calles.
 */
export function atribucionDeVias(distritos: readonly Pick<PiezasDistrito, "fuenteCalles">[], hayVias: boolean): string {
  if (!hayVias) return "";
  const fuentes = [...new Set(distritos.map((d) => fuenteDeVias(d.fuenteCalles)).filter(Boolean))];
  return fuentes.length ? `vías ${fuentes.join(" y ")}` : "";
}

/** El GPS lo reporta el equipo desde la plataforma de captura, sea cual sea: no se nombra una en particular. */
export const FUENTE_GPS = "GPS reportado en campo";

// ---------- Capa de calles ----------

export type CapaDeCalles = {
  /** Las manzanas tenues del fondo, en un solo trazado del viewBox. */
  manzanas: string;
  /** Un trazado por rango, del viewBox. */
  vias: Record<RangoVia, string>;
  /** Las vías dibujadas, en metros: de aquí salen los rótulos. */
  piezas: PiezaVia[];
  longitudPorClave: Map<string, number>;
};

export const CAPA_VACIA: CapaDeCalles = { manzanas: "", vias: { 1: "", 2: "", 3: "" }, piezas: [], longitudPorClave: new Map() };

function trazado(a: Afin, anillos: readonly number[][], cerrar: boolean): string {
  let d = "";
  for (const r of anillos) {
    for (let i = 0; i < r.length - 1; i += 2) {
      const [x, y] = metrosAVista(a, r[i], r[i + 1]);
      d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    if (cerrar) d += "Z";
  }
  return d;
}

/**
 * Lo que se dibuja de los distritos cargados dentro de `recorte` (caja del viewBox; lo que la vista puede llegar a
 * mostrar). Cada distrito trae también las vías de sus vecinos, así que un tramo se dibuja una vez por id. Sin
 * `conManzanas` (mapas de varios distritos enteros) van solo las vías.
 */
export function construirCapaDeCalles(distritos: readonly PiezasDistrito[], a: Afin, recorte: Caja, conManzanas = true): CapaDeCalles {
  if (!distritos.length) return CAPA_VACIA;
  const caja = cajaEnMetros(a, recorte);
  const vistasVia = new Set<string>();
  const vistasManzana = new Set<string>();
  const piezas: PiezaVia[] = [];
  const manzanas: PiezaManzana[] = [];
  for (const d of distritos) {
    for (const v of d.vias) {
      if (vistasVia.has(v.id) || !seTocan(v.caja, caja)) continue;
      vistasVia.add(v.id);
      piezas.push(v);
    }
    if (!conManzanas) continue;
    for (const m of d.manzanas) {
      if (vistasManzana.has(m.id) || !seTocan(m.caja, caja)) continue;
      vistasManzana.add(m.id);
      manzanas.push(m);
    }
  }
  const longitudPorClave = new Map<string, number>();
  for (const v of piezas) {
    const clave = claveDeVia(v.nombre);
    if (clave) longitudPorClave.set(clave, (longitudPorClave.get(clave) ?? 0) + v.longitudM);
  }
  const vias = { 1: "", 2: "", 3: "" } as Record<RangoVia, string>;
  for (const v of piezas) vias[v.rango] += trazado(a, v.anillos, false);
  return { manzanas: manzanas.map((m) => trazado(a, m.anillos, true)).join(""), vias, piezas, longitudPorClave };
}

// ---------- Escala de pantalla ----------

export type VistaSvg = { x: number; y: number; ancho: number; alto: number };

/**
 * Lo que el SVG muestra de verdad con `preserveAspectRatio="xMidYMid meet"`: la vista centrada y, en el eje holgado,
 * algo más. `upp` son unidades del viewBox por píxel.
 */
export function marcoDePantalla(vista: VistaSvg, tamano: { ancho: number; alto: number }) {
  const upp = tamano.ancho > 0 && tamano.alto > 0 ? Math.max(vista.ancho / tamano.ancho, vista.alto / tamano.alto) : 1;
  const ancho = tamano.ancho > 0 ? tamano.ancho : vista.ancho / upp;
  const alto = tamano.alto > 0 ? tamano.alto : vista.alto / upp;
  const x0 = vista.x + vista.ancho / 2 - (ancho * upp) / 2;
  const y0 = vista.y + vista.alto / 2 - (alto * upp) / 2;
  return { upp, ancho, alto, x0, y0 };
}

/** Píxeles de pantalla por metro: decide qué rangos se ven y con qué grosor. */
export const escalaDePantalla = (a: Afin, upp: number) => (Math.abs(a.bx) + Math.abs(a.by)) / 2 / upp;

/** Grosor de relleno y de borde de cada rango visible, en unidades del viewBox. */
export function grosores(escala: number, upp: number): { rango: RangoVia; relleno: number; borde: number }[] {
  return ([1, 2, 3] as const)
    .filter((rango) => rangoVisible(rango, escala))
    .map((rango) => {
      const ancho = anchoVia(rango, escala);
      return { rango, relleno: ancho * upp, borde: (ancho + 2 * BORDE_VIA_PX) * upp };
    });
}

// ---------- Rótulos ----------

/** Cuerpo y peso de letra por rango, los del lienzo de Hojas de ruta. */
export const LETRA_VIA: Record<RangoVia, { peso: number; px: number }> = { 3: { peso: 650, px: 11.5 }, 2: { peso: 600, px: 11 }, 1: { peso: 500, px: 10 } };

export type RotuloEnVista = {
  clave: string;
  texto: string;
  rango: RangoVia;
  x: number;
  y: number;
  /** Grados, para `rotate()`. */
  grados: number;
  /** Cuerpo de letra en unidades del viewBox. */
  cuerpo: number;
  /** Trazo del viewBox sobre el que va el nombre cuando sigue la curva. */
  curva?: string;
};

export type CajaPx = { x: number; y: number; w: number; h: number };

/**
 * Dónde va el nombre de cada vía en la vista actual, sin chocar entre sí ni con `ocupadas` (puntos y rótulos propios
 * del mapa, en píxeles de pantalla). Devuelve las posiciones ya en el viewBox.
 */
export function rotulosEnVista(
  capa: CapaDeCalles,
  a: Afin,
  vista: VistaSvg,
  tamano: { ancho: number; alto: number },
  medir: (texto: string, rango: RangoVia) => number,
  ocupadas: readonly CajaPx[] = [],
): RotuloEnVista[] {
  if (!capa.piezas.length) return [];
  const m = marcoDePantalla(vista, tamano);
  const escala = escalaDePantalla(a, m.upp);
  const cajaVista = cajaEnMetros(a, [m.x0, m.y0, m.x0 + m.ancho * m.upp, m.y0 + m.alto * m.upp]);
  const aPantalla = (x: number, y: number): Punto => {
    const [vx, vy] = metrosAVista(a, x, y);
    return [(vx - m.x0) / m.upp, (vy - m.y0) / m.upp];
  };
  const candidatos = candidatosCalles(capa.piezas, escala, cajaVista, aPantalla, capa.longitudPorClave);
  const puestos = ubicarRotulosCalles(candidatos, medir, { ancho: m.ancho, alto: m.alto, ocupadas, maximo: 60 });
  const aVista = (p: Punto): [number, number] => [m.x0 + p[0] * m.upp, m.y0 + p[1] * m.upp];
  return puestos.map((r) => {
    const [x, y] = aVista([r.x, r.y]);
    return {
      clave: r.clave,
      texto: r.texto,
      rango: r.rango,
      x,
      y,
      grados: (r.angulo * 180) / Math.PI,
      cuerpo: LETRA_VIA[r.rango].px * r.cuerpo * m.upp,
      curva: r.curva
        ? r.curva.trazo.map((p, i) => {
          const [vx, vy] = aVista(p);
          return `${i ? "L" : "M"}${vx.toFixed(2)} ${vy.toFixed(2)}`;
        }).join("")
        : undefined,
    };
  });
}

/** Ancho aproximado de un texto cuando no hay canvas para medirlo (tests, SSR): media de la fuente del sistema. */
export function anchoAproximado(texto: string, rango: RangoVia): number {
  return texto.length * LETRA_VIA[rango].px * 0.56;
}
