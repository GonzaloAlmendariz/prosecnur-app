// =============================================================================
// Siluetas de las piezas: la forma de cada pieza se dibuja con un SVG medido sobre su caja.
// Port fiel de `silueta()` y `radioValor()` del prototipo aprobado (tmp/revamp-armador-piezas/index.html).
// Valor en píldora, condición en hexágono, requisito con muesca arriba y lengüeta abajo, cabecera con lomo curvo,
// bloque en C con boca para requisitos, y huecos punteados con la misma forma.
// Funciones puras: lo que el prototipo leía del DOM llega en `OpcionesSilueta`.
// =============================================================================

export type TipoSilueta =
  | "valor" | "hueco-valor" | "condicion" | "hueco-condicion" | "grupo" | "marco-valor"
  | "sombrero-fantasma" | "sombrero-plano" | "panel" | "bloque" | "fantasma" | "fantasma-panel" | "sombrero" | "c";

export const TIPOS_SILUETA: readonly TipoSilueta[] = [
  "valor", "hueco-valor", "condicion", "hueco-condicion", "grupo", "marco-valor",
  "sombrero-fantasma", "sombrero-plano", "panel", "bloque", "fantasma", "fantasma-panel", "sombrero", "c",
];

/** Lo que la silueta necesita saber de su elemento. */
export type OpcionesSilueta = {
  /** Ficha de la paleta o miniatura: muesca y lengüeta más chicas. */
  chica?: boolean;
  /** Pieza de valor en varias líneas, con un hijo alto o ficha de pregunta: rectángulo redondeado. */
  redondeado?: boolean;
  /** Marco del resultado unido a la pestaña del cálculo: esquina superior izquierda recta. */
  unido?: boolean;
  /** Bloque en C: alto de la cabecera, de la boca y si la boca termina en un requisito (no en el fantasma). */
  cab?: number;
  boca?: number;
  ocupada?: boolean;
};

const MU = { x: 18, w: 30, d: 7, r: 9, lomo: 16, espina: 18 };
const MU_CHICA = { x: 7, w: 14, d: 3.5, r: 5, espina: 9, lomo: 8 };

/** Radio máximo de una píldora de una línea y de un valor que crece. */
export const RADIO_VALOR_MAX = 22;
export const RADIO_VALOR_VARIAS = 16;

/**
 * Radio de una pieza de valor: píldora mientras es de una línea; rectángulo redondeado (16) cuando crece en varias
 * filas o tiene un hijo alto. Nunca pasa de 22 ni de la mitad del alto.
 */
export function radioValor(h: number, redondeado: boolean): number {
  return Math.min(h / 2, redondeado ? RADIO_VALOR_VARIAS : RADIO_VALOR_MAX);
}

