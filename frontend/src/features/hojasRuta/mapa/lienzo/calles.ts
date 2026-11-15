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
import { seTocan, unirCajas, type PiezaVia } from "./piezas";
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

/**
 * La caja de lo que una vía recorre dentro del distrito, con el mismo criterio de `recortarAlDistrito` (cada segmento
 * cuyo punto medio cae dentro): encuadrar una vía de la lista no debe abrir la parte que recorre por los vecinos.
 * null si ningún segmento cae dentro.
 */
export function cajaDentroDelDistrito(vias: readonly Pick<PiezaVia, "nombre" | "anillos">[], clave: string, dentro: (x: number, y: number) => boolean): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of vias) {
    if (claveDeVia(v.nombre) !== clave) continue;
    for (const l of v.anillos) {
      for (let i = 2; i < l.length - 1; i += 2) {
        if (!dentro((l[i] + l[i - 2]) / 2, (l[i + 1] + l[i - 1]) / 2)) continue;
        x0 = Math.min(x0, l[i - 2], l[i]);
        x1 = Math.max(x1, l[i - 2], l[i]);
        y0 = Math.min(y0, l[i - 1], l[i + 1]);
        y1 = Math.max(y1, l[i - 1], l[i + 1]);
      }
    }
  }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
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
  /** Fracción del tramo que cae dentro del distrito abierto (Z15 b); sin dato cuenta como propio. */
  dentro?: number;
};

/**
 * Qué fracción de cada tramo cae dentro del distrito, con el criterio de `recortarAlDistrito` (el punto medio de cada
 * segmento). Se calcula una vez por distrito: los rótulos de las vías propias van antes que los de los vecinos.
 */
export function fraccionesDentro<T extends Pick<PiezaVia, "anillos">>(vias: readonly T[], dentro: (x: number, y: number) => boolean): Map<T, number> {
  const out = new Map<T, number>();
  for (const v of vias) {
    let total = 0, adentro = 0;
    for (const l of v.anillos) {
      for (let i = 2; i < l.length - 1; i += 2) {
        const largo = Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]);
        total += largo;
        if (dentro((l[i] + l[i - 2]) / 2, (l[i + 1] + l[i - 1]) / 2)) adentro += largo;
      }
    }
    out.set(v, total > 0 ? adentro / total : 0);
  }
  return out;
}


/**
 * Los candidatos a rótulo de la vista: las vías con nombre que se dibujan a esta escala y tocan la pantalla, con sus
 * líneas ya en píxeles. Una vía cuyo conjunto de tramos no llega a 40 px en pantalla no tiene dónde llevar su nombre;
 * se mide la vía entera, no cada tramo, porque de lejos cada cuadra mide unos pocos píxeles.
 */
export function candidatosCalles(
  vias: readonly Pick<PiezaVia, "nombre" | "rango" | "longitudM" | "anillos" | "caja">[],
  escala: number,
  vista: Caja,
  aPantalla: (x: number, y: number) => Punto,
  longitudPorClave: ReadonlyMap<string, number>,
  fracciones?: ReadonlyMap<unknown, number>,
): CandidatoCalle[] {
  const porClave = new Map<string, { cajas: Caja[]; candidatos: CandidatoCalle[] }>();
  for (const v of vias) {
    if (!v.nombre || (v.rango === 1 && escala < ESCALA_ROTULO_JIRONES) || !rangoVisible(v.rango, escala) || !seTocan(v.caja, vista)) continue;
    const clave = claveDeVia(v.nombre);
    if (!clave) continue;
    const c: CandidatoCalle = {
      clave,
      texto: nombreVia(v.nombre),
      rango: v.rango,
      longitudM: longitudPorClave.get(clave) ?? v.longitudM,
      lineas: v.anillos.map((l) => {
        const pts: Punto[] = [];
        for (let i = 0; i < l.length - 1; i += 2) pts.push(aPantalla(l[i], l[i + 1]));
        return pts;
      }),
      dentro: fracciones?.get(v),
    };
    const previa = porClave.get(clave);
    if (previa) {
      previa.cajas.push(v.caja);
      previa.candidatos.push(c);
    } else porClave.set(clave, { cajas: [v.caja], candidatos: [c] });
  }
  const out: CandidatoCalle[] = [];
  for (const { cajas, candidatos } of porClave.values()) {
    const caja = unirCajas(cajas);
    if (caja && Math.max(caja[2] - caja[0], caja[3] - caja[1]) * escala >= 40) out.push(...candidatos);
  }
  return out;
}

