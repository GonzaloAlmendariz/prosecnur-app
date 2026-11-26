/**
 * La partida: cómo un gráfico pasa a sus grupos al pulsar "Comparar por", y vuelve (diseño de comparar gráficos,
 * sección 4; prototipo aprobado `tmp/revamp-comparar/js/partir.js` y `directa.js`). Una transición es una función del
 * tiempo: `cuadro(t)` devuelve las marcas que se ven en ese milisegundo. Tres animaciones, las de
 * `tema.animacion_comparar` (contrato E3, 22.2):
 *
 * - **vuelo** (la de partida, `Directa.abrir`): desde el primer cuadro la marca del total se divide en tantas piezas
 *   como grupos y cada pieza vuela a la suya; la raya del Total sale del final de la barra. De anillo a anillos: cada
 *   copia tiene su pedazo de cada arco, se achica en su sitio, viaja entera y crece.
 * - **division** (`partirGeo`): la marca del total se queda entera un momento, se corta en sus grupos en su sitio y
 *   cada franja toma su color y va del largo del total al suyo; en las formas que se abren desde el total (mapa de
 *   calor, apiladas) los grupos salen de su fila o su celda.
 * - **fundido**: lo anterior se apaga en 90 ms y lo nuevo entra de 102 a 340 ms.
 *
 * La vuelta es el inverso exacto (`invertir`). Con muchas marcas (más de 260) o con movimiento reducido del sistema,
 * todo es fundido (`animacionQueToca`). Una sola curva, `cubic-bezier(0.2, 0, 0, 1)`; entre cuadros intermedios,
 * aceleración y freno parejos. Nada gira ni rebota: cada cuadro vuelve a calcular la geometría.
 *
 * Archivo puro, sin el DOM: lo prueba `partir.test.ts`. Las marcas las lee de la pantalla `usePartida.ts`.
 */

import type { AnimacionComparar } from "../modelo/tipos";
import { DESFASE_DEL_RECORRIDO_MS, duracionAlComparar, PUNTOS_DE_LA_CURVA } from "./movimientoDelRecorrido";

/** Color de una marca, en rgba de 0 a 255 (alfa de 0 a 1). */
export type Color = readonly [number, number, number, number];

/**
 * Una marca del dibujo, en píxeles del lugar del gráfico. `rect`: caja con radio de esquina `r` (un punto es una caja
 * con el radio de la mitad); `arc`: sector de anillo con centro, radios y ángulos en radianes desde arriba, en el sentido
 * del reloj. `rol`: `total` (la marca del gráfico sin comparar o la del Total), `raya` (la raya del Total), `dato` (la
 * de un grupo), `totalg` (el anillo fino del Total dentro de cada dona) o `hilo` (el de los puntos). `nace`: la marca
 * del total de la que sale; `g`: el grupo, desde 0.
 */
export type Marca = {
  k: string;
  /**
   * `poly`: contorno de `pts` (x, y, x, y...), relleno o, con `trazo`, solo su línea (el contorno de un radar). Una
   * marca a mitad de camino entre dos clases (una barra que se curva hasta ser su arco) es un `poly` con el contorno
   * de las dos mezclado.
   */
  f: "rect" | "arc" | "poly";
  rol: "total" | "raya" | "dato" | "totalg" | "hilo";
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  cx: number;
  cy: number;
  r0: number;
  r1: number;
  a0: number;
  a1: number;
  fill: Color;
  op: number;
  nace?: string;
  g?: number;
  /** El código del grupo: con él se empareja un grupo entre dos comparaciones de la misma pregunta. */
  gc?: string;
  /** El código de la respuesta, cuando la clave no lo lleva (los tramos de unas apiladas van por su orden). */
  oc?: string;
  pts?: readonly number[];
  /** Línea del contorno (`poly` sin relleno): color y grueso. */
  trazo?: Color;
  sw?: number;
  /** Línea discontinua (el Total punteado de un radar); cambia a mitad de camino, como la trama del prototipo. */
  dash?: string;
};

export type Cuadro = { t: number; m: Marca };
export type Pista = { k: string; z: number; kf: Cuadro[]; suave?: boolean; lineal?: boolean; fundida?: boolean };
export type Transicion = { dur: number; pistas: Pista[]; cuadro: (t: number) => Marca[] };

/** Formas comparadas, como las nombra `formaComparada.ts`: deciden cómo se abre cada marca. */
export type FormaDeLaPartida = "pegadas" | "puntos" | "apiladas" | "calor" | "calorGirado" | "donas" | "cifras" | "lista" | "tabla" | "superpuestas";