/** Ruta SVG (atributo `d`) de la silueta `tipo` para una caja de `w` por `h`. */
export function silueta(tipo: TipoSilueta, w: number, h: number, o: OpcionesSilueta = {}): string {
  const chica = o.chica === true;
  const M = chica ? MU_CHICA : MU;
  const X = M.x, W = M.w, d = M.d, r = M.r;
  const R = Math.min(r, h / 2);
  const st = chica ? 2 : 5;
  const notchTop = `H${X} l${st},${d} h${W - 2 * st} l${st},-${d}`;
  const tabBot = `H${X + W} l-${st},${d} h-${W - 2 * st} l-${st},-${d}`;
  const rect = (top: string, bottom: string) =>
    `M.5,${R} Q.5,.5 ${R},.5 ${top} H${w - R} Q${w - 0.5},.5 ${w - 0.5},${R} V${h - R} Q${w - 0.5},${h - 0.5} ${w - R},${h - 0.5} ${bottom} H${R} Q.5,${h - 0.5} .5,${h - R} Z`;
  const redondo = (q: number) =>
    `M${q},.5 H${w - q} Q${w - 0.5},.5 ${w - 0.5},${q} V${h - q} Q${w - 0.5},${h - 0.5} ${w - q},${h - 0.5} H${q} Q.5,${h - 0.5} .5,${h - q} V${q} Q.5,.5 ${q},.5 Z`;
  switch (tipo) {
    case "valor":
    case "hueco-valor": {
      const q = radioValor(h, o.redondeado === true), a = q - 0.5;
      return `M${q},.5 H${w - q} A${a},${a} 0 0 1 ${w - 0.5},${q} V${h - q} A${a},${a} 0 0 1 ${w - q},${h - 0.5} H${q} A${a},${a} 0 0 1 .5,${h - q} V${q} A${a},${a} 0 0 1 ${q},.5 Z`;
    }
    case "condicion":
    case "hueco-condicion": {
      const a = Math.min(h / 2, 14);
      return `M${a},.5 H${w - a} L${w - 0.5},${h / 2} L${w - a},${h - 0.5} H${a} L.5,${h / 2} Z`;
    }
    // Hexágono grande: las puntas crecen con el alto para que siga leyéndose como condición.
    case "grupo": {
      const a = Math.min(h / 2, 14 + (h - 40) * 0.12);
      return `M${a},.5 H${w - a} L${w - 0.5},${h / 2} L${w - a},${h - 0.5} H${a} L.5,${h / 2} Z`;
    }
    case "marco-valor": {
      const q = Math.min(20, h / 2);
      // Debajo de la pestaña del cálculo, la esquina superior izquierda es recta: pestaña y marco son una sola forma.
      const tl = o.unido ? 0 : q;
      return `M${tl ? tl : 0.5},.5 H${w - q} Q${w - 0.5},.5 ${w - 0.5},${q} V${h - q} Q${w - 0.5},${h - 0.5} ${w - q},${h - 0.5} H${q} Q.5,${h - 0.5} .5,${h - q} V${tl ? tl : 0.5} ${tl ? `Q.5,.5 ${tl},.5` : ""} Z`;
    }
    case "sombrero-fantasma": {
      const L = MU.lomo;
      return `M.5,${L + R} C.5,${L * 0.2} 40,.5 80,.5 C110,.5 125,${L * 0.6} 140,${L} H${w - R} Q${w - 0.5},${L} ${w - 0.5},${L + R} V${h - R} Q${w - 0.5},${h - 0.5} ${w - R},${h - 0.5} H${R} Q.5,${h - 0.5} .5,${h - R} Z`;
    }
    // Pestaña del cálculo: abierta por abajo, se une al marco del resultado.
    case "sombrero-plano": {
      const L = MU.lomo;
      return `M.5,${h + 1} V${L + R} C.5,${L * 0.2} 40,.5 80,.5 C110,.5 125,${L * 0.6} 140,${L} H${w - R} Q${w - 0.5},${L} ${w - 0.5},${L + R} V${h + 1}`;
    }
    case "panel":
    case "fantasma-panel":
      return redondo(Math.min(12, h / 2));
    case "bloque":
      return rect(notchTop, tabBot);
    case "fantasma":
      return rect(notchTop, "");
    case "sombrero": {
      const L = MU.lomo;
      return `M.5,${L + R} C.5,${L * 0.2} 40,.5 80,.5 C110,.5 125,${L * 0.6} 140,${L} H${w - R} Q${w - 0.5},${L} ${w - 0.5},${L + R} V${h - R} Q${w - 0.5},${h - 0.5} ${w - R},${h - 0.5} ${tabBot} H${R} Q.5,${h - 0.5} .5,${h - R} Z`;
    }
    case "c": {
      const cab = o.cab ?? h - 21;
      const boca = o.boca ?? 10;
      const s = M.espina, y1 = cab, y2 = cab + boca;
      const n1 = chica ? "" : `H${s + X + W} l-${st},${d} h-${W - 2 * st} l-${st},-${d}`;
      const n2 = chica || !o.ocupada ? "" : `H${s + X} l${st},${d} h${W - 2 * st} l${st},-${d}`;
      // Radios que caben: las esquinas de la boca no pasan de la mitad de su alto, ni las del brazo de la mitad del suyo.
      const ri = Math.max(1, Math.min(R, (y2 - y1) / 2 - 0.5));
      const rb = Math.max(1, Math.min(R, (h - y2) / 2 - 0.5));
      const rc = Math.max(1, Math.min(R, y1 / 2 - 0.5));
      return `M.5,${rc} Q.5,.5 ${rc},.5 ${notchTop} H${w - rc} Q${w - 0.5},.5 ${w - 0.5},${rc} V${y1 - ri} Q${w - 0.5},${y1} ${w - ri},${y1} ${n1} H${s + ri} Q${s},${y1} ${s},${y1 + ri} V${y2 - ri} Q${s},${y2} ${s + ri},${y2} ${n2} H${w - rb} Q${w - 0.5},${y2} ${w - 0.5},${y2 + rb} V${h - rb} Q${w - 0.5},${h - 0.5} ${w - rb},${h - 0.5} ${tabBot} H${rb} Q.5,${h - 0.5} .5,${h - rb} Z`;
    }
  }
}

/** Siluetas con contorno punteado: el largo del contorno se reparte en tramos enteros. */
export function esPunteada(tipo: string): boolean {
  return /^(fantasma|hueco|sombrero-fantasma)/.test(tipo);
}

/** Coordenada SVG con dos decimales como máximo (no es una cifra para personas). */
const centesimas = (n: number): string => String(Math.round(n * 100) / 100);

/** Guion y desfase para que el punteado cierre parejo sobre un contorno de largo `L`. */
export function punteado(tipo: string, L: number): { dasharray: string; dashoffset: string } {
  const paso = tipo === "fantasma" ? 10 : 8;
  const n = Math.max(4, Math.round(L / paso));
  const t = L / n;
  return { dasharray: `${centesimas(t * 0.5)} ${centesimas(t * 0.5)}`, dashoffset: centesimas(t * 0.25) };
}

/**
 * Una pieza de valor pasa a "varias líneas" cuando sus hijos visibles no comparten fila (centros a más de 8 px) o
 * alguno mide más de 48 px de alto.
 */
export function estaEnVariasLineas(hijos: { top: number; alto: number }[]): boolean {
  const visibles = hijos.filter((h) => h.alto > 0);
  const centros = visibles.map((h) => h.top + h.alto / 2);
  const variasFilas = centros.length > 1 && Math.max(...centros) - Math.min(...centros) > 8;
  return variasFilas || visibles.some((h) => h.alto > 48);
}
