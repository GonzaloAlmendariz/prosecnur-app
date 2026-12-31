/**
 * Reparto de la zona de evidencia de una escena según su composición (prototipo aprobado,
 * `tmp/revamp-recorridos/js/escenario.js`, `R.COMPOSICIONES` y `componer`).
 *
 * La escena mide 1280 x 720 y tiene un marco constante: titular arriba, zona de evidencia al
 * centro, pie con la base abajo. Cada composición reparte la zona en columnas (fracciones de su
 * ancho) y celdas; cada bloque recibe una caja fija y se vuelve a dibujar dentro de ella con la
 * presentación de lámina. Las cajas salen del rol y de la composición, nunca del contenido (C2): la misma escena
 * da el mismo reparto con cualquier cifra. Dentro de su caja el bloque crece hasta llenarla, entre la escala
 * mayor de su lugar (`zoom`) y la menor legible en sala (`zoomMin`), y queda centrado (`ajuste.ts`), como el
 * prototipo, que agrandaba la letra del bloque hasta su tope.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import type { Composicion } from "../modelo/composiciones";
import type { Posicion } from "../modelo/tipos";

export const ANCHO_DE_ESCENA = 1280;
export const ALTO_DE_ESCENA = 720;

export type Caja = { x: number; y: number; w: number; h: number };

/** Zona de evidencia: entre el titular y el pie, con la cabecera más alta (título de dos líneas o con subtítulo largo). */
export const ZONA: Caja = { x: 72, y: 196, w: 1136, h: 436 };
/** Alto de una línea del titular en su escalón mayor (`marco.ts`): 38 x 1.16. */
const LINEA_DEL_TITULAR = 48;
/** Alto del subtítulo libre con su aire. */
const LINEA_DEL_SUBTITULO = 24;
/** Letras del titular que entran de sobra en una línea de 1000 a su escalón mayor. Uno más largo reserva dos líneas. */
export const LETRAS_POR_LINEA = 46;

/**
 * La zona de evidencia de una escena según lo que diga su cabecera: el título de una línea no deja reservada la segunda
 * (el gráfico empezaba a más de 100 unidades del título y usaba la mitad de la lámina). Sale del texto que escribió el
 * analista, nunca de las cifras (C2): la escena da la misma zona con cualquier dato. `escala` es la del titular en el
 * estilo del recorrido (`--lam-tit-escala`). `arriba` es
 * lo que se reserva sobre los gráficos (la leyenda común). El fondo de la zona no se mueve.
 */
export function zonaDeLaEscena({ titular, subtitulo, escala = 1, arriba = 0 }: { titular: string; subtitulo: string; escala?: number; arriba?: number }): Caja {
  const lineas = titular.trim().length * escala > LETRAS_POR_LINEA ? 2 : 1;
  const sobra = (lineas === 1 ? LINEA_DEL_TITULAR : 0) - (subtitulo.trim() ? LINEA_DEL_SUBTITULO : 0) - Math.max(0, escala - 1) * LINEA_DEL_TITULAR;
  const sube = Math.max(0, Math.round(sobra)) - arriba;
  return { ...ZONA, y: ZONA.y - sube, h: ZONA.h + sube };
}

/** Área segura de la capa libre (imagen y formas): todo menos los márgenes. */
export const AREA_SEGURA: Caja = { x: 72, y: 44, w: 1136, h: 608 };
/** Alto que la franja de texto toma al pie de la zona. */
export const ALTO_DE_FRANJA = 72;
/** Hueco entre filas y entre columnas. */
export const HUECO_V = 26;
const HUECO_H = 48;
/** Ancho que se reserva a la derecha de un bloque anotado (la anotación cuelga de su cifra). */
export const RESERVA_DE_ANOTACION = 150;

type Columna = { x: number; w: number; zoom: number };