/** Largo de una polilínea en píxeles de pantalla. */
function largoEnPantalla(l: readonly Punto[]): number {
  let t = 0;
  for (let i = 1; i < l.length; i++) t += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  return t;
}

/** Rectángulo girado alrededor de su centro (x, y). */
export type Rect = { x: number; y: number; w: number; h: number; angulo: number };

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
  /** Fracción del cuerpo de letra de su rango: 1, o menos cuando el nombre sólo cabe achicado. */
  cuerpo: number;
  /** Vía de un distrito vecino (Z15 b): va después de las propias y se pinta atenuada. */
  ajena?: true;
  /**
   * Sólo en un nombre que sigue la curva de la vía: el trazo suavizado donde va, en el sentido de lectura, y las cajas
   * que ocupan sus letras (una por tramo del alto del rótulo), que son las que cuentan para los choques.
   */
  curva?: { trazo: Punto[]; piezas: Rect[] };
};

/** Alto del rótulo por rango, en píxeles. */
export const ALTO_ROTULO: Record<RangoVia, number> = { 3: 13, 2: 12, 1: 11 };

/**
 * Cuerpos que se prueban, del entero al mínimo, cuando el nombre no cabe: sólo en avenidas y vías expresas, que son las
 * que orientan al abrir un distrito grande. El mínimo deja la letra de una avenida en unos 9 px, que todavía se lee.
 */
const CUERPOS: readonly number[] = [1, 0.9, 0.82];
export const CUERPO_MINIMO = CUERPOS[CUERPOS.length - 1];

/** Aire a cada lado del nombre dentro del tramo, en píxeles. */
const AIRE_PX = 7;

/**
 * Aire mínimo entre los nombres de dos calles distintas, en píxeles. Cuando un nombre sólo entra corriendo a los que
 * lo tapan en un cruce (28 de Julio entre José Larco y el Paseo de la República, en Miraflores a 1366), los nombres
 * de ese cruce quedan a 6 px en vez de 10 (el aire se suma a cada caja): siguen sin tocarse, y sin ese rescate una
 * de las tres avenidas se quedaba sin nombre.
 */
const AIRE_ENTRE_NOMBRES = 5;
const AIRE_EN_CRUCE = 3;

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

/**
 * Une en polilíneas los tramos de una misma vía que se tocan por sus extremos (a menos de `tol` píxeles), en cualquier
 * sentido. El INEI entrega cada avenida partida por cuadras y con pequeños huecos en los cruces; vista de lejos, cada
 * tramo mide pocos píxeles y sólo la avenida encadenada tiene largo para su nombre. En una bifurcación sigue el tramo
 * que mejor continúa la dirección.
 */
