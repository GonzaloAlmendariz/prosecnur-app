/**
 * Anotaciones y énfasis de una lámina (ADR 0151, etapa E7; prototipo aprobado,
 * `laminas.js`: `L.datoDe`, `L.opcionesEnfasis`, `evitarChoques`; capturas
 * `22-v17-rec-anotaciones-*`, `22-v17-rec2-w2-dato-filtro`, `22-v14-rec2-*-enfasis`).
 *
 * Una anotación guarda el CÓDIGO de lo que señala (una opción, una agrupación, una
 * pregunta de una escala o un área del mapa), nunca una posición ni el texto de la cifra:
 * su dato se lee del resultado que el motor publicó con el filtro del paso, así que
 * cambia con el filtro (W2). Elegir una celda ya publicada no es calcular.
 *
 * La colocación sin choques es geometría pura: un rótulo soltado sobre otro busca el
 * lugar libre más cercano en espiral.
 *
 * Archivo puro: sin React. Lo comparten la app y el visor publicado.
 */

import { nombreDePregunta, partesDe } from "../bloques/partes";
import { nombreDelArea, textoDelArea } from "../bloques/territorio";
import { ID_OTROS } from "../bloques/grupos";
import { formatoCasos, formatoDiferencia, formatoPorcentaje } from "../modelo/formato";
import { leerFormato } from "../modelo/formatoBloque";
import type { Bloque, Celda, MinimoCasos, Resultado, TipoAnotacion, TipoBloque } from "../modelo/tipos";

/** Una opción que se puede anotar o destacar: su código y el nombre que ve el lector. */
export type OpcionDeAncla = { codigo: string; rotulo: string };

const publicada = (c: Celda) => c.estado === "publicable" && c.valor !== null;

/**
 * Bloques cuyas filas o áreas llevan su código en el dibujo (`data-ancla`): barras,
 * múltiple, ranking, las filas de una escala y las áreas de un mapa. En los demás no hay
 * a qué anclar y no se ofrecen anotaciones ni énfasis.
 */
export const TIPOS_CON_ANCLAS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple", "ranking", "escala", "mapa_cobertura", "mapa_resultado"]);

/** Las filas que el bloque dibuja como preguntas (escala de varias preguntas): una parte por pregunta. */
function partesComoFilas(bloque: Bloque, r: Resultado) {
  const lectura = partesDe(bloque, r);
  return lectura.estado === "partes" && lectura.partes.length > 1 && bloque.tipo !== "fila_cifras" ? lectura.partes : null;
}

/**
 * Lo que se puede anotar o destacar en el bloque, en el orden en que se dibuja: las
 * preguntas de una escala, las áreas de un mapa, o las opciones y agrupaciones de una
 * pregunta. Una opción sin cifra publicada no se ofrece.
 */
export function opcionesDeAncla(bloque: Bloque, r: Resultado | null, rotulos: Readonly<Record<string, string>>): OpcionDeAncla[] {
  if (!r || !TIPOS_CON_ANCLAS.has(bloque.tipo)) return [];
  if (r.territorio) {
    return r.territorio.areas.filter((a) => a.estado !== "sin_casos").map((a) => ({ codigo: a.codigo, rotulo: nombreDelArea(a) }));
  }
  const filas = partesComoFilas(bloque, r);
  if (filas) return filas.map((p) => ({ codigo: p.clave, rotulo: nombreDePregunta(bloque, p.clave, rotulos) }));
  // Una escala de una sola pregunta es una sola barra apilada: no tiene filas que señalar.
  if (bloque.tipo === "escala") return [];
  const vistos = new Set<string>();
  const salida: OpcionDeAncla[] = [];
  for (const c of [...r.celdas, ...r.grupos]) {
    if (c.codigo === null || vistos.has(c.codigo) || c.estado === "suprimida" || c.estado === "error") continue;
    vistos.add(c.codigo);
    salida.push({ codigo: c.codigo, rotulo: c.etiqueta || "Sin rótulo" });
  }
  return salida;
}

/** "+0.6 puntos frente al total", solo cuando el motor publicó la diferencia. */
function frenteAlTotal(c: Celda | undefined): string {
  if (!c || c.diferencia === null || c.diferencia === undefined) return "";
  // `formatoDiferencia` ya escribe la unidad ("+0.6 puntos", "+1 punto").
  return `${formatoDiferencia(c.diferencia, "proporcion", 1)} frente al total`;
}

function cifraDeCelda(c: Celda, decimales: number): string {
  if (publicada(c)) return formatoPorcentaje(c.valor, decimales);
  if (c.estado === "base_insuficiente" && c.n !== null) return formatoCasos(c.n);
  return "";
}