/** Letra de cuerpo de un bloque del tablero, en píxeles (`--pulso-type-body-size`). */
const LETRA_DEL_BLOQUE = 13;
/** Letra menor legible en sala, en píxeles de escena (prototipo, `LETRA_MIN` más un escalón: 12 queda chico a 960). */
export const LETRA_MINIMA = 14;
/** Escala mayor de un lugar: la letra de partida de su columna en el prototipo, con un cuarto más para crecer. */
const escala = (letra: number) => Math.round(((letra * 1.25) / LETRA_DEL_BLOQUE) * 100) / 100;
export const ZOOM_MINIMO = Math.round((LETRA_MINIMA / LETRA_DEL_BLOQUE) * 100) / 100;
/**
 * Con la tarjeta de diferencias y varios gráficos, la letra puede bajar a la del prototipo aprobado (12): cada gráfico
 * muestra todas sus opciones antes que una letra mayor con filas fuera.
 */
export const LETRA_MINIMA_CON_LATERAL = 12;
export const ZOOM_MINIMO_CON_LATERAL = Math.round((LETRA_MINIMA_CON_LATERAL / LETRA_DEL_BLOQUE) * 100) / 100;
type Definicion = { columnas: (division: number | null) => Columna[]; celdas: readonly (readonly [number, number])[]; texto?: (division: number | null) => { x: number; w: number }; alineadas?: boolean };

const g = HUECO_H / ZONA.w;
const mitad = (1 - g) / 2;
const tercio = (1 - 2 * g) / 3;
/** Proporción de la columna principal, con su valor de partida. */
const prop = (d: number | null, partida: number) => (d === null ? partida : Math.min(0.75, Math.max(0.3, d)));

/**
 * Las composiciones del catálogo (`modelo/composiciones.ts`) con sus columnas y celdas
 * `[columna, fila]` en orden: la primera celda es la del bloque principal.
 */
const DEFINICIONES: Readonly<Record<Exclude<Composicion, "pagina">, Definicion>> = {
  "uno-texto": {
    columnas: (d) => [{ x: 0, w: prop(d, 0.62), zoom: escala(21) }],
    celdas: [[0, 0]],
    texto: (d) => ({ x: prop(d, 0.62) + g, w: 1 - prop(d, 0.62) - g }),
  },
  "uno-ancho": { columnas: () => [{ x: 0, w: 1, zoom: escala(21) }], celdas: [[0, 0]] },
  "dos-lado": { columnas: () => [{ x: 0, w: mitad, zoom: escala(18) }, { x: mitad + g, w: mitad, zoom: escala(18) }], celdas: [[0, 0], [1, 0]] },
  "dos-sobre": { columnas: () => [{ x: 0, w: 1, zoom: escala(15) }], celdas: [[0, 0], [0, 1]] },
  "dos-principal": {
    columnas: (d) => [{ x: 0, w: prop(d, 0.6), zoom: escala(18) }, { x: prop(d, 0.6) + g, w: 1 - prop(d, 0.6) - g, zoom: escala(15) }],
    celdas: [[0, 0], [1, 0]],
  },
  "tres-principal": {
    columnas: (d) => [{ x: 0, w: prop(d, 0.54), zoom: escala(20) }, { x: prop(d, 0.54) + g, w: 1 - prop(d, 0.54) - g, zoom: escala(14) }],
    celdas: [[0, 0], [1, 0], [1, 1]],
  },
  "tres-fila": { columnas: () => [0, 1, 2].map((i) => ({ x: i * (tercio + g), w: tercio, zoom: escala(15) })), celdas: [[0, 0], [1, 0], [2, 0]] },
  "cuatro-rejilla": { columnas: () => [{ x: 0, w: mitad, zoom: escala(14) }, { x: mitad + g, w: mitad, zoom: escala(14) }], celdas: [[0, 0], [1, 0], [0, 1], [1, 1]], alineadas: true },
  "cuatro-principal": {
    columnas: (d) => [{ x: 0, w: prop(d, 0.54), zoom: escala(17) }, { x: prop(d, 0.54) + g, w: 1 - prop(d, 0.54) - g, zoom: escala(12.5) }],
    celdas: [[0, 0], [1, 0], [1, 1], [1, 2]],
  },
  comparacion: { columnas: (d) => [{ x: 0, w: prop(d, 0.5) - g / 2, zoom: escala(18) }, { x: prop(d, 0.5) + g / 2, w: 1 - prop(d, 0.5) - g / 2, zoom: escala(18) }], celdas: [[0, 0], [1, 0]] },
};

