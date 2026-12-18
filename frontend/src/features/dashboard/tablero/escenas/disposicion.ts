/**
 * Gráfico en foco: dónde va cada cosa (`docs/qa/diseno-grafico-en-foco-2026-11-24.md`, sección 3, con las medidas de la
 * guía del prototipo, `foco.js` y `repisa.js`). Todo en unidades de lámina (1280 x 720).
 *
 * El marco del foco sustituye a la ceja y el titular: hilo (y 20), título (y 52) y una línea fina de estado (y 110), solo
 * texto. La zona empieza en 136 y mide 448. El pie no cambia de lugar: la repisa, con los demás gráficos, va encima de su
 * línea, alineada a la derecha, en una franja propia entre la zona y el pie. Las cajas salen de la disposición, nunca del
 * contenido.
 *
 * Hasta el 2026-11-25 la repisa iba dentro del pie y la zona medía 496: la repisa pisaba el nombre del estudio y el número
 * de la escena (verificación desde el disco, 1366 y 1024). La franja de la repisa se reserva solo si la escena tiene repisa
 * o tarjeta de diferencias: sin ninguna de las dos la zona llega hasta 20 unidades sobre la línea del pie (496 de alto).
 * Con la franja siempre reservada, el foco comparado de una escala de cinco dejaba fuera "Totalmente en desacuerdo" con
 * unos 110 px libres bajo el gráfico (verificación final del 2026-11-25, 1366 y 1024). La tarjeta conserva la zona de 448:
 * su alto lo fija quien la dibuja y el gráfico a su lado termina a su misma altura.
 *
 * Hasta el 2026-11-25 bajo el título iba una fila de fichas con mandos (y 112, alto 36) y la zona empezaba en 168 con 464 de
 * alto, como en el prototipo. El dueño del producto la retiró: esos mandos ya están en la esfera del gráfico
 * (`vista/esfera/`). El gráfico ganó 32 unidades de alto.
 *
 * Archivo puro, sin store: lo comparten la app y el visor publicado. Lo prueba `disposicion.test.ts`.
 */

import { LETRA_MINIMA, type Caja, type LugarDeBloque } from "./reparto";

/** Zona del foco, de dos a la vista y de una relación. */
export const ZONA_DE_FOCO: Caja = { x: 72, y: 136, w: 1136, h: 448 };
/** La línea del pie de la escena (su borde de arriba). */
export const LINEA_DEL_PIE = 652;
/** Aire entre el fondo de la zona y la línea del pie cuando no hay franja de repisa que reservar. */
export const AIRE_SOBRE_EL_PIE = 20;

/**
 * La zona del foco de una escena: con repisa o con la tarjeta de diferencias, la de siempre (448, la franja de la repisa
 * queda reservada); sin ninguna de las dos, hasta `AIRE_SOBRE_EL_PIE` sobre la línea del pie. La franja vacía no se resta.
 */
export function zonaDeFoco(conRepisa: boolean, conTarjeta = false): Caja {
  if (conRepisa || conTarjeta) return ZONA_DE_FOCO;
  return { ...ZONA_DE_FOCO, h: LINEA_DEL_PIE - AIRE_SOBRE_EL_PIE - ZONA_DE_FOCO.y };
}
/** Ancho de la tarjeta de diferencias en foco y hueco entre columnas. */
export const TARJETA_EN_FOCO = 432;
export const HUECO_EN_FOCO = 40;
/** Canal por donde pasa la línea de una relación. */
export const CANAL_DE_RELACION = 88;
const FUENTE_DE_RELACION = 484;

/** Piezas del marco. */
export const HILO: Caja = { x: 72, y: 20, w: 1000, h: 32 };
export const TITULO_DE_FOCO: Caja = { x: 72, y: 52, w: 936, h: 56 };
/** La línea de estado: su lugar está siempre, diga algo o no (el marco no cambia con los datos). */
export const ESTADO_DE_FOCO: Caja = { x: 72, y: 110, w: 1136, h: 20 };
export const LOGO_EN_FOCO = 23;

/**
 * La repisa encima de la línea del pie, en su franja (de 584 a 652): termina en `x2`, con un ancho de pieza según cuántas
 * sean (cada una lleva el nombre y "Ver los dos" con su texto). A su izquierda, su rótulo ("También en esta escena"), de
 * ancho `rotulo`. `silueta` es el ícono de ampliar, el lugar al que vuela el gráfico que baja.
 */
