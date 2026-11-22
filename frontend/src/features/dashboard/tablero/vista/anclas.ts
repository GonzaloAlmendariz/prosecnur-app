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