/**
 * Composición con la tarjeta de diferencias a la derecha (diseño del menú de una opción, "Cómo se reacomoda la escena";
 * contrato E3, 21.5): un gráfico toma todo el ancho que queda, dos van lado a lado, tres en uno principal y dos
 * secundarios y cuatro en dos por dos. La comparación se queda igual; la vista general de la página se reduce
 * (`repartirPagina` con la zona que queda). La usan la tarjeta en vivo y la guardada.
 */
export function composicionConLateral(c: Exclude<Composicion, "pagina">): Exclude<Composicion, "pagina"> {
  switch (c) {
    case "uno-texto":
    case "uno-ancho":
      return "uno-ancho";
    case "dos-sobre":
    case "dos-principal":
    case "dos-lado":
      return "dos-lado";
    case "tres-fila":
    case "tres-principal":
      return "tres-principal";
    case "cuatro-principal":
    case "cuatro-rejilla":
      return "cuatro-rejilla";
    default:
      return c;
  }
}

/**
 * Lugar de un bloque: su caja, la escala mayor con que puede crecer (`zoom`) y la menor legible (`zoomMin`). Con la
 * tarjeta de diferencias, `zoomPreferido` es la menor de siempre: se baja de ella solo si sin eso quedan opciones fuera.
 */
export type LugarDeBloque = Caja & { clave: string; zoom: number; zoomMin: number; zoomPreferido?: number; principal: boolean; tenue?: boolean };

export type RepartoDeEscena = {
  bloques: LugarDeBloque[];
  /** Columna de texto junto al gráfico (`uno-texto`), o `null`. */
  texto: Caja | null;
  /** Franja de texto al pie de la zona, o `null` si la escena no lleva nada ahí. */
  franja: Caja | null;
};

export type PedidoDeReparto = {
  composicion: Exclude<Composicion, "pagina">;
  /** Claves de los bloques en orden: el principal primero (o el lado a, en una comparación). */
  claves: readonly string[];
  division: number | null;
  /** Hay piezas en la franja al pie: la zona de los bloques se acorta. */
  conFranja: boolean;
  /** Claves de los bloques anotados: se les reserva el ancho de la anotación. */
  anotadas?: ReadonlySet<string>;
  /**
   * Fracción del ancho de la zona que toma una columna a la derecha (la tarjeta de diferencias de Presentar), o 0. Los
   * bloques se reparten en lo que queda con la misma composición; un bloque solo toma todo ese ancho.
   */
  lateral?: number;
  /** La zona de la escena (`zonaDeLaEscena`). Sin ella, la de la cabecera más alta. No aplica con la columna lateral. */
  zona?: Caja;
};

/** Hueco entre la zona de los bloques y la columna lateral. */
export const HUECO_LATERAL = 40;

/** La zona de los bloques y la caja de la columna lateral, con la columna del ancho `fraccion` de la zona. */
export function zonaConLateral(fraccion: number): { zona: Caja; lateral: Caja | null } {
  if (!(fraccion > 0)) return { zona: ZONA, lateral: null };
  const ancho = Math.round(ZONA.w * fraccion);
  return {
    zona: { ...ZONA, w: ZONA.w - ancho - HUECO_LATERAL },
    lateral: { x: ZONA.x + ZONA.w - ancho, y: ZONA.y, w: ancho, h: ZONA.h },
  };
}

