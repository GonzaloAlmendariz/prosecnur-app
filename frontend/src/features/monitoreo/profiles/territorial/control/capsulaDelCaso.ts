import { ALTO_DE_LA_CAPSULA, PLANO_DE_UBICACION, type Rect } from "./gpsJornadaModel";

/**
 * El mapa del caso en la Bandeja cuando el punto queda lejos de su manzana: dónde van la manzana, la cápsula con la
 * distancia y el plano de ubicación, en píxeles de pantalla.
 *
 * - La cápsula va sobre el RUMBO real de la manzana al punto: su centro está en la recta que sale del borde de la
 *   manzana hacia el GPS, donde esa recta llega al borde del mapa. Así la línea punteada y la flecha de la cápsula
 *   dicen lo mismo (antes la cápsula se corría a una esquina y la línea salía al noreste con la flecha al noroeste).
 * - La manzana no queda nunca bajo la cápsula ni bajo el plano: la cámara la lleva al lado opuesto del rumbo y, si
 *   el mapa es tan chico que no caben, se aleja (a 1024x600 la cápsula caía en medio del mapa, sobre la manzana).
 */

export type CajaEnPantalla = { x0: number; y0: number; x1: number; y1: number };

/** Lo que se deja libre contra el borde del mapa. */
export const MARGEN_DEL_MAPA_DEL_CASO = 10;
/** Aire entre la cápsula y lo que tiene debajo (la fuente de las vías, la escala). */
const AIRE_BAJO_LA_CAPSULA = 10;
/** Aire alrededor de la manzana; arriba, además, el alto de su rótulo. */
const AIRE_DE_LA_MANZANA = 6;
const ALTO_DEL_ROTULO = 18;
/** Lo mínimo que se ve de la línea punteada entre la manzana y la cápsula. */
const LINEA_VISIBLE_MINIMA = 16;
const PASO = 4;
/** Lo que la cámara se aleja, en orden, si la manzana y la cápsula no caben a la escala de calles. */
const ALEJAMIENTOS = [1, 0.8, 0.64, 0.5, 0.4, 0.3] as const;

/**
 * Dónde puede ir el CENTRO de la cápsula: dentro del mapa con su margen y, abajo, sobre `techo` (la escala, el zoom
 * y la fuente de las vías, `libreSobreLaAtribucion`). Si la cápsula es más ancha que el mapa, el rango es una línea.
 */
export function rectoDeLaCapsula(ancho: number, techo: number, anchoCapsula: number, altoCapsula = ALTO_DE_LA_CAPSULA): CajaEnPantalla {
  const m = MARGEN_DEL_MAPA_DEL_CASO;
  const x0 = m + anchoCapsula / 2;
  const y0 = m + altoCapsula / 2;
  return { x0, y0, x1: Math.max(x0, ancho - m - anchoCapsula / 2), y1: Math.max(y0, techo - AIRE_BAJO_LA_CAPSULA - altoCapsula / 2) };
}

/**
 * Dónde la recta que sale de (ax, ay) con `angulo` deja el rectángulo `r` (recorte de Liang-Barsky). Si el origen
 * está fuera, vale el punto por donde la recta sale después de cruzarlo. `null` si la recta no lo toca.
 */
export function salidaDelRayo(ax: number, ay: number, angulo: number, r: CajaEnPantalla): { x: number; y: number } | null {
  // Un rango de ancho cero (cápsula tan ancha como el mapa) se abre medio píxel para que la recta lo pueda cruzar.
  const abrirX = r.x1 - r.x0 < 1 ? 0.5 : 0;
  const abrirY = r.y1 - r.y0 < 1 ? 0.5 : 0;
  const caja = { x0: r.x0 - abrirX, x1: r.x1 + abrirX, y0: r.y0 - abrirY, y1: r.y1 + abrirY };
  const dx = Math.cos(angulo);
  const dy = Math.sin(angulo);
  let t0 = 0;
  let t1 = Infinity;
  const lados: Array<[number, number]> = [[-dx, ax - caja.x0], [dx, caja.x1 - ax], [-dy, ay - caja.y0], [dy, caja.y1 - ay]];
  for (const [p, q] of lados) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  if (!Number.isFinite(t1)) return null;
  return { x: Math.min(r.x1, Math.max(r.x0, ax + dx * t1)), y: Math.min(r.y1, Math.max(r.y0, ay + dy * t1)) };
}