/** Duraciones al comparar: múltiplos del ritmo del recorrido (`movimientoDelRecorrido.ts`, `MULTIPLOS_AL_COMPARAR`). */
export const DUR = {
  simple: duracionAlComparar("simple"),
  dosTiempos: duracionAlComparar("dosTiempos"),
  conFicha: duracionAlComparar("conFicha"),
  tresTiempos: duracionAlComparar("tresTiempos"),
  retoma: duracionAlComparar("retoma"),
  fundido: duracionAlComparar("fundido"),
} as const;
export const ESPERA = DESFASE_DEL_RECORRIDO_MS;
/** Con más marcas que esto, cualquier animación se funde (prototipo, `MAX_MARCAS`). */
export const MAX_MARCAS = 260;

// --- Curvas ---------------------------------------------------------------------------------------------------

const bez = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
function porBiseccion(x: number, ax: number, bx: number, ay: number, by: number, pasos: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < pasos; i += 1) {
    const v = bez(t, ax, bx);
    if (Math.abs(v - x) < 1e-4) break;
    if (v < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return bez(t, ay, by);
}
/** La curva única, la del recorrido (`--motion-ease-recorrido`, `cubic-bezier(0.2, 0, 0, 1)`). */
export const curva = (x: number): number => porBiseccion(x, PUNTOS_DE_LA_CURVA[0], PUNTOS_DE_LA_CURVA[2], PUNTOS_DE_LA_CURVA[1], PUNTOS_DE_LA_CURVA[3], 18);
/** Entre cuadros clave intermedios: `cubic-bezier(0.45, 0, 0.35, 1)`. */
export const suave = (x: number): number => porBiseccion(x, 0.45, 0.35, 0, 1, 16);

// --- Marcas ---------------------------------------------------------------------------------------------------

const NUMEROS = ["x", "y", "w", "h", "r", "cx", "cy", "r0", "r1", "a0", "a1", "op"] as const;

const mezclarColor = (a: Color, b: Color, p: number): Color => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p, a[3] + (b[3] - a[3]) * p];

/** Puntos del contorno de una marca (`marcas.js` del prototipo): 2N puntos, el borde de arriba y el de abajo. */
const N_CONTORNO = 24;
export function contorno(m: Marca): number[] {
  const pts: number[] = [];
  if (m.f === "arc") {
    for (let i = 0; i < N_CONTORNO; i += 1) {
      const a = m.a0 + ((m.a1 - m.a0) * i) / (N_CONTORNO - 1);
      pts.push(m.cx + m.r1 * Math.sin(a), m.cy - m.r1 * Math.cos(a));
    }
    for (let i = N_CONTORNO - 1; i >= 0; i -= 1) {
      const a = m.a0 + ((m.a1 - m.a0) * i) / (N_CONTORNO - 1);
      pts.push(m.cx + m.r0 * Math.sin(a), m.cy - m.r0 * Math.cos(a));
    }
    return pts;
  }
  if (m.f === "poly") return remuestrear(m.pts ?? [], 2 * N_CONTORNO);
  const r = Math.max(0, Math.min(m.r, m.w / 2, m.h / 2));
  const dy = (x: number) => {
    const d = Math.min(x, m.w - x);
    return d >= r || r <= 0 ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)));
  };
  for (let i = 0; i < N_CONTORNO; i += 1) {
    const x = (m.w * i) / (N_CONTORNO - 1);
    pts.push(m.x + x, m.y + dy(x));
  }
  for (let i = N_CONTORNO - 1; i >= 0; i -= 1) {
    const x = (m.w * i) / (N_CONTORNO - 1);
    pts.push(m.x + x, m.y + m.h - dy(x));
  }
  return pts;
}

/** `n` puntos repartidos a lo largo del contorno cerrado `pts`, desde su vértice más a la izquierda. */
export function remuestrear(pts: readonly number[], n: number): number[] {
  const P: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) P.push([pts[i], pts[i + 1]]);
  if (!P.length) return new Array<number>(2 * n).fill(0);
  if (P.length * 2 === 2 * n) return [...pts];
  let ini = 0;
  P.forEach((p, i) => {
    if (p[0] < P[ini][0]) ini = i;
  });
  const Q = [...P.slice(ini), ...P.slice(0, ini)];
  Q.push(Q[0]);
  const L = [0];
  for (let i = 1; i < Q.length; i += 1) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const out: number[] = [];
  let j = 1;
  for (let i = 0; i < n; i += 1) {
    const t = (L[L.length - 1] * i) / n;
    while (j < L.length - 1 && L[j] < t) j += 1;
    const f = (t - L[j - 1]) / (L[j] - L[j - 1] || 1);
    out.push(Q[j - 1][0] + (Q[j][0] - Q[j - 1][0]) * f, Q[j - 1][1] + (Q[j][1] - Q[j - 1][1]) * f);
  }
  return out;
}