/** El reparto de una composición de bloques. Las claves que sobran (más que celdas) no se colocan. */
export function repartir({ composicion, claves, division, conFranja, anotadas, lateral = 0, zona = ZONA }: PedidoDeReparto): RepartoDeEscena {
  const conLateral = lateral > 0;
  const Z = conLateral ? zonaConLateral(lateral).zona : zona;
  // Con la columna lateral, un bloque solo toma todo el ancho que queda, sin columna de texto.
  const def = DEFINICIONES[conLateral ? composicionConLateral(composicion) : composicion];
  const columnas = def.columnas(division);
  const zoomMin = conLateral && claves.length > 1 ? ZOOM_MINIMO_CON_LATERAL : ZOOM_MINIMO;
  const altoZona = Z.h - (conFranja ? ALTO_DE_FRANJA + HUECO_V / 2 : 0);
  const usadas = def.celdas.slice(0, claves.length);
  const filasDe = (c: number) => Math.max(1, usadas.filter(([cc]) => cc === c).length);
  const filasTotales = Math.max(1, ...usadas.map(([, f]) => f + 1));
  const bloques = claves.slice(0, def.celdas.length).map((clave, i): LugarDeBloque => {
    const [c, f] = def.celdas[i];
    const col = columnas[c];
    // En la rejilla alineada todas las filas miden lo mismo; si no, cada columna reparte su alto entre sus bloques.
    const filas = def.alineadas ? filasTotales : filasDe(c);
    const alto = (altoZona - (filas - 1) * HUECO_V) / filas;
    const reserva = anotadas?.has(clave) ? Math.min(RESERVA_DE_ANOTACION, col.w * Z.w * 0.3) : 0;
    return {
      clave,
      x: Z.x + col.x * Z.w,
      y: Z.y + f * (alto + HUECO_V),
      w: col.w * Z.w - reserva,
      h: alto,
      zoom: Math.max(col.zoom, ZOOM_MINIMO),
      zoomMin,
      ...(zoomMin < ZOOM_MINIMO ? { zoomPreferido: ZOOM_MINIMO } : {}),
      principal: i === 0,
    };
  });
  const t = def.texto?.(division) ?? null;
  return {
    bloques,
    texto: t ? { x: Z.x + t.x * Z.w, y: Z.y, w: t.w * Z.w, h: altoZona } : null,
    franja: conFranja ? { x: Z.x, y: Z.y + altoZona + HUECO_V / 2, w: Z.w, h: ALTO_DE_FRANJA } : null,
  };
}

/** Un bloque de la página con su lugar en la rejilla del tablero. */
export type BloqueEnPagina = { clave: string; posicion: Posicion; encendido: boolean };

const COLUMNAS_DE_PAGINA = 12;
const HUECO_DE_PAGINA = 10;
/** Alto de un bloque atenuado de la vista general: el de su nombre en una línea, con su relleno. */
const ALTO_DE_LUGAR = 26;
/** Con la tarjeta de diferencias, los bloques atenuados y sus huecos se estrechan: el alto va a las opciones encendidas. */
const ALTO_DE_LUGAR_CON_LATERAL = 22;
const HUECO_CON_LATERAL = 6;
/** En la vista general, los bloques encendidos no bajan de 12 px de letra; los atenuados sí pueden (no se leen). */
const ZOOM_MINIMO_DE_PAGINA = Math.round((12 / LETRA_DEL_BLOQUE) * 100) / 100;
/** Con toda la página a la vista es un panorama: antes de cortar un bloque, su letra baja a 9. */
const ZOOM_MINIMO_DE_PANORAMA = Math.round((9 / LETRA_DEL_BLOQUE) * 100) / 100;
/** Con la tarjeta, un escalón menos (11) antes que dejar opciones fuera. */
const ZOOM_MINIMO_DE_PAGINA_CON_LATERAL = Math.round((11 / LETRA_DEL_BLOQUE) * 100) / 100;

/**
 * Vista general de la página (`pagina`): todos sus bloques en su lugar de la rejilla del tablero, estirada a la zona
 * de evidencia entera. Las columnas se reparten el ancho por igual. Las filas de la página sin ningún bloque encendido
 * miden lo justo para que cada bloque atenuado que las cruza muestre su nombre (`ALTO_DE_LUGAR`); las filas con un
 * bloque encendido se reparten el resto, así los encendidos dibujan su gráfico legible sin cambiar el orden de la página. Sin bloques
 * listados (o todos), el alto se reparte por la raíz del alto de cada bloque: una página larga estirada a la escena
 * dejaba a los bloques bajos (una fila de cifras) sin lugar ni para su número; ahora los altos ceden y los bajos caben.
 */
