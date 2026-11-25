/**
 * Comparado a comparado (prototipo aprobado de comparar, `directa.js` `entre` y `partir.js` `directa`): lo que pasa con
 * las marcas de un gráfico ya comparado cuando cambia la pregunta de comparar, su forma ("Ver como") o sus grupos, y
 * cuando un cambio llega a mitad de otro.
 *
 * - **Otra pregunta, la misma forma** (640 ms): no hay identidad entre los grupos de una y otra pregunta. Hasta la
 *   mitad del vuelo cada marca va al encuentro en el tono neutro del Total; desde ahí, a su lugar y a su color. Si varias
 *   salen de una, se separan en la mitad, ya sin color de grupo. Donde el color es de la respuesta (apiladas, donas), la
 *   marca conserva el suyo.
 * - **Otra forma** (700 ms; 520 entre barras pegadas y puntos): cada marca se recoge en una ficha, la ficha viaja en
 *   ángulo recto y en su sitio crece. Entre pegadas y puntos, sin ficha: la barra se recoge hasta ser punto. Un anillo
 *   viaja siendo anillo, más chico.
 * - **Un grupo más o menos** (520 ms): los que siguen se mueven a su sitio y el nuevo crece junto al anterior de su
 *   respuesta; el que se va se recoge en ese mismo sitio.
 * - **A mitad de otro** (420 ms): desde lo que se ve en ese cuadro.
 *
 * Se empareja siempre por clave: la respuesta (la marca del Total de la que nace) y el código del grupo. Nunca por
 * posición, salvo entre preguntas distintas, donde no hay identidad y el reparto proporcional es el del prototipo.
 *
 * Archivo puro, sin el DOM: lo prueba `partirEntre.test.ts`. Lo usa `usePartida.ts`.
 */

import { chica, con, correr, DUR, entra, esDato, esRaya, ESPERA, estadoEn, indice, invertir, mezclar, sale, type Color, type Cuadro, type FormaDeLaPartida, type Marca, type Pista, type Transicion } from "./partir";

/** Formas donde el color de una marca es el de su grupo (no el de su respuesta): al cambiar de pregunta pasan por el neutro. */
const POR_GRUPO: ReadonlySet<FormaDeLaPartida> = new Set<FormaDeLaPartida>(["pegadas", "puntos", "superpuestas", "cifras", "lista"]);
/** Formas donde el color es de la respuesta: la marca lo conserva al cambiar de pregunta. */
const POR_RESPUESTA: ReadonlySet<FormaDeLaPartida> = new Set<FormaDeLaPartida>(["apiladas", "donas"]);

/** La ficha de una marca: una caja chica con su color (prototipo, 40 x 18 con esquinas de 4). */
const FW = 40;
const FH = 18;

/** Centro de una marca: el de su arco a media altura, el de su contorno o el de su caja. */
export function centro(m: Marca): [number, number] {
  if (m.f === "arc") {
    const a = (m.a0 + m.a1) / 2;
    const r = (m.r0 + m.r1) / 2;
    return [m.cx + r * Math.sin(a), m.cy - r * Math.cos(a)];
  }
  if (m.f === "poly" && m.pts?.length) {
    let x = 0;
    let y = 0;
    const n = m.pts.length / 2;
    for (let i = 0; i + 1 < m.pts.length; i += 2) {
      x += m.pts[i];
      y += m.pts[i + 1];
    }
    return [x / n, y / n];
  }
  return [m.x + m.w / 2, m.y + m.h / 2];
}

const ficha = (m: Marca, x: number, y: number, fill?: Color): Marca => con(m, { f: "rect", x: x - FW / 2, y: y - FH / 2, w: FW, h: FH, r: 4, fill: fill ?? m.trazo ?? m.fill, trazo: undefined, sw: undefined, pts: undefined, dash: undefined, op: 1 });

/** Un anillo se recoge sobre su propia curva hasta un bloque corto; después ya es ficha (o barra, en la metamorfosis de `transformacion.ts`). */
export const bloque = (m: Marca): Marca | null => {
  if (m.f !== "arc") return null;
  const a = (m.a0 + m.a1) / 2;
  const r = (m.r0 + m.r1) / 2 || 1;
  const d = Math.min(0.5 * (m.a1 - m.a0), Math.max(14 / r, 0.16 * (m.a1 - m.a0)));
  return con(m, { a0: a - d, a1: a + d });
};

