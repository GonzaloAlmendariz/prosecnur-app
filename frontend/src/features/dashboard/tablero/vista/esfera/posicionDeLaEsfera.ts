/**
 * Dónde va cada herramienta del menú de esfera (prototipo aprobado, `radial-posicion.js`; guía de comparar, "Menú de
 * esfera"). Medidas en px de pantalla.
 *
 * Cada herramienta es un círculo con su nombre encima o debajo, del lado de afuera: su huella es la unión de las dos
 * cajas. Se prueban radios, hasta tres anillos, los tramos de arco donde una herramienta cabe entera y los ángulos de
 * inicio dentro de cada tramo; un reparto con dos huellas a menos del hueco no existe. Gana el de menor penalización por
 * px2 (salirse del contenedor 400, tapar un control 60, un texto 3, un dato 1) y, a igualdad, el radio menor. Se lee de
 * arriba abajo. Si no entran sin tapar un control, las últimas pasan a "Más".
 *
 * Archivo puro y sin importaciones: no toca nodos ni sabe de gráficos, para que el visor publicado lo use con sus propias
 * acciones. Lo prueba `posicionDeLaEsfera.test.ts` con las comprobaciones del prototipo (`probar-radial.cjs`).
 */

export type Caja = { x: number; y: number; w: number; h: number };
export type TipoDeObstaculo = "dato" | "texto" | "control";
export type Obstaculo = Caja & { tipo: TipoDeObstaculo };
export type Esquina = "abajo-derecha" | "abajo-izquierda" | "arriba-izquierda" | "arriba-derecha";
/** Ancho de un texto en px con la letra dada (en la app, `measureText`). */
export type MedirTexto = (texto: string, letra: number) => number;

export type MedidasDeLaEsfera = { lado: number; hueco: number; letra: number; maxNombre: number; esfera: number };

export type EntradaDeLaEsfera = Partial<MedidasDeLaEsfera> & {
  centro: { x: number; y: number };
  /** `detalle`: lo que la herramienta tiene puesto; la lista lo dice debajo del nombre. */
  items: readonly { rotulo: string; detalle?: string }[];
  caja: Caja;
  obstaculos?: readonly Obstaculo[];
  ancho: MedirTexto;
  /** Esfera de esquina: las herramientas se abren en el cuarto de círculo hacia adentro. */
  esquina?: Esquina;
  /**
   * Antes que dos anillos, un solo arco con "Más" (la app: con muchas herramientas, dos anillos se leen como un zigzag).
   * Sin ella, la regla del prototipo.
   */
  unAnillo?: boolean;
  /** En la lista: el título del panel (el nivel que se ve). */
  titulo?: string;
  /** En la lista: ninguna herramienta lleva icono (una lista de preguntas), así que no hay círculo. */
  sinIconos?: boolean;
  /** Tope de anillos que se prueban (uso interno de `unAnillo`). */
  maxAnillos?: number;
};

export type Huella = { c: Caja; n: Caja; u: Caja };
export type Puntaje = { fuera: number; control: number; texto: number; dato: number };
export type Puesto = Huella & { i: number; x: number; y: number; r: number; ang: number; arriba: boolean; anillo: number; t: Puntaje & { p: number } };
export type NombreDeHerramienta = { lineas: string[]; w: number; h: number };

export type Colocacion = {
  v: number;
  /** Radio del anillo de afuera. */
  rr: number;
  puestos: Puesto[];
  puntaje: Puntaje;
  radio: number;
  anillos: number;
  entre: number;
  centro: { x: number; y: number };
  its: NombreDeHerramienta[];
  esfera: number;
  lado: number;
  hueco: number;
  letra: number;
  /** Cuántas de las pedidas se ven; con menos, la última es "Más". */
  visibles: number;
};

export const ROTULO_MAS = "Más";

const RAD = Math.PI / 180;
export const PESO = { fuera: 400, control: 60, texto: 3, dato: 1 };
export const inter = (a: Caja, b: Caja, g: number): boolean => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
export const area = (a: Caja, b: Caja): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const fuera = (a: Caja, c: Caja): number => a.w * a.h - area(a, c);