/**
 * La marca a mitad de camino entre `a` y `b`, en la fracción `p`. El color se mezcla canal por canal. Dos marcas de
 * la misma clase mezclan su geometría; de clases distintas (una barra y su arco), su contorno: la barra se curva.
 */
export function mezclar(a: Marca, b: Marca, p: number): Marca {
  if (p <= 0 && a.f !== b.f) return { ...a };
  if (p >= 1 && a.f !== b.f) return { ...b };
  const out: Marca = { ...(p < 0.5 ? a : b) };
  for (const n of NUMEROS) out[n] = a[n] + (b[n] - a[n]) * p;
  out.fill = mezclarColor(a.fill, b.fill, p);
  if (a.trazo || b.trazo) out.trazo = mezclarColor(a.trazo ?? a.fill, b.trazo ?? b.fill, p);
  if (a.sw !== undefined || b.sw !== undefined) out.sw = (a.sw ?? 0) + ((b.sw ?? 0) - (a.sw ?? 0)) * p;
  if (a.f === "poly" && b.f === "poly") {
    const pa = a.pts ?? [];
    const pb = b.pts ?? [];
    const [qa, qb] = pa.length === pb.length ? [pa, pb] : [remuestrear(pa, 2 * N_CONTORNO), remuestrear(pb, 2 * N_CONTORNO)];
    out.pts = qa.map((v, i) => v + ((qb[i] ?? v) - v) * p);
  } else if (a.f !== b.f) {
    const ca = contorno(a);
    const cb = contorno(b);
    out.f = "poly";
    out.pts = ca.map((v, i) => v + ((cb[i] ?? v) - v) * p);
    out.trazo = undefined;
  }
  return out;
}

/** El trazo (`d` de un `path`) de cualquier marca: caja redondeada, sector de anillo o contorno. */
export function trazoDeMarca(m: Marca): string {
  if (m.f === "arc") return trazoDelArco(m);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  if (m.f === "poly") {
    const P = m.pts ?? [];
    let d = "";
    for (let i = 0; i + 1 < P.length; i += 2) d += `${i ? "L" : "M"}${r2(P[i])} ${r2(P[i + 1])}`;
    return d ? `${d}Z` : "";
  }
  const w = Math.max(0, m.w);
  const h = Math.max(0, m.h);
  if (w < 0.01 || h < 0.01) return "";
  const r = Math.max(0, Math.min(m.r, w / 2, h / 2));
  if (r < 0.3) return `M${r2(m.x)} ${r2(m.y)}h${r2(w)}v${r2(h)}h${r2(-w)}Z`;
  return `M${r2(m.x + r)} ${r2(m.y)}h${r2(w - 2 * r)}a${r2(r)} ${r2(r)} 0 0 1 ${r2(r)} ${r2(r)}v${r2(h - 2 * r)}a${r2(r)} ${r2(r)} 0 0 1 ${r2(-r)} ${r2(r)}h${r2(-(w - 2 * r))}a${r2(r)} ${r2(r)} 0 0 1 ${r2(-r)} ${r2(-r)}v${r2(-(h - 2 * r))}a${r2(r)} ${r2(r)} 0 0 1 ${r2(r)} ${r2(-r)}Z`;
}

export const con = (m: Marca, o: Partial<Marca>): Marca => ({ ...m, ...o });
export const esDato = (m: Marca) => m.rol === "dato" || m.rol === "totalg";
export const esRaya = (m: Marca | undefined): boolean => !!m && m.f === "rect" && Math.min(m.w, m.h) < 4;
/** El borde de una barra: lo que queda como raya del Total. */
const borde = (m: Marca): Marca => con(m, { x: m.x + Math.max(0, m.w - 2.5), w: 2.5, r: 1 });
export const indice = (L: readonly Marca[]) => new Map(L.map((m) => [m.k, m]));
const identidad = (m: Marca): Partial<Marca> => ({ k: m.k, rol: m.rol, nace: m.nace, g: m.g, gc: m.gc, oc: m.oc });

/** La pieza `i` de `n` de una barra, a lo alto: la de abajo llega hasta el final, así no quedan costuras. */
const alto = (s: Marca, i: number, n: number): Marca => con(s, { y: s.y + (s.h * i) / n, h: s.h - (s.h * i) / n });
/** La pieza `i` de `n`, a lo largo. */
const largo = (s: Marca, i: number, n: number): Marca => con(s, { x: s.x + (s.w * i) / n, w: s.w - (s.w * i) / n });
/** Un arco más chico alrededor de su propio centro (`k` del radio). */
export const chica = (m: Marca, k: number): Marca => con(m, { r0: m.r0 * k, r1: m.r1 * k });