type OpcionesDeFicha = { neutroA?: Color | null; neutroB?: Color | null; primero?: "x" | "y" | "recto" };

/** Recorrido con paso intermedio entre `a` y `b` en `G` ms: se recoge, viaja (en ángulo recto) y crece en su sitio. */
export function conFicha(a: Marca, b: Marca, G: number, o: OpcionesDeFicha = {}): Cuadro[] {
  const [ax, ay] = centro(a);
  const [bx, by] = centro(b);
  const id: Partial<Marca> = { k: b.k, rol: b.rol, nace: b.nace, g: b.g, gc: b.gc };
  const f1 = con(ficha(a, ax, ay, o.neutroA ?? undefined), id);
  const f2 = con(ficha(b, bx, by, o.neutroB ?? undefined), id);
  const esquina = o.primero === "y" ? con(mezclar(f1, f2, 0.5), { x: ax - FW / 2, y: by - FH / 2 }) : con(mezclar(f1, f2, 0.5), { x: bx - FW / 2, y: ay - FH / 2 });
  const K: Cuadro[] = [{ t: 0, m: con(a, id) }];
  const ba = bloque(a);
  const bb = bloque(b);
  if (ba) K.push({ t: G * 0.2, m: con(ba, id) });
  K.push({ t: G * 0.3, m: f1 });
  if (o.primero !== "recto" && Math.abs(ax - bx) > 2 && Math.abs(ay - by) > 2) K.push({ t: G * 0.48, m: esquina });
  K.push({ t: G * 0.66, m: f2 });
  if (bb) K.push({ t: G * 0.78, m: con(bb, id) });
  K.push({ t: G, m: b });
  return K;
}

/** El orden de los grupos de una escena comparada (sus códigos), el de sus marcas de grupo. */
export function ordenDeGrupos(L: readonly Marca[]): string[] {
  const o: { g: number; c: string }[] = [];
  for (const m of L) if (m.rol === "dato" && m.gc !== undefined && !o.some((x) => x.c === m.gc)) o.push({ g: m.g ?? o.length, c: m.gc });
  return o.sort((x, y) => x.g - y.g).map((x) => x.c);
}

/** El tono neutro del Total: el de su raya o su marca; si no hay, el gris de la primera marca. */
export function neutroDe(L: readonly Marca[]): Color {
  const t = L.find((m) => m.rol === "raya") ?? L.find((m) => m.rol === "total");
  if (t) return t.trazo ?? t.fill;
  const m = L[0];
  if (!m) return [90, 96, 106, 1];
  const c = m.trazo ?? m.fill;
  const gris = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  return [gris, gris, gris, 1];
}

const conColor = (m: Marca, c: Color): Partial<Marca> => (m.f === "poly" && m.trazo ? { trazo: c } : { fill: c });

export type CambioDeComparado = {
  formaA: FormaDeLaPartida;
  formaB: FormaDeLaPartida;
  /** Se compara por otra pregunta. */
  otraVariable: boolean;
};

const ES_PEGADAS_Y_PUNTOS = (a: FormaDeLaPartida, b: FormaDeLaPartida) => (a === "pegadas" && b === "puntos") || (a === "puntos" && b === "pegadas");

/** ¿El cambio pasa por la ficha? Otra forma (salvo entre pegadas y puntos), o anillos que cambian de grupos. */
export function conPaso(A: readonly Marca[], B: readonly Marca[], c: CambioDeComparado): boolean {
  const kA = A.find(esDato);
  const kB = B.find(esDato);
  if (!kA || !kB) return false;
  if (ES_PEGADAS_Y_PUNTOS(c.formaA, c.formaB)) return false;
  return kA.f !== kB.f || kA.f === "arc" || c.formaA !== c.formaB;
}