/** Nombre en una o dos líneas: la partición más angosta. */
export function partir(rot: string, ancho: MedirTexto, letra: number, max: number): string[] {
  if (ancho(rot, letra) <= max) return [rot];
  const p = rot.split(" ");
  let mejor = [rot];
  let w = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(" ");
    const b = p.slice(i).join(" ");
    const m = Math.max(ancho(a, letra), ancho(b, letra));
    if (m < w) {
      w = m;
      mejor = [a, b];
    }
  }
  return mejor;
}

/** Huella de una herramienta: círculo y nombre. `arriba` decide de qué lado va el nombre. */
export function huella(x: number, y: number, it: { w: number; h: number }, lado: number, arriba: boolean): Huella {
  const r = lado / 2;
  const w = it.w;
  const h = it.h;
  const c = { x: x - r, y: y - r, w: lado, h: lado };
  const n = { x: x - w / 2, y: arriba ? y - r - 3 - h : y + r + 3, w, h };
  const x0 = Math.min(c.x, n.x);
  const y0 = Math.min(c.y, n.y);
  return { c, n, u: { x: x0, y: y0, w: Math.max(c.x + c.w, n.x + n.w) - x0, h: Math.max(c.y + c.h, n.y + n.h) - y0 } };
}
const tocan = (a: Huella, b: Huella, g: number): boolean => inter(a.c, b.c, g) || inter(a.c, b.n, 3) || inter(a.n, b.c, 3) || inter(a.n, b.n, 6);

const suma = <T>(l: readonly T[], f: (x: T) => number): number => l.reduce((a, x) => a + f(x), 0);

type Tramo = { ini: number; span: number; lleno?: boolean };
type Mejor = { p: number; l: Puesto[] };
type Contexto = {
  centro: { x: number; y: number };
  caja: Caja;
  lado: number;
  hueco: number;
  arco: [number, number] | null;
  cerca: Obstaculo[];
  controles: Obstaculo[];
  duro: boolean;
  tramos: Map<number, Tramo[]>;
  anillos: Map<string, Mejor | null>;
};

function penal(h: Huella, o: Contexto): Puntaje & { p: number } {
  const t = { fuera: 0, control: 0, texto: 0, dato: 0 };
  for (const b of [h.c, h.n]) {
    t.fuera += fuera(b, o.caja);
    for (const x of o.cerca) {
      const a = area(b, x);
      if (a) t[x.tipo] += a;
    }
  }
  return { ...t, p: t.fuera * PESO.fuera + t.control * PESO.control + t.texto * PESO.texto + t.dato * PESO.dato };
}

/** Tramos del círculo de radio r donde la herramienta más grande cabe sin salirse ni tapar un control (si `o.duro`). */
function tramos(o: Contexto, r: number, W: number, H: number): Tramo[] {
  const N = 90;
  const libre: boolean[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i * 360) / N;
    if (o.arco && ((((a - o.arco[0]) % 360) + 360) % 360) > o.arco[1] + 0.01) {
      libre.push(false);
      continue;
    }
    const s = Math.sin(a * RAD);
    const h = huella(o.centro.x + r * Math.cos(a * RAD), o.centro.y + r * s, { w: W, h: H }, o.lado, s < -0.2);
    let bien = !PESO.fuera || (fuera(h.c, o.caja) < 0.5 && fuera(h.n, o.caja) < 0.5);
    if (bien && o.duro && PESO.control)
      for (const x of o.controles)
        if (inter(h.c, x, 0) || inter(h.n, x, 0)) {
          bien = false;
          break;
        }
    libre.push(bien);
  }
  if (libre.every(Boolean)) return [{ ini: 0, span: 360, lleno: true }];
  const out: Tramo[] = [];
  const k = libre.findIndex((v, i) => v && !libre[(i + N - 1) % N]);
  if (k < 0) return out;
  for (let i = 0; i < N; ) {
    const q = (k + i) % N;
    if (!libre[q]) {
      i++;
      continue;
    }
    let m = 0;
    while (m < N && libre[(q + m) % N]) m++;
    out.push({ ini: (q * 360) / N, span: ((m - 1) * 360) / N });
    i += m;
  }
  return out;
}

