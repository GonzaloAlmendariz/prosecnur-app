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
  f: "rect" | "arc";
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
};

export type Cuadro = { t: number; m: Marca };
export type Pista = { k: string; z: number; kf: Cuadro[]; suave?: boolean; lineal?: boolean; fundida?: boolean };
export type Transicion = { dur: number; pistas: Pista[]; cuadro: (t: number) => Marca[] };

/** Formas comparadas, como las nombra `formaComparada.ts`: deciden cómo se abre cada marca. */
export type FormaDeLaPartida = "pegadas" | "puntos" | "apiladas" | "calor" | "calorGirado" | "donas" | "cifras" | "lista" | "tabla" | "superpuestas";

export const DUR = { simple: 520, dosTiempos: 640, fundido: 340 } as const;
export const ESPERA = 60;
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
/** La curva única: `cubic-bezier(0.2, 0, 0, 1)`. */
export const curva = (x: number): number => porBiseccion(x, 0.2, 0, 0, 1, 18);
/** Entre cuadros clave intermedios: `cubic-bezier(0.45, 0, 0.35, 1)`. */
export const suave = (x: number): number => porBiseccion(x, 0.45, 0.35, 0, 1, 16);

// --- Marcas ---------------------------------------------------------------------------------------------------

const NUMEROS = ["x", "y", "w", "h", "r", "cx", "cy", "r0", "r1", "a0", "a1", "op"] as const;

/** La marca a mitad de camino entre `a` y `b`, en la fracción `p`. El color se mezcla canal por canal. */
export function mezclar(a: Marca, b: Marca, p: number): Marca {
  const out: Marca = { ...(p < 0.5 ? a : b) };
  for (const n of NUMEROS) out[n] = a[n] + (b[n] - a[n]) * p;
  const c = (i: number) => a.fill[i] + (b.fill[i] - a.fill[i]) * p;
  out.fill = [c(0), c(1), c(2), c(3)];
  return out;
}

const con = (m: Marca, o: Partial<Marca>): Marca => ({ ...m, ...o });
const esDato = (m: Marca) => m.rol === "dato" || m.rol === "totalg";
const esRaya = (m: Marca | undefined): boolean => !!m && m.f === "rect" && Math.min(m.w, m.h) < 4;
/** El borde de una barra: lo que queda como raya del Total. */
const borde = (m: Marca): Marca => con(m, { x: m.x + Math.max(0, m.w - 2.5), w: 2.5, r: 1 });
const indice = (L: readonly Marca[]) => new Map(L.map((m) => [m.k, m]));
const identidad = (m: Marca): Partial<Marca> => ({ k: m.k, rol: m.rol, nace: m.nace, g: m.g });

/** La pieza `i` de `n` de una barra, a lo alto: la de abajo llega hasta el final, así no quedan costuras. */
const alto = (s: Marca, i: number, n: number): Marca => con(s, { y: s.y + (s.h * i) / n, h: s.h - (s.h * i) / n });
/** La pieza `i` de `n`, a lo largo. */
const largo = (s: Marca, i: number, n: number): Marca => con(s, { x: s.x + (s.w * i) / n, w: s.w - (s.w * i) / n });
/** Un arco más chico alrededor de su propio centro (`k` del radio). */
const chica = (m: Marca, k: number): Marca => con(m, { r0: m.r0 * k, r1: m.r1 * k });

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

const sale = (P: Pista[], m: Marca, fin: number) => P.push({ k: `${m.k}~`, z: 1, lineal: true, fundida: true, kf: [{ t: 0, m }, { t: fin, m: con(m, { op: 0 }) }] });
const entra = (P: Pista[], m: Marca, ini: number, fin: number, D: number) => P.push({ k: m.k, z: 2, lineal: true, fundida: true, kf: [{ t: ini, m: con(m, { op: 0 }) }, { t: fin, m }, { t: D, m }] });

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
 * Vuelo: de sin comparar (`S`) a comparado (`C`) en la forma `f`. Duración de las marcas, sin la espera del final.
 */
export function abrir(S: readonly Marca[], C: readonly Marca[], f: FormaDeLaPartida): { D: number; P: Pista[] } {
  const P: Pista[] = [];
  const a = indice(S);
  const kids = C.filter(esDato);
  const gr = gruposDe(C);
  const n = Math.max(1, gr.length);
  const j = (m: Marca) => Math.max(0, gr.indexOf(m.g ?? -1));
  const padre = kids.length ? a.get(kids[0].nace ?? "") : undefined;
  const arco = padre?.f === "arc";
  const girado = f === "calorGirado";
  const G = (arco || girado ? DUR.dosTiempos : DUR.simple) - ESPERA;
  const hijos = new Set(kids.map((m) => m.nace));

  for (const m of C.filter((x) => x.rol === "total" || x.rol === "raya")) {
    const s = origenDe(a, m);
    if (!s) {
      entra(P, m, G - 220, G - 60, G);
      continue;
    }
    if (esRaya(m) && s.f === "rect" && !esRaya(s)) {
      P.push({ k: m.k, z: 4, kf: m.w < m.h ? [{ t: 0, m: con(borde(s), { ...identidad(m) }) }, { t: G, m }] : [{ t: 0, m: con(s, { ...identidad(m), y: s.y + s.h - 1.5, h: 1.5 }) }, { t: G, m }] });
    } else if (s.f === "arc" && m.f === "arc") P.push({ k: m.k, z: 2, kf: anillo(s, m, 0, n + 1, G) });
    else if (s.f !== m.f) entra(P, m, G - 220, G - 60, G);
    else if (girado) P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G * 0.42, m: con(m, { x: m.x + m.w * 0.2, w: m.w * 0.6, y: s.y, h: s.h / (n + 1), fill: s.fill }) }, { t: G, m }] });
    else if (f === "calor") P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G * 0.12, m: con(s, { ...identidad(m), w: s.w / (n + 1) }) }, { t: G, m }] });
    else if (f === "apiladas") P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: 60, m: con(s, identidad(m)) }, { t: G, m }] });
    else P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, identidad(m)) }, { t: G, m }] });
  }

  for (const m of kids) {
    const s = a.get(m.nace ?? "");
    const i = j(m);
    if (!s) {
      entra(P, m, G - 220, G - 60, G);
      continue;
    }
    const ini = (q: Marca) => con(q, identidad(m));
    let K: Cuadro[];
    if (s.f === "arc" && m.f === "arc") K = anillo(s, m, m.rol === "totalg" ? n : i, n + 1, G);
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
  for (const m of S) if (!C.some((x) => x.k === m.k) && !hijos.has(m.k)) sale(P, m, 140);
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
function correr(P: Pista[], G: number, t0: number, D: number): void {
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