export function cajaDeLaCapsula(centro: { x: number; y: number }, anchoCapsula: number, altoCapsula = ALTO_DE_LA_CAPSULA): CajaEnPantalla {
  return { x0: centro.x - anchoCapsula / 2, y0: centro.y - altoCapsula / 2, x1: centro.x + anchoCapsula / 2, y1: centro.y + altoCapsula / 2 };
}

export function seTocan(a: CajaEnPantalla, b: CajaEnPantalla, aire = 0): boolean {
  return a.x0 < b.x1 + aire && b.x0 < a.x1 + aire && a.y0 < b.y1 + aire && b.y0 < a.y1 + aire;
}

/** La manzana en pantalla con su aire y, arriba, el alto de su rótulo: lo que nada debe tapar. */
export function manzanaConAire(manzana: CajaEnPantalla): CajaEnPantalla {
  return { x0: manzana.x0 - AIRE_DE_LA_MANZANA, y0: manzana.y0 - AIRE_DE_LA_MANZANA - ALTO_DEL_ROTULO, x1: manzana.x1 + AIRE_DE_LA_MANZANA, y1: manzana.y1 + AIRE_DE_LA_MANZANA };
}

/**
 * El plano de ubicación, en una esquina de arriba que no toque la cápsula ni la manzana: primero la opuesta a la
 * cápsula. `null` si ninguna sirve (el distrito queda en el texto de la cápsula).
 */
export function colocarPlano(ancho: number, capsula: CajaEnPantalla, manzana: CajaEnPantalla): Rect | null {
  const m = MARGEN_DEL_MAPA_DEL_CASO;
  if (ancho < PLANO_DE_UBICACION.w + 2 * m + 60) return null;
  const izquierda: Rect = { x: m, y: m, ...PLANO_DE_UBICACION };
  const derecha: Rect = { x: ancho - m - PLANO_DE_UBICACION.w, y: m, ...PLANO_DE_UBICACION };
  const capsulaALaDerecha = (capsula.x0 + capsula.x1) / 2 > ancho / 2;
  for (const plano of capsulaALaDerecha ? [izquierda, derecha] : [derecha, izquierda]) {
    const caja = { x0: plano.x, y0: plano.y, x1: plano.x + plano.w, y1: plano.y + plano.h };
    if (!seTocan(caja, capsula, 8) && !seTocan(caja, manzana, 4)) return plano;
  }
  return null;
}

/** Cuánto de la recta del origen al centro de la cápsula queda dentro de la cápsula. */
function tapadoPorLaCapsula(angulo: number, anchoCapsula: number, altoCapsula: number): number {
  const cx = Math.abs(Math.cos(angulo));
  const cy = Math.abs(Math.sin(angulo));
  return Math.min(cx > 1e-9 ? anchoCapsula / 2 / cx : Infinity, cy > 1e-9 ? altoCapsula / 2 / cy : Infinity);
}

export type PlanDelCasoLejano = {
  /** Lo que la cámara se aleja de la escala de calles de partida (1 = nada). */
  zoom: number;
  /** Dónde cae, en pantalla, el punto del borde de la manzana más cercano al GPS: de ahí sale la línea. */
  origen: { x: number; y: number };
  /** Centro de la cápsula, sobre el rumbo desde `origen`. */
  capsula: { x: number; y: number };
  plano: Rect | null;
  /** La manzana en pantalla, con este plan. */
  manzana: CajaEnPantalla;
};

/**
 * Busca dónde poner la manzana para que la cápsula, sobre el rumbo y al borde del mapa, no la tape. `manzana` es su
 * caja en pantalla RELATIVA al punto de su borde más cercano al GPS, a la escala de calles de partida. Prefiere la
 * manzana más cerca del centro de su zona y con lugar para el plano; si no cabe a esa escala, aleja la cámara.
 */