/** El estado de una pista en el tiempo `t`; `null` fuera de su vida. */
export function estadoEn(p: Pista, t: number): Marca | null {
  const K = p.kf;
  if (!K.length || t < K[0].t - 0.001 || t > K[K.length - 1].t + 0.001) return null;
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1].t) i += 1;
  const a = K[i];
  const b = K[i + 1];
  if (!b) return a.m;
  const x = (t - a.t) / (b.t - a.t || 1);
  return mezclar(a.m, b.m, p.lineal ? Math.max(0, Math.min(1, x)) : p.suave ? suave(x) : curva(x));
}

export const sale = (P: Pista[], m: Marca, fin: number) => P.push({ k: `${m.k}~`, z: 1, lineal: true, fundida: true, kf: [{ t: 0, m }, { t: fin, m: con(m, { op: 0 }) }] });
export const entra = (P: Pista[], m: Marca, ini: number, fin: number, D: number) => P.push({ k: m.k, z: 2, lineal: true, fundida: true, kf: [{ t: ini, m: con(m, { op: 0 }) }, { t: fin, m }, { t: D, m }] });

/** El orden de los grupos de una escena comparada: el de sus marcas de grupo. */
const gruposDe = (C: readonly Marca[]) => [...new Set(C.filter((m) => m.rol === "dato" && m.g !== undefined).map((m) => m.g as number))].sort((a, b) => a - b);

/** De anillo a anillos: la copia `i` de `t` tiene su pedazo del arco, se achica en su sitio, viaja entera y crece. */
function anillo(s: Marca, m: Marca, i: number, t: number, D: number): Cuadro[] {
  const id = identidad(m);
  const sub = con(s, { ...id, a0: s.a0 + ((s.a1 - s.a0) * i) / t, a1: s.a0 + ((s.a1 - s.a0) * (i + 1)) / t, fill: m.fill });
  const e0 = con(chica(s, 0.42), { ...id, fill: m.fill });
  const e1 = con(m, { r1: e0.r1, r0: e0.r1 * (m.r0 / (m.r1 || 1)) });
  return [
    { t: 0, m: sub },
    { t: D * 0.3, m: e0 },
    { t: D * 0.66, m: e1 },
    { t: D, m },
  ];
}

/** La marca del total que da origen a `m`: la de su misma clave o, si no, la de la que nace. */
const origenDe = (a: ReadonlyMap<string, Marca>, m: Marca): Marca | undefined => a.get(m.k) ?? (m.nace ? a.get(m.nace) : undefined);

/**
 * Las marcas del total de un dibujo por el código de su respuesta. Los tramos de unas apiladas se nombran por su orden
 * (`o:#0|t`) y llevan el código aparte (`oc`); el arco de una dona, por su código (`o:1|t`): se emparejan por él.
 */
const porCodigoDe = (L: readonly Marca[]): Map<string, Marca> => new Map(L.filter((m) => m.rol === "total" && m.oc !== undefined).map((m) => [m.oc as string, m]));

// --- De arco a barra ------------------------------------------------------------------------------------------

const VUELTA = Math.PI * 2;

/** El arco recogido sobre su propia curva hasta un bloque corto, en su sitio (prototipo, `directa.js`, `bloque`). */
function recogido(m: Marca): Marca {
  const a = (m.a0 + m.a1) / 2;
  const r = (m.r0 + m.r1) / 2 || 1;
  const d = Math.min(0.5 * (m.a1 - m.a0), Math.max(14 / r, 0.16 * (m.a1 - m.a0)));
  return con(m, { a0: a - d, a1: a + d });
}

/**
 * De arco a barra (prototipo de comparar, `directa.js`, `aBarraKf`; la que el dueño del producto eligió): el arco se recoge
 * sobre su propia curva hasta un bloque corto (16 %), pasa a ser una barra en su fila junto al anillo con el largo de su
 * arco (36 %), se estira hasta su largo (55 %) y baja a su fila (70 %). Nada gira: la marca cambia de forma en su sitio y
 * después solo se desplaza. `y` es el centro de su fila junto al anillo. Lo usan la partida de una dona (`abrir`) y la
 * metamorfosis por capacidad (`transformacion.ts`).
 */
export function deArcoABarra(arco: Marca, barra: Marca, y: number, D: number): Cuadro[] {
  const id: Partial<Marca> = { k: barra.k, rol: barra.rol, oc: barra.oc, nace: barra.nace, g: barra.g, gc: barra.gc };
  const alto = barra.h;
  const largo = Math.max(16, (arco.r1 * 2 * (arco.a1 - arco.a0)) / VUELTA);
  const junto = con(barra, { x: arco.cx - arco.r1 * 0.9, y: y - alto / 2, w: largo, r: Math.min(4, alto / 2) });
  const estirada = con(barra, { y: y - alto / 2 });
  return [
    { t: 0, m: con(arco, id) },
    { t: D * 0.16, m: con(recogido(arco), id) },
    { t: D * 0.36, m: junto },
    { t: D * 0.55, m: estirada },
    { t: D * 0.7, m: barra },
    { t: D, m: barra },
  ];
}

