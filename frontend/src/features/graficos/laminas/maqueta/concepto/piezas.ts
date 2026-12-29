// Las piezas de un dibujo conceptual: texto, rectángulos de datos, trazos y círculos, en unidades de la hoja (780 de ancho
// en un MacBook). Puro: los dibujos las arman y `ConceptoRanura` las pinta.

import { formatoConteo } from "../../../../../lib/formatoNumero";
import { cortarTexto, medirTexto, renglones } from "./medirTexto";

/** Ninguna letra de la maqueta baja de aquí (px de la hoja a su tamaño real). */
export const LETRA_MINIMA = 13;
/** Filas que se leen de un vistazo; el resto se dice ("y 3 más"). */
export const MAX_FILAS = 6;

export const TINTA = {
  texto: "var(--maqueta-tinta, var(--pulso-text))",
  suave: "var(--pulso-text-muted)",
  mejor: "var(--pulso-success-fg)",
  peor: "var(--pulso-danger-fg)",
  aviso: "var(--pulso-warn-fg)",
  claro: "var(--pulso-surface)",
  principal: "var(--maqueta-principal, var(--pulso-primary))",
  pista: "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 10%, var(--pulso-surface))",
  linea: "color-mix(in srgb, var(--maqueta-principal, var(--pulso-primary)) 22%, var(--pulso-surface))",
} as const;

export type Caja = { x: number; y: number; w: number; h: number };
export type RectPieza = Caja & { color: string; borde?: string };
export type Pieza =
  | { tipo: "texto"; x: number; y: number; texto: string; z: number; color: string; peso: number; ancla: "start" | "middle" | "end"; cifra?: boolean; giro?: boolean; halo?: boolean }
  /** Rectángulo de marco: pista, celda, línea. No se mueve. */
  | ({ tipo: "marco"; rx?: number } & RectPieza)
  /** Los rectángulos de una fila de datos, que crecen juntos desde su origen. */
  | { tipo: "datos"; eje: "x" | "y"; ox: number; oy: number; orden: number; rects: RectPieza[] }
  | { tipo: "trazo"; d: string; color: string; grosor: number; relleno?: string; opacidad?: number; dato?: boolean }
  | { tipo: "punto"; x: number; y: number; r: number; color: string; mitad?: boolean }
  | { tipo: "torta"; x: number; y: number; r: number; hueco: number; partes: { v: number; color: string }[] }
  /** El área de una barra con su rótulo: une la barra con su celda en la tabla de variables. */
  | ({ tipo: "zona"; fila: string } & Caja)
  | { tipo: "mapa"; caja: Caja; vista: [number, number]; areas: { d: string; color: string }[]; entero?: boolean };

type OpcionesTexto = { color?: string; peso?: number; ancla?: "start" | "middle" | "end"; cifra?: boolean; max?: number;
  /** Un borde del color del fondo: el texto que pasa sobre una línea se sigue leyendo. */
  halo?: boolean };

/** Renglones que entran en un alto: dos sin aire; desde el tercero, con aire hasta la fila vecina. Cinco como máximo. */
export const renglonesQueCaben = (alto: number, z: number): number => {
  const paso = z * 1.2;
  return Math.min(5, Math.max(alto >= paso * 2 ? 2 : 1, Math.floor((alto - 8) / paso)));
};

export class Trazador {
  readonly piezas: Pieza[] = [];
  /** El bloque que se dibuja, en una lámina de varios: entra a la clave de cada barra. */
  bloqueActual = 0;
  /** Una línea entre temas: solo si el gráfico la pide (`filete_temas`), como en la lámina. */
  filete = false;
  /** Dónde empieza el gráfico, como parte del ancho (lamina_inicio.R): el mismo en todas las láminas de un gráfico. */
  inicio: number | null = null;
  /** Dónde empieza si todos sus rótulos entran ahí en una línea. */
  inicioCorto: number | null = null;
  constructor(readonly familia: string, readonly maxFilas: number = MAX_FILAS) {}

  zona(fila: string, c: Caja): void { this.piezas.push({ tipo: "zona", fila, ...c }); }

  ancho(t: string, z: number, peso = 400): number { return medirTexto(t, z, peso, this.familia); }

  texto(x: number, y: number, t: string, z: number, o: OpcionesTexto = {}): void {
    const peso = o.peso ?? 400;
    const s = o.max !== undefined ? cortarTexto(t, o.max, z, peso, this.familia) : t;
    if (s) this.piezas.push({ tipo: "texto", x, y, texto: s, z, color: o.color ?? TINTA.texto, peso, ancla: o.ancla ?? "start", ...(o.cifra ? { cifra: true } : {}), ...(o.halo ? { halo: true } : {}) });
  }

  /** ¿El texto sale cortado en ese ancho y ese alto? */
  seCorta(t: string, max: number, alto: number, z: number, peso = 400): boolean {
    return renglones(t, max, z, peso, renglonesQueCaben(alto, z), this.familia).some((l) => l.endsWith("…") && !t.endsWith("…"));
  }