export function repartirPagina(bloques: readonly BloqueEnPagina[], Z: Caja = ZONA): RepartoDeEscena {
  if (!bloques.length) return { bloques: [], texto: null, franja: null };
  const conLateral = Z.w < ZONA.w;
  const huecoV = conLateral ? HUECO_CON_LATERAL : HUECO_DE_PAGINA;
  const altoDeLugar = conLateral ? ALTO_DE_LUGAR_CON_LATERAL : ALTO_DE_LUGAR;
  const filas = Math.max(1, ...bloques.map((b) => b.posicion.fila + b.posicion.alto));
  const parcial = bloques.some((b) => b.encendido) && bloques.some((b) => !b.encendido);
  const encendida = Array.from({ length: filas }, (_, f) => bloques.some((b) => b.encendido && f >= b.posicion.fila && f < b.posicion.fila + b.posicion.alto));
  const nEncendidas = encendida.filter(Boolean).length;
  const cubren = (f: number) => bloques.filter((b) => f >= b.posicion.fila && f < b.posicion.fila + b.posicion.alto);
  // Una fila sin encendidos mide lo que necesita el bloque atenuado más bajo que la cruza para su nombre, repartido
  // entre sus filas: un bloque atenuado mide ALTO_DE_LUGAR, sea de 2 filas o de 6.
  const atenuada = (f: number) => Math.max(0, ...cubren(f).map((b) => (altoDeLugar + huecoV) / Math.max(1, b.posicion.alto)));
  const reparte = !parcial || nEncendidas === 0;
  const fijas = reparte ? 0 : encendida.reduce((s, e, f) => (e ? s : s + atenuada(f)), 0);
  // Peso de una fila: el del bloque más bajo que la cruza (raíz de su alto, repartida entre sus filas); un hueco pesa como la menor.
  const pesos = encendida.map((_, f) => Math.max(0, ...cubren(f).map((b) => 1 / Math.sqrt(Math.max(1, b.posicion.alto)))));
  const menor = Math.min(...pesos.filter((p) => p > 0));
  const peso = pesos.map((p) => p || menor);
  const pesoTotal = peso.reduce((a, b) => a + b, 0);
  const alto = encendida.map((e, f) => (reparte ? (Z.h * peso[f]) / pesoTotal : e ? Math.max(0, Z.h - fijas) / nEncendidas : atenuada(f)));
  const arriba = (f: number) => alto.slice(0, f).reduce((a, b) => a + b, 0);
  const columna = Z.w / COLUMNAS_DE_PAGINA;
  const hueco = HUECO_DE_PAGINA / 2;
  return {
    bloques: bloques.map((b) => {
      const tenue = parcial && !b.encendido;
      const y0 = arriba(b.posicion.fila);
      const y1 = arriba(b.posicion.fila + b.posicion.alto);
      return {
        clave: b.clave,
        x: Z.x + b.posicion.col * columna + hueco,
        y: Z.y + y0 + huecoV / 2,
        w: Math.max(0, b.posicion.ancho * columna - 2 * hueco),
        h: Math.max(0, y1 - y0 - huecoV),
        zoom: escala(13),
        zoomMin: tenue ? 0.55 : conLateral ? ZOOM_MINIMO_DE_PAGINA_CON_LATERAL : reparte ? ZOOM_MINIMO_DE_PANORAMA : ZOOM_MINIMO_DE_PAGINA,
        principal: false,
        tenue,
      };
    }),
    texto: null,
    franja: null,
  };
}

/** ¿Dos cajas se pisan? Se toleran bordes que se tocan. */
export function sePisan(a: Caja, b: Caja): boolean {
  return a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
}

/** ¿La caja queda dentro de otra? */
export function dentroDe(a: Caja, b: Caja): boolean {
  return a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.w <= b.x + b.w + 0.5 && a.y + a.h <= b.y + b.h + 0.5;
}