const centroY = (m: Marca): number => {
  if (m.f !== "arc") return m.y + m.h / 2;
  const a = (m.a0 + m.a1) / 2;
  return m.cy - ((m.r0 + m.r1) / 2) * Math.cos(a);
};

/**
 * El centro de la fila de cada arco junto al anillo, centradas en el anillo y en el orden de las barras de llegada: así,
 * al bajar a su fila, ninguna barra cruza a otra. Las que llegan a una misma fila (los tramos de una apilada) van en el
 * orden del anillo, de arriba abajo, como en el prototipo. Clave: la del arco.
 */
export function filasJuntoAlAnillo(pares: readonly (readonly [Marca, Marca])[]): Map<string, number> {
  const L = [...pares].sort(([aa, a], [ab, b]) => a.y - b.y || centroY(a) - centroY(b) || centroY(aa) - centroY(ab));
  const alto = L[0]?.[1].h ?? 0;
  const paso = alto + Math.max(8, alto * 0.35);
  const cy = L[0]?.[0].cy ?? 0;
  return new Map(L.map(([arco], q) => [arco.k, cy + (q - (L.length - 1) / 2) * paso]));
}

/**
 * Vuelo: de sin comparar (`S`) a comparado (`C`) en la forma `f`. Duración de las marcas, sin la espera del final.
 */