/** Duración entera de un cambio entre dos comparaciones (con su espera antes y después). */
export function duracionDelCambio(A: readonly Marca[], B: readonly Marca[], c: CambioDeComparado): number {
  if (!c.otraVariable && c.formaA === c.formaB) return DUR.simple;
  return conPaso(A, B, c) ? DUR.conFicha : c.otraVariable ? DUR.dosTiempos : DUR.simple;
}

/** De una comparación a otra con otra pregunta o en otra forma. `G`: duración de las marcas, sin las esperas. */
export function entre(A: readonly Marca[], B: readonly Marca[], c: CambioDeComparado): { D: number; P: Pista[] } {
  const P: Pista[] = [];
  const a = indice(A);
  const b = indice(B);
  const otra = c.otraVariable;
  const ga = ordenDeGrupos(A);
  const gb = ordenDeGrupos(B);
  const na = Math.max(1, ga.length);
  const nb = Math.max(1, gb.length);
  const neutro = neutroDe(A);
  const dA = A.filter(esDato);
  const dB = B.filter(esDato);
  const mismaForma = c.formaA === c.formaB;
  const paso = conPaso(A, B, c);
  const G = duracionDelCambio(A, B, c) - 2 * ESPERA;
  const M = G / 2;
  const grupoDe = (lista: readonly string[], m: Marca) => (m.rol === "totalg" ? -1 : lista.indexOf(m.gc ?? ""));
  // La respuesta de una marca: su código si lo lleva aparte; si no, la marca del Total de la que nace.
  const respuesta = (m: Marca) => (m.oc !== undefined ? `c:${m.oc}` : (m.nace ?? ""));
  const llave = (m: Marca, i: number) => `${respuesta(m)}|${m.rol}|${i}`;
  const deA = new Map(dA.map((m) => [llave(m, grupoDe(ga, m)), m]));
  const deB = new Map(dB.map((m) => [llave(m, grupoDe(gb, m)), m]));
  const usados = new Set<string>();
  const porColor = POR_GRUPO.has(c.formaA) || POR_GRUPO.has(c.formaB);
  const deRespuesta = POR_RESPUESTA.has(c.formaB);
  const primero: OpcionesDeFicha["primero"] = (c.formaA === "apiladas") !== (c.formaB === "apiladas") && c.formaA !== "donas" && c.formaB !== "donas" ? "recto" : c.formaB === "calorGirado" ? "x" : "y";

  for (const m of dB) {
    const j = grupoDe(gb, m);
    const i = j < 0 ? -1 : otra ? Math.min(na - 1, Math.floor((j * na) / nb)) : ga.indexOf(gb[j]);
    const s = deA.get(llave(m, i));
    const id: Partial<Marca> = { k: m.k, rol: m.rol, nace: m.nace, g: m.g, gc: m.gc, dash: undefined };
    if (!s) {
      // Un grupo que llega con la misma pregunta (al elegir grupos la forma puede cambiar): crece en su sitio.
      if (!otra && !paso && m.f === "rect") {
        const [cx, cy] = centro(m);
        P.push({ k: m.k, z: 3, kf: [{ t: 0, m: con(m, { x: cx, y: cy, w: 0, h: 0, r: 0 }) }, { t: G, m }] });
      } else entra(P, m, G - 200, G - 40, G);
      continue;
    }
    usados.add(s.k);
    // Anillos viajan como anillos, más chicos; el color es de la respuesta, no del grupo.
    if (paso && s.f === "arc" && m.f === "arc") {
      const e0 = con(chica(s, 0.42), id);
      const e1 = con(m, { r1: e0.r1, r0: e0.r1 * (m.r0 / (m.r1 || 1)) });
      P.push({ k: m.k, z: 3, kf: [{ t: 0, m: con(s, id) }, { t: G * 0.3, m: e0 }, { t: G * 0.68, m: e1 }, { t: G, m }] });
      continue;
    }
    if (paso) {
      P.push({ k: m.k, z: 3, kf: conFicha(s, m, G, { neutroA: otra && POR_GRUPO.has(c.formaA) ? neutro : null, neutroB: otra && POR_GRUPO.has(c.formaB) ? neutro : null, primero }) });
      continue;
    }
    if (!otra) {
      P.push({ k: m.k, z: 3, kf: [{ t: 0, m: con(s, id) }, { t: G, m }] });
      continue;
    }
    // Otra pregunta: hasta la mitad, al encuentro en neutro; desde ahí, a su lugar y a su color. Si varias salen de
    // una, se separan en la mitad.
    const hermanas: number[] = [];
    for (let q = 0; q < nb; q += 1) if (Math.min(na - 1, Math.floor((q * na) / nb)) === i) hermanas.push(q);
    const p = Math.max(0, hermanas.indexOf(j));
    const primera = deB.get(llave(m, hermanas[0])) ?? m;
    const ultima = deB.get(llave(m, hermanas[hermanas.length - 1])) ?? m;
    const cm = mezclar(primera, ultima, 0.5);
    const c0 = con(mezclar(s, hermanas.length > 1 ? cm : m, 0.5), id);
    let en = c0;
    if (hermanas.length > 1 && c0.f === "rect") {
      const H = hermanas.length;
      en = c.formaB !== "calor" ? con(c0, { y: c0.y + (c0.h * p) / H, h: c0.h - (c0.h * p) / H }) : con(c0, { x: c0.x + (c0.w * p) / H, w: c0.w - (c0.w * p) / H });
    }
    const gris: Partial<Marca> = deRespuesta || !porColor ? {} : conColor(c0, neutro);
    P.push({
      k: m.k,
      z: 3,
      kf: [
        { t: 0, m: con(s, id) },
        { t: M * 0.7, m: con(mezclar(s, en, 0.7), { ...id, ...gris }) },
        { t: M, m: con(en, gris) },
        { t: M * 1.3, m: con(mezclar(en, m, 0.3), { ...id, ...gris }) },
        { t: G, m },
      ],
    });
  }
  for (const m of dA) {
    if (usados.has(m.k)) continue;
    // El grupo que se va, con la misma pregunta, se recoge en su sitio; con otra, se apaga antes de que su marca se mueva.
    if (!otra && !paso && m.f === "rect") {
      const [cx, cy] = centro(m);
      P.push({ k: `${m.k}~`, z: 3, kf: [{ t: 0, m: con(m, { k: `${m.k}~` }) }, { t: G, m: con(m, { k: `${m.k}~`, x: cx, y: cy, w: 0, h: 0, r: 0 }) }] });
    } else sale(P, m, 50);
  }

  // El Total y sus rayas: siguen a la suya; de otra forma, por la ficha.
  const totales = (L: readonly Marca[]) => L.filter((m) => m.rol === "total" || m.rol === "raya");
  const tomados = new Set<string>();
  for (const m of totales(B)) {
    let s = a.get(m.k);
    if (!s && m.oc !== undefined) s = A.find((q) => q.rol === m.rol && q.oc === m.oc && !tomados.has(q.k));
    if (!s && m.rol === "raya") s = A.find((q) => q.rol === "raya" && q.nace === m.nace && !tomados.has(q.k));
    if (!s) s = A.find((q) => q.rol === "totalg" && q.nace === m.k);
    if (!s) {
      const k0 = dA.find((q) => q.nace === m.k);
      if (k0 && !mismaForma) P.push({ k: m.k, z: 2, kf: conFicha(k0, m, G, {}) });
      else entra(P, m, G - 200, G - 40, G);
      continue;
    }
    tomados.add(s.k);
    const id: Partial<Marca> = { k: m.k, rol: m.rol, nace: m.nace };
    if (s.f === m.f && (mismaForma || esRaya(s)) && s.f !== "arc") {
      P.push({ k: m.k, z: m.rol === "raya" ? 4 : 2, kf: [{ t: 0, m: con(s, id) }, { t: G, m }] });
      continue;
    }
    if (s.f === "arc" && m.f === "arc") {
      const e0 = con(chica(s, 0.42), id);
      const e1 = con(m, { r1: e0.r1, r0: e0.r0 });
      P.push({ k: m.k, z: 2, kf: [{ t: 0, m: con(s, id) }, { t: G * 0.3, m: e0 }, { t: G * 0.68, m: e1 }, { t: G, m }] });
      continue;
    }
    P.push({ k: m.k, z: m.rol === "raya" ? 4 : 2, kf: conFicha(s, m, G, { primero }) });
  }
  for (const m of totales(A)) if (!b.has(m.k) && !tomados.has(m.k)) sale(P, m, M * 0.6);
  for (const m of A.filter((x) => x.rol === "hilo")) {
    const q = b.get(m.k);
    if (q) P.push({ k: m.k, z: 1, kf: [{ t: 0, m }, { t: G, m: q }] });
    else sale(P, m, 120);
  }
  for (const m of B.filter((x) => x.rol === "hilo" && !a.has(x.k))) entra(P, m, G - 200, G - 40, G);
  for (const p of P) if (p.kf.length > 3) p.suave = true;
  return { D: G, P };
}