export const REPISA = { x2: 1208, y: 594, h: 52, hueco: 12, anchos: [420, 330, 262] as const, rotulo: 176, silueta: { x: 14, y: 16, w: 20, h: 20 } };
export const TOPE_DE_REPISA = 3;
/** Escala desde la que la repisa se aprieta (rótulo oculto con dos o tres piezas): el nombre no cabría. */
export const ESCALA_CHICA = 0.8;

/** Letra del cuerpo de un bloque del tablero, en píxeles: la escala de un lugar es su letra entre esta. */
const LETRA_DEL_BLOQUE = 13;
const escalaDe = (letra: number) => Math.round((letra / LETRA_DEL_BLOQUE) * 100) / 100;

export type VisibleEnFoco = { clave: string; x: number; w: number; letra: number };

/** Qué gráficos se ven, con su columna y su letra mayor. Con la tarjeta queda uno solo, junto a ella. */
export function columnasDeFoco(claves: readonly string[], conTarjeta: boolean, relacion = false): VisibleEnFoco[] {
  const Z = ZONA_DE_FOCO;
  if (!claves.length) return [];
  if (conTarjeta) return [{ clave: claves[0], x: Z.x, w: Z.w - TARJETA_EN_FOCO - HUECO_EN_FOCO, letra: 21 }];
  if (claves.length === 1) return [{ clave: claves[0], x: Z.x, w: Z.w, letra: 26 }];
  if (relacion) {
    const x = Z.x + FUENTE_DE_RELACION + CANAL_DE_RELACION;
    return [
      { clave: claves[0], x: Z.x, w: FUENTE_DE_RELACION, letra: 17.5 },
      { clave: claves[1], x, w: Z.x + Z.w - x, letra: 17.5 },
    ];
  }
  const mitad = (Z.w - HUECO_EN_FOCO) / 2;
  return [
    { clave: claves[0], x: Z.x, w: mitad, letra: 18 },
    { clave: claves[1], x: Z.x + mitad + HUECO_EN_FOCO, w: mitad, letra: 18 },
  ];
}

/**
 * El lugar de cada gráfico a la vista. `conRepisa`: si la escena tiene otros gráficos en la repisa; sin ella el alto llega
 * hasta el pie (`zonaDeFoco`). Por omisión se reserva la franja, como antes.
 */
export function repartirEnFoco(claves: readonly string[], conTarjeta: boolean, relacion = false, conRepisa = true): LugarDeBloque[] {
  const zona = zonaDeFoco(conRepisa, conTarjeta);
  return columnasDeFoco(claves, conTarjeta, relacion).map((c, i) => ({
    clave: c.clave,
    x: c.x,
    y: zona.y,
    w: c.w,
    h: zona.h,
    zoom: escalaDe(c.letra),
    zoomMin: escalaDe(LETRA_MINIMA),
    principal: i === 0,
  }));
}

/** La caja de la tarjeta de diferencias en foco. */
export const cajaDeLaTarjetaEnFoco = (): Caja => ({ x: ZONA_DE_FOCO.x + ZONA_DE_FOCO.w - TARJETA_EN_FOCO, y: ZONA_DE_FOCO.y, w: TARJETA_EN_FOCO, h: ZONA_DE_FOCO.h });

/**
 * Los gráficos de la repisa: los de la escena que no están a la vista, en su orden. Con más de tres (la vista general de
 * una página), los tres que siguen al que está en foco. La pareja de la tarjeta, si hay, va primero.
 */
export function clavesDeLaRepisa(orden: readonly string[], visibles: readonly string[], pareja: string | null = null): string[] {
  let resto = orden.filter((k) => !visibles.includes(k));
  if (resto.length > TOPE_DE_REPISA) {
    const desde = orden.indexOf(visibles[0] ?? "");
    resto = [...orden.slice(desde + 1), ...orden.slice(0, Math.max(0, desde))].filter((k) => !visibles.includes(k)).slice(0, TOPE_DE_REPISA);
  }
  return pareja && !visibles.includes(pareja) ? [pareja, ...resto.filter((k) => k !== pareja)].slice(0, TOPE_DE_REPISA) : resto;
}

export type LugarEnRepisa = Caja & { silueta: Caja };