export function abrir(S: readonly Marca[], C: readonly Marca[], f: FormaDeLaPartida): { D: number; P: Pista[] } {
  const P: Pista[] = [];
  const a = indice(S);
  const c = indice(C);
  const codigos = porCodigoDe(S);
  // La marca del total de la que sale `m`: por su clave, la de la que nace o, si no, la de su mismo código de respuesta.
  const desde = (m: Marca): Marca | undefined => origenDe(a, m) ?? (m.oc !== undefined ? codigos.get(m.oc) : undefined);
  const deHijo = (m: Marca): Marca | undefined => a.get(m.nace ?? "") ?? (m.oc !== undefined ? codigos.get(m.oc) : undefined);
  const kids = C.filter(esDato);
  const gr = gruposDe(C);
  const n = Math.max(1, gr.length);
  const j = (m: Marca) => Math.max(0, gr.indexOf(m.g ?? -1));
  const padre = kids.length ? deHijo(kids[0]) : undefined;
  const arco = padre?.f === "arc";
  const girado = f === "calorGirado";
  const G = (arco || girado ? DUR.dosTiempos : DUR.simple) - ESPERA;
  const hijos = new Set(kids.map((m) => m.nace));
  const usadas = new Set<string>();
  // De anillo a barras: la fila junto al anillo de cada arco que pasa a la barra del total (la del Total de unas apiladas).
  const aBarra = C.filter((m) => (m.rol === "total" || m.rol === "raya") && m.f === "rect" && !esRaya(m)).flatMap((m) => {
    const s = desde(m);
    return s?.f === "arc" ? [[s, m] as const] : [];
  });
  const filas = filasJuntoAlAnillo(aBarra);
  const filaDe = (s: Marca): number => filas.get(s.k) ?? s.cy;

  for (const m of C.filter((x) => x.rol === "total" || x.rol === "raya")) {
    const s = desde(m);
    if (!s) {
      entra(P, m, G - 220, G - 60, G);
      continue;
    }
    usadas.add(s.k);
    if (esRaya(m) && s.f === "rect" && !esRaya(s)) {
      P.push({ k: m.k, z: 4, kf: m.w < m.h ? [{ t: 0, m: con(borde(s), { ...identidad(m) }) }, { t: G, m }] : [{ t: 0, m: con(s, { ...identidad(m), y: s.y + s.h - 1.5, h: 1.5 }) }, { t: G, m }] });
    } else if (s.f === "arc" && m.f === "arc") P.push({ k: m.k, z: 2, kf: anillo(s, m, 0, n + 1, G) });
    // El arco se recoge, pasa a ser su barra junto al anillo, se estira y baja a la fila del Total.
    else if (s.f === "arc" && m.f === "rect" && !esRaya(m)) P.push({ k: m.k, z: 2, kf: deArcoABarra(s, m, filaDe(s), G) });
    else if (s.f !== m.f) entra(P, m, G - 220, G - 60, G);
    else if (girado) P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G * 0.42, m: con(m, { x: m.x + m.w * 0.2, w: m.w * 0.6, y: s.y, h: s.h / (n + 1), fill: s.fill }) }, { t: G, m }] });
    else if (f === "calor") P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G * 0.12, m: con(s, { ...identidad(m), w: s.w / (n + 1) }) }, { t: G, m }] });
    else if (f === "apiladas") P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: 60, m: con(s, identidad(m)) }, { t: G, m }] });
    else P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G, m }] });
  }

  for (const m of kids) {
    const s = deHijo(m);
    const i = j(m);
    if (!s) {
      entra(P, m, G - 220, G - 60, G);
      continue;
    }
    usadas.add(s.k);
    const ini = (q: Marca) => con(q, identidad(m));
    let K: Cuadro[];
    if (s.f === "arc" && m.f === "arc") K = anillo(s, m, m.rol === "totalg" ? n : i, n + 1, G);
    else if (s.f === "arc" && m.f === "rect") {
      // Hacia una barra (prototipo, `aBarraKf` de los grupos): viaja con el arco hasta la barra del Total y, recién ahí,
      // esa barra se parte en filas: cada grupo sale del pie de su tramo del Total y baja a la suya.
      const T = c.get(m.nace ?? "");
      if (!T) K = deArcoABarra(s, m, filaDe(s), G);
      else {
        const viaje = deArcoABarra(s, T, filaDe(s), G).slice(0, -2).map((q) => ({ t: q.t, m: con(q.m, identidad(m)) }));
        const llega = G * 0.7;
        K = [...viaje, { t: llega - 1, m: con(T, identidad(m)) }, { t: llega, m: con(m, { x: T.x, w: T.w, y: T.y + T.h - 0.5, h: 0.5, fill: T.fill }) }, { t: G, m }];
      }
    }
    // Un contorno (radar): el del total se abre en el de cada grupo, vértice por vértice, y toma su color.
    else if (s.f === "poly" && m.f === "poly") K = [{ t: 0, m: ini(s) }, { t: G, m }];
    else if (s.f !== m.f) {
      entra(P, m, G - 220, G - 60, G);
      continue;
    } else if (girado) {
      const y = s.y + (s.h * (i + 1)) / (n + 1);
      K = [{ t: 0, m: ini(con(s, { y, h: s.h - (s.h * (i + 1)) / (n + 1) })) }, { t: G * 0.42, m: con(m, { x: m.x + m.w * 0.2, w: m.w * 0.6, y, h: s.h / (n + 1), r: 2, fill: s.fill }) }, { t: G, m }];
    } else if (f === "calor") K = [{ t: 0, m: ini(largo(s, i + 1, n + 1)) }, { t: G * 0.12, m: ini(con(largo(s, i + 1, n + 1), { w: s.w / (n + 1) })) }, { t: G, m }];
    else if (f === "apiladas") K = [{ t: 0, m: ini(alto(s, i + 1, n + 1)) }, { t: 60, m: ini(alto(s, i + 1, n + 1)) }, { t: G, m }];
    else if (f === "cifras" || f === "lista") K = [{ t: 0, m: ini(largo(s, i, n)) }, { t: 60, m: ini(largo(s, i, n)) }, { t: G, m }];
    else K = [{ t: 0, m: ini(alto(s, i, n)) }, { t: G * 0.14, m: ini(con(alto(s, i, n), { h: s.h / n, fill: m.fill, r: 2 })) }, { t: G, m }];
    P.push({ k: m.k, z: 3, kf: K });
  }

  // El hilo de los puntos nace en la raya del Total.
  for (const m of C.filter((x) => x.rol === "hilo")) {
    const T = C.find((x) => x.rol === "raya" && x.nace === m.nace) ?? C.find((x) => x.k === m.nace);
    if (T && a.get(m.nace ?? "")) P.push({ k: m.k, z: 1, kf: [{ t: G * 0.3, m: con(m, { x: T.x + 1.2, w: 0.1 }) }, { t: G, m }] });
    else entra(P, m, G - 220, G - 60, G);
  }
  for (const m of S) if (!C.some((x) => x.k === m.k) && !hijos.has(m.k) && !usadas.has(m.k)) sale(P, m, 140);
  // El anillo entero cubre las piezas en el primer instante: el corte aparece sin que cambie la forma.
  if (arco) for (const m of S.filter((x) => x.f === "arc")) P.push({ k: `${m.k}^`, z: 5, lineal: true, kf: [{ t: 0, m }, { t: 70, m: con(m, { op: 0 }) }] });
  for (const p of P) if (p.kf.length > 3) p.suave = true;
  return { D: G, P };
}

/**
 * Dónde nace un grupo en la división, cortado del total: en las barras, su franja con el largo del total; en los
 * puntos, el punto sobre la raya del Total; en las apiladas, el pie de su tramo del Total; en el mapa de calor, la
 * celda del Total de su fila; en un anillo, el arco del total.
 */