export function encadenarLineas(lineas: readonly (readonly Punto[])[], tol = 3): Punto[][] {
  const vivas = lineas.filter((l) => l.length >= 2);
  const usada = new Array<boolean>(vivas.length).fill(false);
  const celda = (x: number, y: number) => `${Math.floor(x / tol)}|${Math.floor(y / tol)}`;
  const indice = new Map<string, number[]>();
  vivas.forEach((l, i) => {
    for (const p of [l[0], l[l.length - 1]]) {
      const k = celda(p[0], p[1]);
      const lista = indice.get(k);
      if (lista) lista.push(i);
      else indice.set(k, [i]);
    }
  });
  // El tramo libre que sigue a `cola` viniendo desde `previo`, ya orientado para empalmar.
  const siguiente = (previo: Punto, cola: Punto): Punto[] | null => {
    const cx = Math.floor(cola[0] / tol), cy = Math.floor(cola[1] / tol);
    const dir = Math.atan2(cola[1] - previo[1], cola[0] - previo[0]);
    let mejor: { i: number; pts: Punto[]; giro: number } | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const i of indice.get(`${cx + dx}|${cy + dy}`) ?? []) {
          if (usada[i]) continue;
          const l = vivas[i];
          const a = l[0], b = l[l.length - 1];
          const pts = Math.hypot(a[0] - cola[0], a[1] - cola[1]) <= tol ? [...l] : Math.hypot(b[0] - cola[0], b[1] - cola[1]) <= tol ? [...l].reverse() : null;
          if (!pts) continue;
          let giro = Math.abs(Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) - dir);
          if (giro > Math.PI) giro = 2 * Math.PI - giro;
          if (!mejor || giro < mejor.giro) mejor = { i, pts, giro };
        }
      }
    }
    if (!mejor) return null;
    usada[mejor.i] = true;
    return mejor.pts;
  };
  const cadenas: Punto[][] = [];
  for (let i = 0; i < vivas.length; i++) {
    if (usada[i]) continue;
    usada[i] = true;
    let cadena: Punto[] = [...vivas[i]];
    for (let lado = 0; lado < 2; lado++) {
      for (;;) {
        const mas = siguiente(cadena[cadena.length - 2], cadena[cadena.length - 1]);
        if (!mas) break;
        cadena = cadena.concat(mas.slice(1));
      }
      cadena.reverse();
    }
    cadenas.push(cadena);
  }
  return cadenas;
}

/**
 * Los tramos casi rectos de una polilínea, del más largo al más corto: cada uno se extiende mientras el trazo no se
 * aparte de su cuerda más de `tolerancia` píxeles. Una avenida que curva despacio sigue siendo un tramo; el nombre va
 * sobre la cuerda, en su punto medio y con su ángulo, igual que en un tramo recto.
 */
export function tramosCasiRectos(linea: readonly Punto[], tolerancia: number): Tramo[] {
  const out: Tramo[] = [];
  const desvio = (i: number, j: number) => {
    const [x0, y0] = linea[i], [x1, y1] = linea[j];
    const cuerda = Math.hypot(x1 - x0, y1 - y0);
    if (cuerda === 0) return Infinity;
    const ux = (x1 - x0) / cuerda, uy = (y1 - y0) / cuerda;
    let max = 0;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = linea[k];
      // Un punto que vuelve atrás (la vía da la vuelta) tampoco es tramo recto, aunque quede cerca de la cuerda.
      const t = (px - x0) * ux + (py - y0) * uy;
      if (t < -tolerancia || t > cuerda + tolerancia) return Infinity;
      max = Math.max(max, Math.abs((px - x0) * uy - (py - y0) * ux));
      if (max > tolerancia) return max;
    }
    return max;
  };
  let i = 0;
  while (i < linea.length - 1) {
    let j = i + 1;
    while (j < linea.length - 1 && desvio(i, j + 1) <= tolerancia) j++;
    const [x0, y0] = linea[i], [x1, y1] = linea[j];
    const largo = Math.hypot(x1 - x0, y1 - y0);
    if (largo > 0) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, angulo: derecho(Math.atan2(y1 - y0, x1 - x0)), largo });
    i = j;
  }
  return out.sort((a, b) => b.largo - a.largo);
}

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

// ---------- Nombres que siguen la curva (Z7) ----------

/** Paso del remuestreo de una vía para seguirla con el nombre, en píxeles. */
const PASO_CURVA = 3;
/** Cuánto puede girar la vía a lo largo del nombre entero (radianes, unos 50°) y en el alto de una letra (unos 20°). */
const GIRO_TOTAL_MAX = 0.9;
const GIRO_LOCAL_MAX = 0.35;

/**
 * La polilínea cada `paso` píxeles y promediada con sus vecinos (unos 18 px a cada lado, dos pasadas): sin el serrucho
 * de las cuadras ni los quiebres de los cruces, las letras no saltan. El nombre se aparta del eje unos pocos píxeles.
 */