const poner = (o: Contexto, it: NombreDeHerramienta, i: number, r: number, ang: number, a: number): Puesto => {
  const s = Math.sin(ang * RAD);
  const x = o.centro.x + r * Math.cos(ang * RAD);
  const y = o.centro.y + r * s;
  const arriba = s < -0.2;
  return { ...huella(x, y, it, o.lado, arriba), i, x, y, r, ang, arriba, anillo: a, t: { fuera: 0, control: 0, texto: 0, dato: 0, p: 0 } };
};

/**
 * m herramientas en el mejor lugar de un anillo, o `null`. Se ponen en fila desde un extremo, cada una lo más cerca que
 * el espacio permite de la anterior; después se prueba dónde empieza la fila dentro del tramo.
 */
function anillo(o: Contexto, its: readonly NombreDeHerramienta[], desde: number, m: number, r: number, W: number, H: number, a: number): Mejor | null {
  const g = Math.max(0.6, 3 / r / RAD);
  // Se lee de arriba abajo: si el arco sube, las herramientas van en orden inverso.
  let rev = false;
  const cual = (i: number) => desde + (rev ? m - 1 - i : i);
  const fila = (ini: number, fin: number): Puesto[] | null => {
    const l: Puesto[] = [];
    let ang = ini;
    for (let i = 0; i < m; i++) {
      let h = poner(o, its[cual(i)], cual(i), r, ang, a);
      let tope = 0;
      while (l.length && (tocan(h, l[l.length - 1], o.hueco) || (l.length > 1 && tocan(h, l[l.length - 2], o.hueco)))) {
        ang += g;
        if (ang > fin + 0.01 || tope++ > 400) return null;
        h = poner(o, its[cual(i)], cual(i), r, ang, a);
      }
      if (ang > fin + 0.01) return null;
      l.push(h);
      ang += g;
    }
    return l;
  };
  let mejor: Mejor | null = null;
  const juzgar = (l: Puesto[], lleno = false) => {
    let p = 0;
    for (const h of l) {
      h.t = penal(h, o);
      p += h.t.p;
    }
    if (!lleno && m > 1) {
      const a0 = l.find((h) => h.i === desde);
      const z0 = l.find((h) => h.i === desde + m - 1);
      if (a0 && z0 && a0.y > z0.y + 12) p += 400;
    }
    if (!mejor || p < mejor.p - 0.5) mejor = { p, l };
  };
  const ts = o.tramos.get(r) ?? tramos(o, r, W, H);
  o.tramos.set(r, ts);
  for (const t of ts) {
    if (t.lleno) {
      const st = 360 / m;
      for (let q = 0; q < 6; q++) {
        const l: Puesto[] = [];
        let bien = true;
        for (let i = 0; i < m && bien; i++) {
          const h = poner(o, its[desde + i], desde + i, r, -90 + (st * q) / 6 + st * i, a);
          if (l.some((x) => tocan(h, x, o.hueco))) bien = false;
          l.push(h);
        }
        if (bien) juzgar(l, true);
      }
      if (m > 2)
        for (let q = 0; q < 12; q++) {
          const l = fila(q * 30, q * 30 + 300);
          if (l && !tocan(l[0], l[m - 1], o.hueco)) juzgar(l);
        }
      continue;
    }
    for (rev of [false, true]) {
      const base = fila(t.ini, t.ini + t.span);
      if (!base) continue;
      if (!rev && base[0].y > base[m - 1].y + 12) continue;
      if (rev && base[0].y < base[m - 1].y - 12) continue;
      juzgar(base);
      const suelto = t.ini + t.span - base[m - 1].ang;
      for (let q = 1; q <= 4 && suelto > 1; q++) {
        const l = fila(t.ini + (suelto * q) / 4, t.ini + t.span);
        if (l) juzgar(l);
      }
    }
    rev = false;
  }
  return mejor;
}

/** Cómo se reparten n herramientas en k anillos: el de adentro lleva menos. */
function repartos(n: number, k: number): number[][] {
  if (k === 1) return [[n]];
  const out: number[][] = [];
  if (k === 2) {
    for (let a = Math.max(1, Math.ceil(n * 0.25)); a <= Math.floor(n * 0.5); a++) out.push([a, n - a]);
  } else
    for (let a = Math.max(1, Math.ceil(n * 0.12)); a <= Math.floor(n / 3); a++)
      for (let b = Math.max(a, Math.floor(n * 0.28)); b <= Math.ceil(n * 0.4); b++) if (n - a - b >= b) out.push([a, b, n - a - b]);
  return out;
}