/** El lugar de la pieza `i` de `n`. Con menos piezas, cada una es más ancha para que su nombre quepa. */
export function lugarEnRepisa(i: number, n: number): LugarEnRepisa {
  const w = REPISA.anchos[Math.min(Math.max(1, n), TOPE_DE_REPISA) - 1];
  const x = REPISA.x2 - (n * w + (n - 1) * REPISA.hueco) + i * (w + REPISA.hueco);
  const s = REPISA.silueta;
  return { x, y: REPISA.y, w, h: REPISA.h, silueta: { x: x + s.x, y: REPISA.y + s.y, w: s.w, h: s.h } };
}

/** El rótulo de la repisa: a la izquierda de la primera pieza, alineado a su derecha. */
export function lugarDelRotuloDeRepisa(n: number): Caja {
  const x0 = lugarEnRepisa(0, n).x;
  return { x: x0 - REPISA.hueco - REPISA.rotulo, y: REPISA.y, w: REPISA.rotulo, h: REPISA.h };
}

/** Ancho que la base del pie puede usar con `n` piezas en la repisa: la repisa ya no va en el pie, así que sin límite. */
export const anchoDeLaBase = (_n: number): number | null => null;

/** Letra y alto de un gráfico en foco, medidos en el DOM por quien lo dibuja. */
export type MedidaDeFoco = {
  tipo: string;
  comparado: boolean;
  /** Filas que se reparten el alto. */
  filas: number;
  /** Alto natural del gráfico con su enunciado, en unidades de lámina. */
  natural: number;
  /** Letra del bloque, en unidades de lámina. */
  letra: number;
  conTarjeta: boolean;
  /** Alto del lugar del gráfico, en unidades de lámina (el de `repartirEnFoco`); sin él, el de la zona con repisa. */
  tope?: number;
};

/** Tipos que ocupan el alto entero: su dibujo crece con su caja. */
const A_TODO_EL_ALTO = new Set(["dona", "mapa_cobertura", "mapa_resultado", "radar", "lineas", "dispersion"]);

/**
 * Alto de un gráfico en foco: su alto natural más un aire por fila, hasta el de la zona. Uno corto no queda perdido arriba y
 * uno largo no se aprieta. Junto a la tarjeta, con más de dos filas, llega a su misma altura.
 */
export function altoEnFoco(m: MedidaDeFoco): number {
  const tope = m.tope && m.tope > 0 ? m.tope : ZONA_DE_FOCO.h;
  if (A_TODO_EL_ALTO.has(m.tipo) && !m.comparado) return tope;
  if (!m.filas) return Math.min(tope, m.natural);
  if (m.conTarjeta && m.filas > 2) return tope;
  const aire = m.comparado ? 1.5 : m.tipo === "escala" ? 2.6 : m.filas <= 3 ? 2.8 : 2.4;
  return Math.min(tope, m.natural + m.filas * aire * m.letra);
}

/** Dos gráficos a la vista terminan a la misma altura, salvo que uno tenga solo dos filas: estirado quedaría hueco. */
export const altoDeLaPareja = (altos: readonly number[], filas: readonly number[]): number | null => (altos.length === 2 && filas.every((n) => n !== 2) ? Math.max(...altos) : null);

/**
 * Paso de fila, en em de la letra: el alto que le toca a cada fila. La barra sale de él con el cálculo de la página
 * (`--tb-barra-grosor-proporcion`, `escenario.css`) entre los topes del foco (`foco.css`). Sin filas, el de partida.
 */
export const pasoDeFila = (alto: number, filas: number, letra: number): number => (filas > 0 && letra > 0 && alto > 0 ? Math.round((alto / filas / letra) * 100) / 100 : 1.9);

/**
 * La composición que se dibuja (prueba con un estudio real, R17): "Gráfico y texto" sin nada que poner en su columna (ni
 * cifra, ni apoyo, ni cita, ni imagen) dejaba un tercio de la lámina vacío; entonces el gráfico va a lo ancho, como "Gráfico
 * a todo el ancho". Las demás composiciones no cambian. `piezasEnLaColumna` es lo que la escena pondría en la columna.
 */
export function composicionDibujada<C extends string>(composicion: C, piezasEnLaColumna: number): C | "uno-ancho" {
  return composicion === "uno-texto" && piezasEnLaColumna <= 0 ? "uno-ancho" : composicion;
}