/**
 * El dato de una anotación: el rótulo de lo señalado y la cifra que el bloque muestra
 * ahora, con la diferencia frente al total en una llamada si el motor la publicó
 * ("Vienen por razones económicas: 85 %, +0.6 puntos frente al total"). Un corchete no
 * lleva dato: solo su texto. `null` si el código ya no está en el bloque (anotación
 * huérfana, que la lámina no dibuja).
 */
export function datoDeAnotacion(
  bloque: Bloque,
  r: Resultado | null,
  ancla: string,
  tipo: TipoAnotacion,
  rotulos: Readonly<Record<string, string>>,
  minimo: MinimoCasos,
): string | null {
  if (!r) return null;
  if (tipo === "corchete") return opcionesDeAncla(bloque, r, rotulos).some((o) => o.codigo === ancla) ? "" : null;
  if (r.territorio) {
    const area = r.territorio.areas.find((a) => a.codigo === ancla);
    return area ? `${nombreDelArea(area)}: ${textoDelArea(area, "cifra", r.territorio, minimo)}` : null;
  }
  const filas = partesComoFilas(bloque, r);
  if (filas) {
    const parte = filas.find((p) => p.clave === ancla);
    if (!parte) return null;
    const nombre = nombreDePregunta(bloque, parte.clave, rotulos);
    // La cifra de la fila de una escala es su extremo (la columna de resumen, "De acuerdo o totalmente de acuerdo").
    const extremo = parte.resultado.grupos.find((g) => g.codigo !== ID_OTROS);
    const cifra = extremo ? cifraDeCelda(extremo, 0) : "";
    const dif = tipo === "llamada" ? frenteAlTotal(extremo) : "";
    return cifra ? `${nombre}: ${[cifra, dif].filter(Boolean).join(", ")}` : nombre;
  }
  const lectura = partesDe(bloque, r);
  const base = lectura.estado === "partes" && lectura.partes.length === 1 ? lectura.partes[0].resultado : r;
  const celda = [...base.celdas, ...base.grupos].find((c) => c.codigo === ancla);
  if (!celda) return null;
  const decimales = bloque.tipo === "escala" ? 0 : leerFormato(bloque.aspecto).decimales;
  const cifra = cifraDeCelda(celda, decimales);
  const dif = tipo === "llamada" && cifra ? frenteAlTotal(celda) : "";
  const nombre = celda.etiqueta || "Sin rótulo";
  return cifra ? `${nombre}: ${[cifra, dif].filter(Boolean).join(", ")}` : nombre;
}

// --- Colocación sin choques ----------------------------------------------------------------

/** Una caja en coordenadas de la lámina (1280 x 720). */
export type Caja = { x: number; y: number; w: number; h: number };

/** Márgenes de la lámina que un rótulo no pisa: 40 a los lados, 20 arriba y 60 abajo (el pie). */
export const MARGENES_DE_LAMINA = { izquierda: 40, derecha: 40, arriba: 20, abajo: 60 } as const;

/** Área de una lámina entera en la que un rótulo puede ir: la lámina menos sus márgenes. */
export const AREA_DE_LAMINA: Caja = {
  x: MARGENES_DE_LAMINA.izquierda,
  y: MARGENES_DE_LAMINA.arriba,
  w: 1280 - MARGENES_DE_LAMINA.izquierda - MARGENES_DE_LAMINA.derecha,
  h: 720 - MARGENES_DE_LAMINA.arriba - MARGENES_DE_LAMINA.abajo,
};

/** ¿La caja sale del área? */
export function fueraDelArea(a: Caja, area: Caja): boolean {
  return a.x < area.x - 0.5 || a.y < area.y - 0.5 || a.x + a.w > area.x + area.w + 0.5 || a.y + a.h > area.y + area.h + 0.5;
}

/** La caja vuelve adentro del área, sin cambiar su tamaño (si no cabe, queda pegada a la esquina de arriba a la izquierda). */
export function dentroDelArea(a: Caja, area: Caja): Caja {
  return { ...a, x: Math.max(area.x, Math.min(a.x, area.x + area.w - a.w)), y: Math.max(area.y, Math.min(a.y, area.y + area.h - a.h)) };
}

/** Distancia de un punto a una caja (0 si está dentro): el largo de la línea de una llamada hasta su dato. */
export function distanciaACaja(c: Caja, px: number, py: number): number {
  const dx = Math.max(c.x - px, 0, px - (c.x + c.w));
  const dy = Math.max(c.y - py, 0, py - (c.y + c.h));
  return Math.hypot(dx, dy);
}