/**
 * Cada marca va de su estado en `A` al de `B`, por clave (un grupo más o menos, y la retoma desde lo que se ve). Lo
 * que nace crece junto a la marca anterior de su respuesta; lo que se va se recoge ahí mismo.
 */
export function directa(A: readonly Marca[], B: readonly Marca[], D: number): { D: number; P: Pista[] } {
  const P: Pista[] = [];
  const a = indice(A);
  const b = indice(B);
  /** Dónde nace (o se recoge) `m`, que está en `L` y no en la otra: pegada a la marca anterior de su respuesta, sin grosor. */
  const enSitio = (m: Marca, L: readonly Marca[], otra: ReadonlyMap<string, Marca>): Marca | null => {
    if (m.f !== "rect") return null;
    const fila = L.filter((x) => x.rol === "dato" && x.nace === m.nace).sort((x, y) => (x.g ?? 0) - (y.g ?? 0));
    const i = fila.indexOf(m);
    let ant: Marca | undefined;
    for (let j = i - 1; j >= 0 && !ant; j -= 1) ant = otra.get(fila[j].k);
    if (!ant) {
      // El primero de su respuesta: crece en su propio sitio, desde su centro.
      const [cx, cy] = centro(m);
      return con(m, { x: cx, y: cy, w: 0, h: 0, r: 0 });
    }
    if (ant.f !== "rect") return null;
    const vertical = fila.length > 1 ? Math.abs(fila[1].y - fila[0].y) > 1 : true;
    return vertical ? con(m, { y: ant.y + ant.h, h: 0.5, r: 0 }) : con(m, { x: ant.x + ant.w, w: 0.5, r: 0, y: ant.y, h: ant.h });
  };
  for (const m of B) {
    const id: Partial<Marca> = { k: m.k, rol: m.rol, nace: m.nace, g: m.g, gc: m.gc };
    let s = a.get(m.k);
    if (!s && esDato(m)) {
      const n = a.get(m.nace ?? "");
      // Desde sin comparar (o a mitad de la vuelta): nace de la marca de su respuesta.
      s = n && n.f === m.f ? con(n, id) : (enSitio(m, B, a) ?? undefined);
    }
    if (!s && m.rol === "total") s = A.find((q) => q.rol === "totalg" && q.nace === m.k);
    if (!s && m.rol === "raya") s = A.find((q) => q.rol === "raya" && q.nace === m.nace);
    if (!s && m.rol === "hilo") s = a.get(m.nace ?? "");
    if (!s) {
      entra(P, m, D - 200, D - 40, D);
      continue;
    }
    P.push({ k: m.k, z: esDato(m) ? 3 : m.rol === "raya" ? 4 : 2, kf: [{ t: 0, m: con(s, id) }, { t: D, m }] });
  }
  for (const m of A) {
    if (b.has(m.k)) continue;
    const k = m.k.endsWith("~") ? m.k : `${m.k}~`;
    const q = esDato(m) ? (b.get(m.nace ?? "") ?? enSitio(m, A, b)) : m.rol === "hilo" ? b.get(m.nace ?? "") : B.find((x) => x.rol === "totalg" && x.nace === m.k);
    if (!q) {
      sale(P, con(m, { k: m.k.replace(/~$/, "") }), 140);
      continue;
    }
    P.push({ k, z: esDato(m) ? 3 : 2, kf: [{ t: 0, m: con(m, { k }) }, { t: D, m: con(q, { k, rol: m.rol }) }] });
  }
  return { D, P };
}