export function raizDe(m: Marca, s: Marca, C: readonly Marca[], f: FormaDeLaPartida): Marca {
  const id = identidad(m);
  if (m.f === "arc" || s.f === "arc") return con(s, { ...id, fill: m.fill });
  if (m.f === "poly" || s.f === "poly") return con(s, { ...id, trazo: m.trazo ?? s.trazo });
  const total = C.find((x) => (x.rol === "total" || x.rol === "raya") && (x.k === m.nace || x.nace === m.nace));
  if (f === "apiladas" && total) return con(total, { ...id, y: total.y + total.h - 0.5, h: 0.5, fill: m.fill });
  if ((f === "calor" || f === "calorGirado") && total) return con(total, { ...id, fill: m.fill });
  if (f === "puntos" && total) return con(m, { x: total.x + total.w / 2 - m.w / 2 });
  return con(m, { x: s.x, w: s.w, fill: m.fill, r: m.r });
}

/** División: el total se queda, se corta en su sitio y cada parte va a la suya. */
export function partirGeo(S: readonly Marca[], C: readonly Marca[], f: FormaDeLaPartida): { D: number; P: Pista[] } {
  const P: Pista[] = [];
  const a = indice(S);
  const girado = f === "calorGirado";
  const bajo = f === "calor" || girado || f === "apiladas";
  const D = (girado ? DUR.dosTiempos : DUR.simple) - ESPERA;
  const h0 = bajo || f === "cifras" ? ESPERA : 0;
  const tp = girado ? 350 : bajo ? 230 : f === "cifras" ? 200 : 140;
  const hijos = new Set(C.filter(esDato).map((m) => m.nace));
  for (const m of C.filter((x) => x.rol === "total" || x.rol === "raya")) {
    const s = origenDe(a, m);
    if (!s || s.f !== m.f) {
      entra(P, m, 200, 360, D);
      continue;
    }
    if (girado && m.f === "rect") {
      const ficha = { w: 26, h: 18, r: 4 };
      P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: 130, m: con(s, { ...identidad(m), ...ficha, y: s.y + s.h / 2 - 9 }) }, { t: 280, m: con(m, { ...ficha, x: m.x + m.w / 2 - 13, y: m.y + m.h / 2 - 9 }) }, { t: tp, m }, { t: D, m }] });
    } else if (esRaya(m) && s.f === "rect") P.push({ k: m.k, z: 4, kf: [{ t: 0, m: con(borde(s), identidad(m)) }, { t: tp, m }, { t: D, m }] });
    else P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: ESPERA, m: con(s, identidad(m)) }, ...(bajo ? [{ t: tp, m }] : []), { t: D, m }] });
  }
  for (const m of C.filter(esDato)) {
    const s = a.get(m.nace ?? "");
    if (!s || s.f !== m.f) {
      entra(P, m, 200, 360, D);
      continue;
    }
    const r = raizDe(m, s, C, f);
    if (bajo) {
      P.push({ k: m.k, z: 3, kf: [{ t: tp, m: r }, { t: D, m }] });
      continue;
    }
    const ini = con(s, identidad(m));
    const K: Cuadro[] = [{ t: 0, m: ini }];
    if (h0) K.push({ t: h0, m: ini });
    K.push({ t: tp, m: r }, { t: D, m });
    P.push({ k: m.k, z: 3, kf: K });
  }
  for (const m of C.filter((x) => x.rol === "hilo")) {
    const T = C.find((x) => x.rol === "raya" && x.nace === m.nace);
    if (T && a.get(m.nace ?? "")) P.push({ k: m.k, z: 1, kf: [{ t: tp, m: con(m, { x: T.x + 1.2, w: 0.1 }) }, { t: D, m }] });
    else entra(P, m, 200, 360, D);
  }
  for (const m of S) if (!C.some((x) => x.k === m.k) && !hijos.has(m.k)) sale(P, m, 140);
  return { D, P };
}

/** El inverso exacto: los mismos cuadros clave, al revés. */
export function invertir({ D, P }: { D: number; P: Pista[] }): { D: number; P: Pista[] } {
  return { D, P: P.map((p) => ({ ...p, kf: [...p.kf].reverse().map((q) => ({ t: D - q.t, m: q.m })) })) };
}

/** Corre una coreografía dentro de la duración total: espera antes y se queda quieta después. */
export function correr(P: Pista[], G: number, t0: number, D: number): void {
  for (const p of P) {
    const f = p.kf[0];
    const u = p.kf[p.kf.length - 1];
    const ini = f.t <= 0.01;
    const fin = u.t >= G - 0.01;
    p.kf = p.kf.map((q) => ({ t: q.t + t0, m: q.m }));
    if (ini && t0 > 0) p.kf.unshift({ t: 0, m: p.kf[0].m });
    if (fin && t0 + G < D) p.kf.push({ t: D, m: u.m });
  }
}