/** Candidatos pegados al dato, para que la línea de una llamada sea lo más corta posible. */
export function candidatosCercanos(px: number, py: number, w: number, h: number): Caja[] {
  const d: readonly (readonly [number, number])[] = [
    [18, -18 - h], [-18 - w, -18 - h], [18, 18], [-18 - w, 18], [24, -h / 2], [-24 - w, -h / 2], [-w / 2, -24 - h], [-w / 2, 24],
  ];
  return d.map(([dx, dy]) => ({ x: px + dx, y: py + dy, w, h }));
}

/** De los candidatos que no son malos, el más cercano al dato; `null` si todos lo son. */
export function elMasCercano(candidatos: readonly Caja[], px: number, py: number, malo: (c: Caja) => boolean): Caja | null {
  let mejor: Caja | null = null;
  let distancia = Infinity;
  for (const c of candidatos) {
    if (malo(c)) continue;
    const d = distanciaACaja(c, px, py);
    if (d < distancia - 0.5) {
      mejor = c;
      distancia = d;
    }
  }
  return mejor;
}

/** Área que dos cajas comparten. */
export function areaComun(a: Caja, b: Caja): number {
  return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
}

/** De los candidatos, el que menos tapa a las cajas ocupadas; a igual, el más cercano al dato. */
export function menosTapado(candidatos: readonly Caja[], ocupadas: readonly Caja[], px: number, py: number): Caja {
  let mejor = candidatos[0];
  let costo = Infinity;
  for (const c of candidatos) {
    const tapa = ocupadas.reduce((s, o) => s + areaComun(c, o), 0);
    const k = tapa * 1000 + distanciaACaja(c, px, py);
    if (k < costo) {
      mejor = c;
      costo = k;
    }
  }
  return mejor;
}

export function chocan(a: Caja, b: Caja, separacion = 6): boolean {
  return a.x < b.x + b.w + separacion && b.x < a.x + a.w + separacion && a.y < b.y + b.h + separacion && b.y < a.y + a.h + separacion;
}

export function fueraDeLaLamina(a: Caja, ancho = 1280, alto = 720): boolean {
  const m = MARGENES_DE_LAMINA;
  return a.x < m.izquierda || a.y < m.arriba || a.x + a.w > ancho - m.derecha || a.y + a.h > alto - m.abajo;
}

/** La caja vuelve adentro de los márgenes de la lámina, sin cambiar su tamaño. */
export function dentroDeLaLamina(a: Caja, ancho = 1280, alto = 720): Caja {
  const m = MARGENES_DE_LAMINA;
  return {
    ...a,
    x: Math.min(Math.max(a.x, m.izquierda), ancho - m.derecha - a.w),
    y: Math.min(Math.max(a.y, m.arriba), alto - m.abajo - a.h),
  };
}

const DIRECCIONES: readonly (readonly [number, number])[] = [
  [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1],
];

/**
 * Lugar libre más cercano para un rótulo que choca con otros: prueba en espiral, de 22 en
 * 22 unidades y hasta 12 vueltas, sin salir de la lámina. Devuelve la misma caja si no choca
 * y `null` si no encuentra hueco.
 */
export function lugarLibre(caja: Caja, ocupadas: readonly Caja[], ancho = 1280, alto = 720): Caja | null {
  const libre = (c: Caja) => !fueraDeLaLamina(c, ancho, alto) && !ocupadas.some((o) => chocan(c, o));
  const inicio = dentroDeLaLamina(caja, ancho, alto);
  if (libre(inicio)) return inicio;
  for (let paso = 1; paso <= 12; paso += 1) {
    for (const [ux, uy] of DIRECCIONES) {
      const c = { ...inicio, x: inicio.x + ux * paso * 22, y: inicio.y + uy * paso * 22 };
      if (libre(c)) return c;
    }
  }
  return null;
}

/**
 * Lugar de partida de una llamada que nadie movió: arriba a la derecha de su dato; si no
 * cabe a la derecha va a la izquierda y si no cabe arriba va abajo (prototipo,
 * `posicionarAnotaciones`). Devuelve la esquina superior izquierda de la caja.
 */
export function lugarDeLlamada(px: number, py: number, w: number, h: number, ancho = 1280): Caja {
  const derecha = px + 46 + w <= ancho - MARGENES_DE_LAMINA.derecha;
  const arriba = py - 64 - h >= MARGENES_DE_LAMINA.arriba;
  return { x: derecha ? px + 46 : px - 46 - w, y: arriba ? py - 64 - h : py + 64, w, h };
}