export function suavizar(linea: readonly Punto[], paso = PASO_CURVA, radio = 6, pasadas = 2): Punto[] {
  if (linea.length < 2) return [...linea];
  let pts: Punto[] = [linea[0]];
  for (let i = 1; i < linea.length; i++) {
    const [ax, ay] = linea[i - 1], [bx, by] = linea[i];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / paso);
    for (let k = 1; k <= n; k++) pts.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  for (let q = 0; q < pasadas; q++) {
    const previo = pts;
    pts = previo.map((p, i) => {
      const r = Math.min(radio, i, previo.length - 1 - i);
      if (r === 0) return p;
      let x = 0, y = 0;
      for (let k = i - r; k <= i + r; k++) {
        x += previo[k][0];
        y += previo[k][1];
      }
      return [x / (2 * r + 1), y / (2 * r + 1)] as Punto;
    });
  }
  return pts;
}

export type VentanaCurva = { x: number; y: number; trazo: Punto[]; giro: number };

/**
 * Dónde puede ir un nombre de `largo` píxeles siguiendo la curva de una vía ya suavizada: ventanas donde la dirección
 * de la vía no se aparta de la de su cuerda más de `GIRO_TOTAL_MAX / 2` ni cambia más de `GIRO_LOCAL_MAX` en el alto de
 * una letra. La dirección se mide en un tramo del alto del rótulo, no punto a punto, para que el ruido no cuente como
 * giro. El trazo sale orientado para leerse de izquierda a derecha. Primero las que menos giran y, entre ellas, las
 * más cercanas a la mitad de la vía.
 */