/**
 * La transición entre el gráfico sin comparar y el comparado. `ida`: de sin comparar (`A`) a comparado (`B`); si no,
 * la vuelta (de comparado `A` a sin comparar `B`), que es la ida al revés. `fundido` no tiene marcas que viajen: lo
 * resuelve quien dibuja (`usePartida.ts`), con la duración que da aquí.
 */
export function transicion(A: readonly Marca[], B: readonly Marca[], animacion: AnimacionComparar, forma: FormaDeLaPartida, ida: boolean): Transicion {
  if (animacion === "fundido") return { dur: DUR.fundido, pistas: [], cuadro: () => [] };
  const [S, C] = ida ? [A, B] : [B, A];
  const G = animacion === "division" ? partirGeo(S, C, forma) : abrir(S, C, forma);
  const g = ida ? G : invertir(G);
  const t0 = ida ? 0 : ESPERA;
  const D = g.D + ESPERA;
  correr(g.P, g.D, t0, D);
  const pistas = [...g.P].sort((x, y) => x.z - y.z);
  return {
    dur: D,
    pistas,
    cuadro(t) {
      const out: Marca[] = [];
      for (const p of pistas) {
        const m = estadoEn(p, t);
        if (m && m.op > 0.004) out.push(m);
      }
      return out;
    },
  };
}

/** La animación que toca: la del tablero; fundido con movimiento reducido del sistema o con más de 260 marcas. */
export function animacionQueToca(pedida: AnimacionComparar, marcas: number, movimientoReducido: boolean): AnimacionComparar {
  if (movimientoReducido || marcas > MAX_MARCAS) return "fundido";
  return pedida;
}

/** El trazo de un sector de anillo (ángulos desde arriba, en el sentido del reloj), como `marcas.js` del prototipo. */
export function trazoDelArco(m: Pick<Marca, "cx" | "cy" | "r0" | "r1" | "a0" | "a1">): string {
  const ang = Math.min(m.a1 - m.a0, Math.PI * 2 - 0.0001);
  if (ang <= 0.0005) return "";
  const a1 = m.a0 + ang;
  const g = ang > Math.PI ? 1 : 0;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const p = (r: number, a: number) => `${r2(m.cx + r * Math.sin(a))} ${r2(m.cy - r * Math.cos(a))}`;
  return `M${p(m.r1, m.a0)}A${r2(m.r1)} ${r2(m.r1)} 0 ${g} 1 ${p(m.r1, a1)}L${p(m.r0, a1)}A${r2(m.r0)} ${r2(m.r0)} 0 ${g} 0 ${p(m.r0, m.a0)}Z`;
}

// --- Textos ---------------------------------------------------------------------------------------------------

/** Un texto del dibujo: su cadena y su caja, en píxeles del lugar. */
export type TextoDelDibujo = { texto: string; x: number; y: number };

/** Una cifra ("55.9 %", "3.42", "1,283"): nunca viaja ni cuenta; entra ya final (sección 4). */
export const esCifra = (texto: string): boolean => /^[-+]?[\d.,\s\u00a0\u202f]+%?$/.test(texto.trim()) && /\d/.test(texto);

/**
 * Los textos que siguen en su sitio o cerca (los de la pregunta: rótulos de las respuestas, leyenda): el mismo texto,
 * que no es una cifra, a menos de 240 px y de 120 px a lo ancho (`textos` del prototipo). Devuelve, por cada texto
 * nuevo, el índice del anterior que lo lleva; cada anterior se usa una vez, el más cercano.
 */
export function textosQueSiguen(antes: readonly TextoDelDibujo[], despues: readonly TextoDelDibujo[]): Map<number, number> {
  const out = new Map<number, number>();
  const usados = new Set<number>();
  despues.forEach((q, j) => {
    if (esCifra(q.texto)) return;
    let mejor = -1;
    let dist = Infinity;
    antes.forEach((m, i) => {
      if (usados.has(i) || m.texto !== q.texto) return;
      const d = Math.hypot(q.x - m.x, q.y - m.y);
      if (d < 240 && Math.abs(q.x - m.x) < 120 && d < dist) {
        mejor = i;
        dist = d;
      }
    });
    if (mejor >= 0) {
      usados.add(mejor);
      out.set(j, mejor);
    }
  });
  return out;
}

/** Cuándo entra un texto nuevo: las cifras en los últimos 130 ms; el resto, desde 170 ms antes del final. */
export function entradaDelTexto(texto: string, dur: number, conArcos: boolean): { desde: number; hasta: number } {
  if (conArcos) return { desde: dur - 100, hasta: dur - 10 };
  return esCifra(texto) ? { desde: dur - 130, hasta: dur - 10 } : { desde: dur - 170, hasta: dur - 40 };
}