  /** Renglones centrados en `y`; caben los que entran en `alto`. */
  bloque(x: number, y: number, t: string, max: number, alto: number, z = 14, o: OpcionesTexto = {}): void {
    const paso = z * 1.2;
    const L = renglones(t, max, z, o.peso ?? 400, renglonesQueCaben(alto, z), this.familia);
    L.forEach((l, i) => this.texto(x, y + z * 0.35 + (i - (L.length - 1) / 2) * paso, l, z, o));
  }

  marco(x: number, y: number, w: number, h: number, color: string, extra: { rx?: number; borde?: string } = {}): void {
    if (w > 0 && h > 0) this.piezas.push({ tipo: "marco", x, y, w, h, color, ...extra });
  }

  datos(eje: "x" | "y", ox: number, oy: number, orden: number, rects: RectPieza[]): void {
    const con = rects.filter((r) => r.w > 0 && r.h > 0);
    if (con.length) this.piezas.push({ tipo: "datos", eje, ox, oy, orden, rects: con });
  }

  /** Leyenda centrada, en los renglones que haga falta, apoyada en `yBase`. Devuelve lo que ocupa de alto. */
  leyenda(items: readonly { rotulo: string; color: string }[], x0: number, x1: number, yBase: number, maxFilas = 2): number {
    const z = LETRA_MINIMA, sep = 18, W = x1 - x0;
    const an = items.map((it) => Math.min(W, 19 + this.ancho(it.rotulo, z)));
    const filas: number[][] = [[]];
    let w = 0;
    items.forEach((_, i) => {
      if (w && w + sep + an[i] > W) { filas.push([]); w = 0; }
      filas[filas.length - 1].push(i);
      w += (w ? sep : 0) + an[i];
    });
    if (filas.length > maxFilas) return 0;   // no cabe: sin leyenda antes que recortada a medias (M4)
    filas.forEach((f, k) => {
      let x = (x0 + x1 - f.reduce((a, i) => a + an[i], 0) - sep * (f.length - 1)) / 2;
      const y = yBase - (filas.length - 1 - k) * 19;
      for (const i of f) {
        this.marco(x, y - 11, 12, 12, items[i].color, { rx: 2 });
        this.texto(x + 19, y, items[i].rotulo, z, { max: an[i] - 18 });
        x += an[i] + sep;
      }
    });
    return filas.length * 19 + 5;
  }
}

/** Alto que ocuparía la leyenda sin pintarla. */
export function altoLeyenda(items: readonly { rotulo: string; color: string }[], x0: number, x1: number, familia: string): number {
  return items.length ? new Trazador(familia).leyenda(items, x0, x1, 0) : 0;
}

export const suma = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0);
export const plural = (n: number, uno: string, varios: string): string => `y ${n} ${n === 1 ? uno : varios} más`;

/** Las respuestas con la cifra mayor: si empatan, el panel chico las nombra a todas y no elige una. */
export function mayores<T extends { rotulo: string; v: number; cifra: string }>(filas: readonly T[]): { filas: T[]; cifra: string; rotulo: string } {
  const max = filas.reduce((a, b) => (b.v > a.v ? b : a), filas[0]), con = filas.filter((f) => f.cifra === max.cifra);
  return { filas: con, cifra: max.cifra, rotulo: con.length === 1 ? max.rotulo : con.length === 2 ? `${con[0].rotulo} y ${con[1].rotulo}` : `${formatoConteo(con.length)} opciones con la misma cifra` };
}

/** La figura del panel chico: la cifra grande y su rótulo debajo o, si no hay alto, al lado. */
export function figura(t: Trazador, x: number, c: Caja, cifra: string, rotulo: string): void {
  const y = c.y + c.h / 2, w = c.x + c.w - x;
  if (c.h < 66) {
    t.texto(x, y + 8, cifra, 24, { peso: 700, cifra: true });
    const a = t.ancho(cifra, 24, 700) + 12;
    t.bloque(x + a, y, rotulo, w - a, c.h, 14, { color: TINTA.suave });
    return;
  }
  const z = c.h >= 78 && c.w >= 200 ? 30 : 22;
  t.texto(x, y + z * 0.12, cifra, z, { peso: 700, cifra: true });
  t.bloque(x, y + z * 0.12 + 19, rotulo, w, c.h / 2 - 12, 14, { color: TINTA.suave });
}

/** Dónde va cada punto a lo alto: al centro y, si pisa a otro, al sitio libre más cercano dentro de la fila. */
export function enjambre(xs: readonly number[], d: number, tope: number): number[] {
  const puestos: { x: number; y: number }[] = [];
  return xs.map((x) => {
    const opciones = [0];
    for (let q = d; q <= tope; q += d) opciones.push(-q, q);
    const y = opciones.find((o) => !puestos.some((p) => Math.abs(p.x - x) < d && Math.abs(p.y - o) < d)) ?? 0;
    puestos.push({ x, y });
    return y;
  });
}