/** Lo que cambia de una comparación a otra: otra pregunta, otra forma, otros grupos, o una retoma. */
export type CambioEnElComparado = CambioDeComparado & {
  /** Las preguntas de comparar de cada lado (deciden el sentido: la vuelta es la ida al revés). */
  variableA: string;
  variableB: string;
  /** Llega a mitad de otro cambio: `A` es lo que se ve en ese cuadro. */
  retoma?: boolean;
};

/** La transición entera entre dos comparaciones, con sus esperas, lista para dibujar cuadro a cuadro. */
export function transicionEntre(A: readonly Marca[], B: readonly Marca[], c: CambioEnElComparado): Transicion {
  let g: { D: number; P: Pista[] };
  let D: number;
  if (c.retoma) {
    D = DUR.retoma;
    g = directa(A, B, D - 2 * ESPERA);
  } else if (!c.otraVariable && c.formaA === c.formaB) {
    D = DUR.simple;
    g = directa(A, B, D - 2 * ESPERA);
  } else {
    // Siempre se arma en el mismo sentido y, si hace falta, se invierte: la vuelta es el inverso exacto.
    const clave = (L: readonly Marca[], forma: string, variable: string) => `${String(ordenDeGrupos(L).length).padStart(2, "0")}|${forma}|${variable}`;
    const alReves = clave(A, c.formaA, c.variableA) > clave(B, c.formaB, c.variableB);
    g = alReves ? invertir(entre(B, A, { formaA: c.formaB, formaB: c.formaA, otraVariable: c.otraVariable })) : entre(A, B, c);
    D = g.D + 2 * ESPERA;
  }
  correr(g.P, g.D, ESPERA, D);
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

// --- Cifras que viajan ------------------------------------------------------------------------------------------

/**
 * Una cifra del dibujo con su clave: `c:<respuesta>|t` la del Total y `c:<respuesta>|<grupo>` la de un grupo, que
 * nace de la del Total (`nace`). Caja en píxeles del lugar.
 */
export type CifraMarcada = { k: string; nace?: string; x: number; y: number; w: number; h: number };

/**
 * Cómo llega cada cifra nueva: la del Total **viaja** desde la suya (la misma cifra, que se mueve y cambia de cuerpo);
 * la de cada grupo **nace** de la del Total (sale de su sitio y llega a la suya, ya con su valor, y se enciende en la
 * segunda mitad del vuelo). Nunca cuentan. Por clave; sin pareja, entra al final como cualquier texto.
 */
export function cifrasQueViajan(antes: readonly CifraMarcada[], despues: readonly CifraMarcada[]): Map<number, { de: number; como: "viaja" | "nace" }> {
  const out = new Map<number, { de: number; como: "viaja" | "nace" }>();
  const porClave = new Map(antes.map((x, i) => [x.k, i]));
  despues.forEach((x, j) => {
    const mismo = porClave.get(x.k);
    if (mismo !== undefined) out.set(j, { de: mismo, como: "viaja" });
    else if (x.nace !== undefined && porClave.has(x.nace)) out.set(j, { de: porClave.get(x.nace) as number, como: "nace" });
  });
  return out;
}

/** Cuadros de una cifra que viaja o nace: desplazamiento y escala desde la caja de antes, y su opacidad. */
export function cuadrosDeLaCifra(de: CifraMarcada, a: CifraMarcada, como: "viaja" | "nace", zoom: number): Keyframe[] {
  const dx = (de.x + de.w / 2 - (a.x + a.w / 2)) / zoom;
  const dy = (de.y + de.h / 2 - (a.y + a.h / 2)) / zoom;
  const k = a.h > 0 ? de.h / a.h : 1;
  const desde = `translate(${dx}px, ${dy}px) scale(${k})`;
  if (como === "viaja") return [{ transform: desde }, { transform: "translate(0px, 0px) scale(1)" }];
  return [
    { transform: desde, opacity: 0 },
    { opacity: 0, offset: 0.45 },
    { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
  ];
}