/** Candidatos alrededor del dato para una llamada que choca (prototipo, `evitarChoques`). */
export function candidatosDeLlamada(px: number, py: number, w: number, h: number): Caja[] {
  const desplazamientos: readonly (readonly [number, number])[] = [
    [46, -64 - h], [-46 - w, -64 - h], [46, 64], [-46 - w, 64], [70, -h / 2], [-70 - w, -h / 2],
    [46, -120 - h], [-46 - w, -120 - h], [46, 120], [-46 - w, 120], [46, -170 - h], [-46 - w, -170 - h], [46, 170], [-46 - w, 170],
  ];
  return desplazamientos.map(([dx, dy]) => ({ x: px + dx, y: py + dy, w, h }));
}

/** Punto de la caja del rótulo del que sale la línea hacia el dato: la esquina más cercana. */
export function salidaDeLaLinea(c: Caja, px: number, py: number): { x: number; y: number } {
  return { x: c.x + c.w / 2 < px ? c.x + c.w : c.x, y: c.y + c.h / 2 < py ? c.y + c.h : c.y };
}

// --- Lugar de una llamada sin tapar el gráfico ---------------------------------------------

/** Un lugar posible para una llamada: su caja y el punto del dato al que va su línea. */
export type CandidatoDeLlamada = { caja: Caja; punto: { x: number; y: number } };

/**
 * Lugares de una llamada en el aire de su bloque (revisión del 2026-11-23: el globo tapaba la cifra de la fila de
 * arriba): a la derecha de la columna de cifras, a la altura de su fila (y un poco arriba o abajo), con la línea corta
 * desde el fin de su cifra; o encima o debajo del gráfico, con la línea hasta el dato.
 */
export function candidatosEnElAire(
  p: { x: number; y: number },
  w: number,
  h: number,
  zona: { derechaDeCifras: number; finDeLaCifra: number | null; filas: Caja | null; bloque: Caja },
): CandidatoDeLlamada[] {
  const desdeLaCifra = zona.finDeLaCifra !== null ? { x: zona.finDeLaCifra + 6, y: p.y } : p;
  const x = zona.derechaDeCifras + 22;
  const salida: CandidatoDeLlamada[] = [
    { caja: { x, y: p.y - h / 2, w, h }, punto: desdeLaCifra },
    { caja: { x, y: p.y - h - 6, w, h }, punto: desdeLaCifra },
    { caja: { x, y: p.y + 6, w, h }, punto: desdeLaCifra },
  ];
  if (zona.filas) {
    const izquierda = Math.max(zona.bloque.x, Math.min(p.x - w / 2, zona.bloque.x + zona.bloque.w - w));
    salida.push({ caja: { x: izquierda, y: zona.filas.y - h - 12, w, h }, punto: p });
    salida.push({ caja: { x: izquierda, y: zona.filas.y + zona.filas.h + 12, w, h }, punto: p });
  }
  return salida;
}

/** Cuánto tapa una caja a una lista de cajas (área en común, con un margen de separación). */
function tapa(c: Caja, cajas: readonly Caja[], margen: number): number {
  const ampliada = { x: c.x - margen, y: c.y - margen, w: c.w + 2 * margen, h: c.h + 2 * margen };
  return cajas.reduce((s, o) => s + areaComun(ampliada, o), 0);
}

/**
 * El lugar de una llamada: de los candidatos que no salen del área ni tocan un texto (cifra, rótulo, titular, otra
 * llamada) ni una marca del gráfico, el más cercano a su dato. Si ninguno queda libre, el que menos texto tapa (nunca
 * uno sobre una cifra si hay otro que no la tapa), después el que menos marcas tapa y, a igual, el más cercano.
 */
export function elegirLugarDeLlamada(
  candidatos: readonly CandidatoDeLlamada[],
  textos: readonly Caja[],
  marcas: readonly Caja[],
  area: Caja,
): CandidatoDeLlamada {
  let mejor: CandidatoDeLlamada | null = null;
  let distancia = Infinity;
  for (const c of candidatos) {
    if (fueraDelArea(c.caja, area) || textos.some((o) => chocan(c.caja, o, 2)) || marcas.some((o) => chocan(c.caja, o, 2))) continue;
    const d = distanciaACaja(c.caja, c.punto.x, c.punto.y);
    if (d < distancia - 0.5) {
      mejor = c;
      distancia = d;
    }
  }
  if (mejor) return mejor;
  let costo = Infinity;
  let elegido = candidatos[0];
  for (const c of candidatos) {
    const caja = dentroDelArea(c.caja, area);
    const k = tapa(caja, textos, 2) * 1e6 + tapa(caja, marcas, 2) * 1e2 + distanciaACaja(caja, c.punto.x, c.punto.y);
    if (k < costo) {
      costo = k;
      elegido = { caja, punto: c.punto };
    }
  }
  return elegido;
}