const ARCO_DE_ESQUINA: Readonly<Record<Esquina, number>> = { "abajo-derecha": 180, "abajo-izquierda": 270, "arriba-izquierda": 0, "arriba-derecha": 90 };

export function colocar(entrada: EntradaDeLaEsfera): Omit<Colocacion, "visibles"> | null {
  const lado = entrada.lado ?? 44;
  const hueco = entrada.hueco ?? 10;
  const letra = entrada.letra ?? 11.5;
  const maxNombre = entrada.maxNombre ?? 78;
  const esfera = entrada.esfera || 44;
  const its: NombreDeHerramienta[] = entrada.items.map((it) => {
    const L = partir(it.rotulo, entrada.ancho, letra, maxNombre);
    return { lineas: L, w: Math.max(...L.map((s) => entrada.ancho(s, letra))) + 12, h: L.length * Math.round(letra * 1.22) + 4 };
  });
  // La esfera misma queda dentro del contenedor.
  const mg = esfera / 2 + 4;
  const { caja } = entrada;
  const centro = { x: Math.min(caja.x + caja.w - mg, Math.max(caja.x + mg, entrada.centro.x)), y: Math.min(caja.y + caja.h - mg, Math.max(caja.y + mg, entrada.centro.y)) };
  const n = its.length;
  const W = Math.max(...its.map((i) => i.w));
  const H = Math.max(...its.map((i) => i.h));
  const rMin = esfera / 2 + lado / 2 + hueco;
  const entre = lado + H + hueco + 6;
  const e = { x: centro.x - esfera / 2, y: centro.y - esfera / 2, w: esfera, h: esfera };
  const cerca = (entrada.obstaculos ?? []).filter((x) => x.w > 0 && x.h > 0);
  const o: Contexto = {
    centro,
    caja,
    lado,
    hueco,
    arco: entrada.esquina ? [ARCO_DE_ESQUINA[entrada.esquina], 90] : null,
    cerca,
    controles: cerca.filter((x) => x.tipo === "control"),
    duro: true,
    tramos: new Map(),
    anillos: new Map(),
  };
  type Hallado = Omit<Colocacion, "visibles" | "centro" | "its" | "esfera" | "lado" | "hueco" | "letra">;
  let mejor: Hallado | null = null;
  // Leído desde una función: TS no sigue la asignación dentro de los bucles anidados.
  const hallado0 = (): Hallado | null => mejor;
  // Con un lugar ya hallado, se deja de buscar al llegar al tope de pruebas.
  let cuentas = 0;
  // Primero sin tapar ningún control; si de ninguna manera entran, el lugar que menos tapa.
  for (const duro of [true, false]) {
    if (mejor) break;
    o.duro = duro;
    o.tramos = new Map();
    o.anillos = new Map();
    const RTOPE = entrada.esquina ? 420 : 330;
    for (let k = 1; k <= Math.min(n > 4 ? 3 : 1, entrada.maxAnillos ?? 3); k++) {
      for (const partes of repartos(n, k)) {
        let hallado: number | null = null;
        for (let r1 = rMin; r1 + entre * (k - 1) <= RTOPE; r1 += 14) {
          if ((hallado != null && r1 > hallado + 80) || (mejor && cuentas > 150)) break;
          const l: Puesto[] = [];
          let p = 0;
          let d = 0;
          let bien = true;
          for (let a = 0; a < k && bien; a++) {
            const ck = `${d}|${partes[a]}|${r1 + entre * a}`;
            if (!o.anillos.has(ck)) {
              cuentas++;
              o.anillos.set(ck, anillo(o, its, d, partes[a], r1 + entre * a, W, H, a));
            }
            const q = o.anillos.get(ck);
            if (!q) {
              bien = false;
              break;
            }
            l.push(...q.l);
            p += q.p;
            d += partes[a];
          }
          if (!bien) continue;
          for (let i = 0; i < n && bien; i++) {
            if (inter(l[i].n, e, 2) || inter(l[i].c, e, 2)) bien = false;
            for (let j = i + 1; j < n && bien; j++) if (tocan(l[i], l[j], o.hueco)) bien = false;
          }
          if (!bien) continue;
          if (hallado == null) hallado = r1;
          const rr = r1 + entre * (k - 1);
          if (!mejor || p < mejor.v - 0.5 || (p <= mejor.v + 0.5 && rr < mejor.rr))
            mejor = {
              v: p,
              rr,
              puestos: l,
              puntaje: { fuera: suma(l, (h) => h.t.fuera), control: suma(l, (h) => h.t.control), texto: suma(l, (h) => h.t.texto), dato: suma(l, (h) => h.t.dato) },
              radio: r1,
              anillos: k,
              entre,
            };
        }
      }
      // Un anillo alcanza si no hay que irse lejos; si el radio pasa de 240, se prueban más anillos.
      const m = hallado0();
      if (m && (m.rr <= 240 || k === 2)) break;
    }
  }
  const fin = hallado0();
  return fin ? { ...fin, centro, its, esfera, lado, hueco, letra } : null;
}