export function ventanasCurvas(linea: readonly Punto[], largo: number, alto: number): VentanaCurva[] {
  const n = linea.length;
  if (n < 3) return [];
  const s: number[] = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(linea[i][0] - linea[i - 1][0], linea[i][1] - linea[i - 1][1]));
  const total = s[n - 1];
  if (total < largo) return [];
  const giroEntre = (a: number, b: number) => {
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  };
  const m = Math.max(1, Math.round(alto / 2 / PASO_CURVA));
  const tangente = linea.map((_, k) => {
    const a = linea[Math.max(0, k - m)], b = linea[Math.min(n - 1, k + m)];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  const out: (VentanaCurva & { centro: number })[] = [];
  let j = 0;
  for (let i = 0; i < n - 1; i += 2) {
    if (j < i) j = i;
    while (j < n - 1 && s[j] - s[i] < largo) j++;
    if (s[j] - s[i] < largo) break;
    const [x0, y0] = linea[i], [x1, y1] = linea[j];
    // Un nombre que sigue la vía no puede volver sobre sí mismo: la cuerda mide casi lo mismo que el trazo.
    if (Math.hypot(x1 - x0, y1 - y0) < largo * 0.8) continue;
    const cuerda = Math.atan2(y1 - y0, x1 - x0);
    let giro = 0, local = 0;
    for (let k = i; k <= j && giro <= GIRO_TOTAL_MAX / 2 && local <= GIRO_LOCAL_MAX; k++) {
      giro = Math.max(giro, giroEntre(cuerda, tangente[k]));
      if (k + 2 * m <= j) local = Math.max(local, giroEntre(tangente[k], tangente[k + 2 * m]));
    }
    if (giro > GIRO_TOTAL_MAX / 2 || local > GIRO_LOCAL_MAX) continue;
    const trazo = linea.slice(i, j + 1);
    if (Math.abs(derecho(cuerda) - cuerda) > 1e-9) trazo.reverse();
    const medio = trazo[Math.floor(trazo.length / 2)];
    out.push({ x: medio[0], y: medio[1], trazo, giro, centro: Math.abs((s[i] + s[j]) / 2 - total / 2) });
  }
  return out.sort((a, b) => Math.round(a.giro * 10) - Math.round(b.giro * 10) || a.centro - b.centro);
}

/** Las cajas que ocupa un nombre de ancho `w` centrado sobre un trazo: una cada `h` píxeles, giradas con la vía. */
export function piezasDeTrazo(trazo: readonly Punto[], w: number, h: number): Rect[] {
  const s: number[] = [0];
  for (let i = 1; i < trazo.length; i++) s.push(s[i - 1] + Math.hypot(trazo[i][0] - trazo[i - 1][0], trazo[i][1] - trazo[i - 1][1]));
  const inicio = (s[s.length - 1] - w) / 2;
  const out: Rect[] = [];
  const n = Math.max(1, Math.ceil(w / h));
  const paso = w / n;
  let k = 1;
  for (let q = 0; q < n; q++) {
    const objetivo = inicio + paso * (q + 0.5);
    while (k < trazo.length - 1 && s[k] < objetivo) k++;
    const [ax, ay] = trazo[k - 1], [bx, by] = trazo[k];
    const f = s[k] > s[k - 1] ? (objetivo - s[k - 1]) / (s[k] - s[k - 1]) : 0;
    out.push({ x: ax + (bx - ax) * f, y: ay + (by - ay) * f, w: paso, h, angulo: Math.atan2(by - ay, bx - ax) });
  }
  return out;
}

/**
 * Puntos a lo largo de un tramo donde probar un nombre corrido, del centro hacia afuera, a `paso` píxeles y, al final,
 * en los dos extremos exactos que deja la holgura (sin ellos el último punto quedaba hasta un paso antes del borde).
 */
export function desplazamientos(holgura: number, paso: number, conCentro: boolean): number[] {
  const out: number[] = conCentro ? [0] : [];
  if (holgura <= 0) return out;
  for (let k = 1; k * paso <= holgura; k++) out.push(k * paso, -k * paso);
  if (holgura - Math.floor(holgura / paso) * paso > 0.5) out.push(holgura, -holgura);
  return out;
}

/** Dos rótulos rectos se cruzan (no corren paralelos) si sus ángulos difieren en más de 20 grados. */
const seCruzan = (a: number, b: number) => {
  const d = Math.abs(derecho(a) - derecho(b)) % Math.PI;
  return Math.min(d, Math.PI - d) > Math.PI / 9;
};

export type OpcionesRotulos = {
  ancho: number;
  alto: number;
  /** Franja de pantalla donde no se rotula (la miga y los controles arriba, la leyenda y el zoom abajo). */
  reservaArriba?: number;
  reservaAbajo?: number;
  /** Cajas ya ocupadas en pantalla (otros rótulos del mapa). */
  ocupadas?: readonly { x: number; y: number; w: number; h: number }[];
  maximo?: number;
  /** Distancia (px) a la que dos extremos de la misma vía se consideran unidos. */
  tolEmpalme?: number;
};

/**
 * Elige dónde va el nombre de cada vía: los tramos con el mismo nombre se encadenan y el nombre va en el tramo casi
 * recto más largo donde quepa entero, por orden de rango y longitud, a lo sumo dos veces por vía (la segunda, lejos de la
 * primera) y sin pisar otro nombre ni salir del recuadro. Si una avenida o vía expresa no cabe con su cuerpo, se prueba
 * achicada hasta `CUERPO_MINIMO`.
 */
export function ubicarRotulosCalles(candidatos: readonly CandidatoCalle[], medir: (texto: string, rango: RangoVia) => number, o: OpcionesRotulos): RotuloCalle[] {
  const arriba = o.reservaArriba ?? 0, abajo = o.alto - (o.reservaAbajo ?? 0);
  // Una vía, un candidato: sus tramos sueltos se juntan antes de buscar dónde cabe el nombre.
  const porVia = new Map<string, { clave: string; texto: string; rango: RangoVia; longitudM: number; lineas: (readonly Punto[])[]; peso: number; adentro: number }>();
  for (const c of candidatos) {
    const previa = porVia.get(c.clave);
    const peso = c.lineas.reduce((a, l) => a + largoEnPantalla(l), 0);
    const dentro = c.dentro ?? 1;
    if (previa) {
      previa.rango = Math.max(previa.rango, c.rango) as RangoVia;
      previa.longitudM = Math.max(previa.longitudM, c.longitudM);
      previa.lineas.push(...c.lineas);
      previa.peso += peso;
      previa.adentro += peso * dentro;
    } else {
      porVia.set(c.clave, { clave: c.clave, texto: c.texto, rango: c.rango, longitudM: c.longitudM, lineas: [...c.lineas], peso, adentro: peso * dentro });
    }
  }
  // Z15 b: las vías del distrito abierto se rotulan antes que las de los vecinos (en Comas, Túpac Amaru y Revolución
  // ocupaban el lugar de las propias); dentro de cada grupo, por rango y longitud.
  const esPropia = (v: { peso: number; adentro: number }) => (v.peso > 0 ? v.adentro / v.peso >= 0.5 : true);
  const ordenados = [...porVia.values()].sort((a, b) => Number(esPropia(b)) - Number(esPropia(a)) || b.rango - a.rango || b.longitudM - a.longitudM);
  const puestos: RotuloCalle[] = [];
  /** El tramo recto de cada nombre ya puesto: por él se puede correr para dejar pasar a otro (Z15 a). */
  const tramoDe = new Map<RotuloCalle, { t: Tramo; holgura: number; paso: number }>();
  const ocupadas: Rect[] = (o.ocupadas ?? []).map((c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h, angulo: 0 }));
  const maximo = o.maximo ?? 140;
  const dentro = (r: Rect, margen: number) => {
    const medioX = (Math.abs(Math.cos(r.angulo)) * r.w + Math.abs(Math.sin(r.angulo)) * r.h) / 2 + margen;
    const medioY = (Math.abs(Math.sin(r.angulo)) * r.w + Math.abs(Math.cos(r.angulo)) * r.h) / 2;
    return r.x - medioX >= 4 && r.x + medioX <= o.ancho - 4 && r.y - medioY >= arriba && r.y + medioY <= abajo;
  };
  const piezas = (r: RotuloCalle): readonly Rect[] => r.curva?.piezas ?? [r];
  /** El aire entre nombres de calles distintas; en el rescate de un cruce baja a `AIRE_EN_CRUCE` (sin pisarse). */
  const pisadasDe = (r: RotuloCalle, aire = AIRE_ENTRE_NOMBRES) => {
    const propias = piezas(r);
    return puestos.filter((p) => propias.some((a) => piezas(p).some((b) => sePisan(b, a, p.clave === r.clave ? 2 : aire))));
  };
  /**
   * Z15 a: el nombre `r` choca con uno o dos nombres ya puestos que se pueden correr: de otra vía, de rango menor o
   * igual, rectos (con su tramo anotado). Si al quitarlos `r` cabe, cada uno se corre por su propio tramo, de a uno, a
   * un punto donde no pise nada (tampoco a `r` ni al otro ya corrido). Devuelve si lo logró; si no, todo queda como
   * estaba. Con dos (28 de Julio en Miraflores, entre José Larco y el Paseo de la República) el tramo de `r` es corto y
   * no tiene otro punto libre: correr a los vecinos es la única forma de nombrarla.
   */
  const correrLosQueEstorban = (r: RotuloCalle, previos: readonly RotuloCalle[]): boolean => {
    const estorban = pisadasDe(r);
    const movibles = estorban.every((b) => b.clave !== r.clave && b.rango <= r.rango && tramoDe.has(b));
    if (!estorban.length || estorban.length > 2 || !movibles) return false;
    const lugares = estorban.map((b) => puestos.indexOf(b));
    const reponer = () => {
      for (const b of estorban) {
        const k = puestos.indexOf(b);
        if (k >= 0) puestos.splice(k, 1);
      }
      lugares.map((k, n) => [k, n] as const).sort((x, y) => x[0] - y[0]).forEach(([k, n]) => puestos.splice(k, 0, estorban[n]));
    };
    for (const b of estorban) puestos.splice(puestos.indexOf(b), 1);
    if (cabe(r, previos, AIRE_EN_CRUCE) !== "si") {
      reponer();
      return false;
    }
    puestos.push(r);
    const corridos: [RotuloCalle, RotuloCalle][] = [];
    for (const b of estorban) {
      const info = tramoDe.get(b)!;
      const deB = puestos.filter((p) => p.clave === b.clave);
      let puesto: RotuloCalle | null = null;
      // Primero con su cuerpo; si no hay punto libre y es avenida o vía expresa, achicado hasta el mínimo, que deja
      // más holgura en el mismo tramo (José Larco sube lo justo para dejar pasar a 28 de Julio).
      for (const cuerpo of b.rango >= 2 ? CUERPOS.filter((x) => x <= b.cuerpo) : [b.cuerpo]) {
        const w = (b.w * cuerpo) / b.cuerpo, h = ALTO_ROTULO[b.rango] * cuerpo;
        const holgura = (info.t.largo - w - 2 * AIRE_PX) / 2;
        for (const d of desplazamientos(holgura, info.paso, cuerpo < b.cuerpo)) {
          const b2: RotuloCalle = { ...b, w, h, cuerpo, x: info.t.x + Math.cos(info.t.angulo) * d, y: info.t.y + Math.sin(info.t.angulo) * d };
          if (cabe(b2, deB, AIRE_EN_CRUCE) !== "si") continue;
          puesto = b2;
          break;
        }
        if (puesto) break;
      }
      if (!puesto) {
        for (const [, b2] of corridos) puestos.splice(puestos.indexOf(b2), 1);
        puestos.splice(puestos.indexOf(r), 1);
        reponer();
        return false;
      }
      puestos.push(puesto);
      corridos.push([b, puesto]);
    }
    // Cada corrido vuelve al lugar de su original en el orden de pintado; `r` lo pone quien llama.
    for (const [, b2] of corridos) puestos.splice(puestos.indexOf(b2), 1);
    puestos.splice(puestos.indexOf(r), 1);
    lugares.map((k, n) => [k, n] as const).sort((x, y) => x[0] - y[0]).forEach(([k, n]) => {
      const [b, b2] = corridos[n];
      puestos.splice(k, 0, b2);
      tramoDe.set(b2, tramoDe.get(b)!);
      tramoDe.delete(b);
    });
    return true;
  };
  /**
   * Si el rótulo cabe y, si no, por qué: fuera del recuadro, cerca de su otro nombre, sobre una caja ocupada, sobre el
   * nombre de una vía que la cruza y que no tiene menor rango ("cruce") o sobre otra calle.
   */
  const cabe = (r: RotuloCalle, previos: readonly RotuloCalle[], aire = AIRE_ENTRE_NOMBRES): "si" | "fuera" | "cerca" | "ocupada" | "cruce" | "calle" => {
    const propias = piezas(r);
    if (!propias.every((x) => dentro(x, 0))) return "fuera";
    // La segunda vez, lejos de la primera: si no, se lee como dos calles.
    if (previos.some((p) => Math.hypot(p.x - r.x, p.y - r.y) < Math.max(220, r.w * 3))) return "cerca";
    if (propias.some((a) => ocupadas.some((x) => sePisan(x, a, 3)))) return "ocupada";
    const pisadas = pisadasDe(r, aire);
    if (!pisadas.length) return "si";
    return pisadas.every((p) => p.clave !== r.clave && p.rango >= r.rango && seCruzan(p.angulo, r.angulo)) ? "cruce" : "calle";
  };
  for (const c of ordenados) {
    if (puestos.length >= maximo) break;
    const cadenas = encadenarLineas(c.lineas, o.tolEmpalme ?? 3);
    let suaves: Punto[][] | null = null;
    const base = medir(c.texto, c.rango);
    const previos: RotuloCalle[] = [];
    const ajena = !esPropia(c);
    const poner = (r: RotuloCalle, aire = AIRE_ENTRE_NOMBRES) => {
      if (previos.length >= 2 || puestos.length >= maximo) return "lleno";
      const veredicto = cabe(r, previos, aire);
      if (veredicto !== "si") return veredicto;
      const puesto: RotuloCalle = ajena ? { ...r, ajena: true } : r;
      puestos.push(puesto);
      previos.push(puesto);
      return "si";
    };
    for (const cuerpo of c.rango >= 2 ? CUERPOS : CUERPOS.slice(0, 1)) {
      const w = base * cuerpo, h = ALTO_ROTULO[c.rango] * cuerpo;
      const largo = w + 2 * AIRE_PX;
      // Recto si se puede: el trazo no se aparta de la línea del nombre más de poco más de un cuarto de su alto.
      const tramos = cadenas.flatMap((l) => tramosCasiRectos(l, Math.max(2, h * 0.3))).sort((a, b) => b.largo - a.largo);
      let hayRecto = false;
      for (const t of tramos) {
        // El nombre entero cabe en el tramo, con aire a los lados; si no, ninguno más corto sirve.
        if (t.largo < largo) break;
        hayRecto = true;
        const rotulo = (d: number): RotuloCalle => ({ clave: c.clave, texto: c.texto, rango: c.rango, x: t.x + Math.cos(t.angulo) * d, y: t.y + Math.sin(t.angulo) * d, angulo: t.angulo, w, h, cuerpo });
        // Z15 a (decisión de Gonzalo, "sí, mover el nombre"): si el centro del tramo lo ocupa el nombre de otra vía
        // que la cruza y no tiene menor rango (28 de Julio con José Larco en Miraflores), el nombre se corre a
        // lo largo de su propio tramo hasta un punto libre, en vez de quedarse sin rótulo. Una caja ocupada (ficha)
        // o la franja reservada no se esquivan corriéndolo: ahí el nombre no va.
        const holgura = (t.largo - largo) / 2;
        const paso = Math.max(4, h / 2);
        const anotar = () => tramoDe.set(puestos[puestos.length - 1], { t, holgura, paso });
        const enCentro = poner(rotulo(0));
        if (enCentro === "si") anotar();
        if (enCentro !== "cruce") continue;
        let corrido = false;
        for (const d of desplazamientos(holgura, paso, false)) {
          if (poner(rotulo(d)) !== "si") continue;
          anotar();
          corrido = true;
          break;
        }
        // Si su tramo no deja un punto libre, los que estorban se corren por el suyo, si pueden: primero en el centro
        // y después a lo largo del propio tramo (así esquiva al de mayor rango, que no se mueve, y sólo corre a los demás).
        for (const d of corrido ? [] : desplazamientos(holgura, paso, true)) {
          if (previos.length >= 2 || puestos.length >= maximo) break;
          if (!correrLosQueEstorban(rotulo(d), previos) || poner(rotulo(d), AIRE_EN_CRUCE) !== "si") continue;
          anotar();
          break;
        }
      }
      // Si ningún tramo recto tiene el largo del nombre, siguiendo la curva: así se nombra una avenida larga que
      // serpentea. Un tramo recto que existe pero choca no pasa el nombre a la curva vecina (se correría de lugar).
      if (!hayRecto && c.rango >= 2) {
        suaves ??= cadenas.map((l) => suavizar(l));
        const ventanas = suaves.flatMap((l) => ventanasCurvas(l, largo, h)).sort((a, b) => Math.round(a.giro * 10) - Math.round(b.giro * 10));
        for (const v of ventanas) {
          if (previos.length >= 2 || puestos.length >= maximo) break;
          const [x0, y0] = v.trazo[0], [x1, y1] = v.trazo[v.trazo.length - 1];
          poner({ clave: c.clave, texto: c.texto, rango: c.rango, x: v.x, y: v.y, angulo: derecho(Math.atan2(y1 - y0, x1 - x0)), w, h, cuerpo, curva: { trazo: v.trazo, piezas: piezasDeTrazo(v.trazo, w, h) } });
        }
      }
      // Con el nombre puesto a un cuerpo, no se busca otro más chico.
      if (previos.length) break;
    }
  }
  return puestos;
}