export function planearCasoLejano({
  ancho,
  alto,
  techoDeLaCapsula,
  pieDeLaManzana,
  anchoCapsula,
  altoCapsula = ALTO_DE_LA_CAPSULA,
  angulo,
  manzana,
}: {
  ancho: number;
  alto: number;
  /** Hasta qué `y` baja la cápsula (`libreSobreLaAtribucion`). */
  techoDeLaCapsula: number;
  /** Hasta qué `y` baja la manzana (sobre la escala, el zoom y la fuente de las vías). */
  pieDeLaManzana: number;
  anchoCapsula: number;
  altoCapsula?: number;
  angulo: number;
  manzana: CajaEnPantalla;
}): PlanDelCasoLejano | null {
  if (ancho <= 0 || alto <= 0) return null;
  const m = MARGEN_DEL_MAPA_DEL_CASO;
  const zona = { x0: m, y0: m, x1: ancho - m, y1: Math.min(alto - m, pieDeLaManzana) };
  const centroDeZona = { x: (zona.x0 + zona.x1) / 2, y: (zona.y0 + zona.y1) / 2 };
  const r = rectoDeLaCapsula(ancho, techoDeLaCapsula, anchoCapsula, altoCapsula);
  const ux = Math.cos(angulo);
  const uy = Math.sin(angulo);
  const tapado = tapadoPorLaCapsula(angulo, anchoCapsula, altoCapsula);
  const tMinimo = tapado + LINEA_VISIBLE_MINIMA;
  const tMaximo = Math.hypot(ancho, alto);

  // Los centros posibles de la cápsula: el borde de su rectángulo que mira hacia el rumbo.
  const centros: Array<{ x: number; y: number }> = [];
  const recorrer = (desde: number, hasta: number, punto: (v: number) => { x: number; y: number }) => {
    for (let v = desde; v <= hasta + 1e-6; v += PASO) centros.push(punto(Math.min(v, hasta)));
    if ((hasta - desde) % PASO !== 0) centros.push(punto(hasta));
  };
  if (uy < -1e-6) recorrer(r.x0, r.x1, (x) => ({ x, y: r.y0 }));
  if (uy > 1e-6) recorrer(r.x0, r.x1, (x) => ({ x, y: r.y1 }));
  if (ux < -1e-6) recorrer(r.y0, r.y1, (y) => ({ x: r.x0, y }));
  if (ux > 1e-6) recorrer(r.y0, r.y1, (y) => ({ x: r.x1, y }));

  for (const zoom of ALEJAMIENTOS) {
    const rel = { x0: manzana.x0 * zoom, y0: manzana.y0 * zoom, x1: manzana.x1 * zoom, y1: manzana.y1 * zoom };
    let mejor: { puntaje: number; plan: PlanDelCasoLejano } | null = null;
    for (const centro of centros) {
      const capsula = cajaDeLaCapsula(centro, anchoCapsula, altoCapsula);
      for (let t = tMinimo; t <= tMaximo; t += PASO) {
        const origen = { x: centro.x - ux * t, y: centro.y - uy * t };
        const caja = { x0: origen.x + rel.x0, y0: origen.y + rel.y0, x1: origen.x + rel.x1, y1: origen.y + rel.y1 };
        const conAire = manzanaConAire(caja);
        if (conAire.x0 < zona.x0 || conAire.x1 > zona.x1 || conAire.y0 < zona.y0 || conAire.y1 > zona.y1) continue;
        if (seTocan(conAire, capsula)) continue;
        // La salida del rayo desde este origen tiene que ser este centro: la cápsula queda sobre el rumbo, al borde.
        const salida = salidaDelRayo(origen.x, origen.y, angulo, r);
        if (!salida || Math.hypot(salida.x - centro.x, salida.y - centro.y) > 1) continue;
        const plano = colocarPlano(ancho, capsula, conAire);
        const puntaje = Math.hypot((caja.x0 + caja.x1) / 2 - centroDeZona.x, (caja.y0 + caja.y1) / 2 - centroDeZona.y) + (plano ? 0 : 60);
        if (!mejor || puntaje < mejor.puntaje) mejor = { puntaje, plan: { zoom, origen, capsula: centro, plano, manzana: caja } };
      }
    }
    if (mejor) return mejor.plan;
  }
  return null;
}