/** Medidas según el ancho del contenedor: en angosto, herramientas y espacio menores; nunca bajo 44 px. */
export const medidas = (w: number, tactil = false): MedidasDeLaEsfera =>
  w < 760 ? { lado: 44, hueco: 8, letra: 11, maxNombre: 70, esfera: 44 } : { lado: tactil ? 48 : 46, hueco: 12, letra: 11.5, maxNombre: 80, esfera: 44 };

/** El punto más despejado de una zona, para abrir con el teclado. */
export function despejado(zona: Caja, obst: readonly Obstaculo[], lado: number): { x: number; y: number } {
  let mejor: { s: number; x: number; y: number } | null = null;
  const N = 7;
  for (let i = 1; i < N; i++)
    for (let j = 1; j < N; j++) {
      const x = zona.x + (zona.w * i) / N;
      const y = zona.y + (zona.h * j) / N;
      const c = { x: x - lado / 2, y: y - lado / 2, w: lado, h: lado };
      let s = 0;
      for (const b of obst) s += area(c, b) * (b.tipo === "control" ? 9 : b.tipo === "texto" ? 2 : 1);
      s += Math.hypot(x - zona.x - zona.w / 2, y - zona.y - zona.h / 2) * 0.5;
      if (!mejor || s < mejor.s) mejor = { s, x, y };
    }
  return mejor ? { x: mejor.x, y: mejor.y } : { x: zona.x + zona.w / 2, y: zona.y + zona.h / 2 };
}

/** Si no entran todas sin tapar un control, las últimas pasan a "Más", que abre el resto en el mismo sitio. */
export function colocarOAgrupar(entrada: EntradaDeLaEsfera): Colocacion | null {
  const r = colocar({ ...entrada });
  const n = entrada.items.length;
  const limpia = <Q extends Pick<Colocacion, "puntaje">>(q: Q | null): q is Q => !!q && q.puntaje.fuera < 1 && q.puntaje.control < 1;
  // Un solo arco con "Más", con tantas herramientas como quepan, antes que dos anillos.
  if (entrada.unAnillo && !entrada.esquina && !(limpia(r) && r.anillos === 1)) {
    for (let v = n - 2; v >= 5; v -= 1) {
      const q = colocar({ ...entrada, maxAnillos: 1, items: entrada.items.slice(0, v).concat([{ rotulo: ROTULO_MAS }]) });
      if (limpia(q) && q.anillos === 1) return { ...q, visibles: v };
    }
  }
  if (limpia(r) && (r.anillos < 3 || entrada.esquina)) return { ...r, visibles: n };
  for (const v of [n - 2, 7, 6, 5].filter((x, i, l) => x < n - 1 && x >= 4 && l.indexOf(x) === i)) {
    const q = colocar({ ...entrada, items: entrada.items.slice(0, v).concat([{ rotulo: ROTULO_MAS }]) });
    if (q && q.puntaje.fuera < 1 && q.puntaje.control < 1 && q.anillos < 3) return { ...q, visibles: v };
  }
  return r ? { ...r, visibles: n } : null;
}
