/**
 * De qué opción es la cifra de una Cifra destacada o de un Hallazgo (revisión metodológica del 2026-11-24, M8). La
 * opción es fija: la frase escrita del hallazgo no cambia con el filtro, así que la cifra tampoco cambia de opción.
 *
 * - Con `aspecto.codigo`, esa opción o agrupación. Si ya no está en la lista de la pregunta, un aviso con su causa;
 *   nunca se vuelve a la más frecuente. Suprimida o sin casos con el filtro, la cifra lo dice sin saltar a otra.
 * - Sin código (un documento guardado antes de fijarla), la más frecuente del total sin el filtro del lector, estable
 *   al filtrar y siempre nombrada. Sale del mismo resultado si su corte es solo el filtro fijo del bloque y de la
 *   página, o del total sin ningún filtro que el motor publica con "comparar con el total" si el bloque no tiene filtro
 *   fijo. Si no se puede conocer ese total, no hay cifra y se dice por qué.
 * - Empates: el orden del cuestionario (la lista de la pregunta, o el de las celdas). Una opción que no es respuesta
 *   (No sabe, No responde: las no sustantivas de la lista) nunca es la más frecuente.
 * - Un conteo, una media o un promedio no son de una opción.
 * - Sobre un cruce ("Barras por grupos") el motor no publica el total: la cifra es la del grupo donde la opción es
 *   mayor (sin opción guardada, la mayor de todas) y siempre nombra la opción, el grupo y sus casos.
 *
 * El editor fija la opción en cuanto se crea o edita el bloque (`opcionParaFijar`), contra el total sin filtro.
 *
 * Elige celdas que publicó el motor; no calcula ninguna. Archivo puro: lo prueba `opcionDeLaCifra.test.ts`.
 */

import type { ContextoDeBloque } from "../modelo/contratoVista";
import { fijosDe } from "../modelo/corteDeBloque";
import { formatoCasos } from "../modelo/formato";
import type { Bloque, Celda, Filtro, Resultado } from "../modelo/tipos";
import { codigoDelAspecto } from "./BloqueMarco";
import { conRespuestas, pesoDeCelda } from "./valorDeCelda";

export type OpcionDeLaCifra =
  /** El bloque no muestra una opción (conteo, media, promedio). */
  | { tipo: "medida" }
  /** La opción guardada en el bloque. */
  | { tipo: "fija"; codigo: string }
  /** Sin opción guardada: la más frecuente del total sin el filtro del lector. */
  | { tipo: "mas_frecuente"; codigo: string }
  /** De un cruce: la opción en uno de sus grupos. */
  | { tipo: "de_grupo"; codigo: string; segmento: string }
  /** No hay cifra: la causa, para escribirla. */
  | { tipo: "sin_opcion"; causa: string };

export const CAUSA_SIN_TOTAL = "Sin opción fijada: con este filtro no se sabe cuál es la más frecuente.";
export const CAUSA_TOTAL_PROTEGIDO = "Opción mayor no disponible: hay opciones sin cifra.";
export const CAUSA_SIN_RESPUESTAS = "Sin opción fijada: el total no tiene respuestas.";
export const CAUSA_SIN_GRUPO = "Ningún grupo tiene una cifra publicada de esta opción.";
export const CAUSA_YA_NO_EXISTE = "La opción elegida ya no está entre las respuestas de la pregunta: elige otra en el panel.";

const DE_UNA_OPCION = new Set(["frecuencia", "multiple"]);

type ContextoDeLaOpcion = Pick<ContextoDeBloque, "minimo" | "listas" | "filtroDePagina" | "territorio">;

const clave = (fs: readonly Pick<Filtro, "variable" | "codigo">[]) =>
  fs
    .map((f) => `${f.variable}=${f.codigo}`)
    .sort()
    .join("+");

/**
 * El total sin el filtro del lector, si el bloque lo tiene: el mismo resultado cuando su corte es solo el filtro fijo
 * (del bloque y de la página), o el total sin ningún filtro del motor si el bloque no tiene filtro fijo. `null` si no.
 */
export function totalSinElFiltro(bloque: Bloque, r: Resultado, contexto: Pick<ContextoDeLaOpcion, "filtroDePagina" | "territorio">): Resultado | null {
  const fijos = fijosDe(bloque, { filtro: contexto.filtroDePagina ?? null }, contexto.territorio ?? null);
  if (clave(r.corte) === clave(fijos)) return r;
  if (!fijos.length && r.total && !r.total.corte.length) return r.total;
  return null;
}

/** ¿El total tiene opciones sin cifra que podrían ser la mayor? (la regla de `Cifra.mayorDesconocida`, sobre el total). */
function mayorOculta(t: Resultado, suprimir: number): boolean {
  if (t.celdas.some((c) => c.estado === "base_insuficiente" || c.estado === "error")) return true;
  if (!t.celdas.some((c) => c.estado === "suprimida")) return false;
  if (t.corte.length > 0) return true;
  const mayor = Math.max(0, ...t.celdas.map((c) => (c.estado === "publicable" ? (c.n ?? 0) : 0)));
  return mayor < suprimir;
}

/**
 * La más frecuente de un total: entre las opciones publicadas con respuestas y que son respuesta (no las no
 * sustantivas), la de mayor valor publicado (`pesoDeCelda`); en un empate, la primera en el orden del cuestionario.
 */
export function masFrecuenteDelTotal(t: Resultado, variable: string | null, contexto: Pick<ContextoDeLaOpcion, "minimo" | "listas">): { codigo: string } | { causa: string } {
  if (mayorOculta(t, contexto.minimo.suprimir)) return { causa: CAUSA_TOTAL_PROTEGIDO };
  const lista = variable ? contexto.listas?.[variable] : undefined;
  const fuera = new Set(lista?.noSustantivas ?? []);
  const orden = new Map((lista?.opciones ?? []).map((c, i) => [c, i]));
  const lugar = (c: Celda, i: number) => (c.codigo !== null && orden.has(c.codigo) ? (orden.get(c.codigo) ?? i) : orden.size + i);
  const candidatas = t.celdas
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.codigo !== null && c.segmento_codigo === null && !fuera.has(c.codigo) && conRespuestas(c));
  if (!candidatas.length) return { causa: CAUSA_SIN_RESPUESTAS };
  candidatas.sort((a, b) => pesoDeCelda(b.c) - pesoDeCelda(a.c) || lugar(a.c, a.i) - lugar(b.c, b.i));
  return { codigo: candidatas[0].c.codigo as string };
}

/** ¿La opción guardada sigue en la pregunta? En la lista de la pregunta, en las celdas o en las agrupaciones. */
function existe(codigo: string, bloque: Bloque, r: Resultado, contexto: Pick<ContextoDeLaOpcion, "listas">): boolean {
  const variable = bloque.consulta?.variables[0] ?? null;
  const lista = variable ? contexto.listas?.[variable] : undefined;
  if (lista?.opciones.includes(codigo)) return true;
  if (r.celdas.some((c) => c.codigo === codigo) || r.grupos.some((g) => g.codigo === codigo)) return true;
  // Sin celdas (base protegida) o con agrupaciones que el motor no calculó, no se puede saber: se conserva.
  if (!r.celdas.length || r.avisos.some((a) => a.codigo === "agrupaciones_no_calculadas")) return true;
  // Con lista, la opción no está en ella; sin lista, tampoco en lo publicado.
  return false;
}

/** En un cruce de una pregunta, el grupo donde la opción es mayor; en un empate, el primero en el orden del gráfico. */
function opcionDeUnGrupo(codigo: string | null, bloque: Bloque, r: Resultado, contexto: Pick<ContextoDeLaOpcion, "listas">): OpcionDeLaCifra {
  const variable = bloque.consulta?.variables[0] ?? null;
  const fuera = new Set(codigo === null && variable ? (contexto.listas?.[variable]?.noSustantivas ?? []) : []);
  let mayor: Celda | null = null;
  for (const c of [...r.celdas, ...r.grupos]) {
    if (c.codigo === null || c.segmento_codigo === null || c.estado !== "publicable" || c.valor === null) continue;
    // Una opción elegida que nadie marcó tiene su cifra, 0 %; sin opción elegida, la mayor es de una con respuestas.
    if (codigo === null && !conRespuestas(c)) continue;
    if (codigo === null ? fuera.has(c.codigo) || r.grupos.includes(c) : c.codigo !== codigo) continue;
    if (!mayor || pesoDeCelda(c) > pesoDeCelda(mayor)) mayor = c;
  }
  return mayor ? { tipo: "de_grupo", codigo: mayor.codigo as string, segmento: mayor.segmento_codigo as string } : { tipo: "sin_opcion", causa: CAUSA_SIN_GRUPO };
}

/** De qué opción es la cifra del bloque con este resultado. */
export function opcionDeLaCifra(bloque: Bloque, r: Resultado, contexto: ContextoDeLaOpcion): OpcionDeLaCifra {
  const codigo = codigoDelAspecto(bloque);
  if (r.medida === "cruce" && r.celdas.some((c) => c.segmento_codigo !== null)) return opcionDeUnGrupo(codigo, bloque, r, contexto);
  if (!DE_UNA_OPCION.has(r.medida)) return { tipo: "medida" };
  if (codigo !== null) return existe(codigo, bloque, r, contexto) ? { tipo: "fija", codigo } : { tipo: "sin_opcion", causa: CAUSA_YA_NO_EXISTE };
  const total = totalSinElFiltro(bloque, r, contexto);
  if (!total) return { tipo: "sin_opcion", causa: CAUSA_SIN_TOTAL };
  const mayor = masFrecuenteDelTotal(total, bloque.consulta?.variables[0] ?? null, contexto);
  return "codigo" in mayor ? { tipo: "mas_frecuente", codigo: mayor.codigo } : { tipo: "sin_opcion", causa: mayor.causa };
}

/** La celda de la opción en el resultado (con el filtro del lector): la opción o la agrupación por su código. */
export function celdaDeLaOpcion(r: Resultado, opcion: OpcionDeLaCifra): Celda | undefined {
  if (opcion.tipo === "medida") return r.celdas[0];
  if (opcion.tipo === "sin_opcion") return undefined;
  if (opcion.tipo === "de_grupo") return [...r.celdas, ...r.grupos].find((c) => c.codigo === opcion.codigo && c.segmento_codigo === opcion.segmento);
  return r.celdas.find((c) => c.codigo === opcion.codigo && c.segmento_codigo === null) ?? r.grupos.find((g) => g.codigo === opcion.codigo && g.segmento_codigo === null);
}

/**
 * Lo que se escribe junto a la cifra para nombrar su opción: la etiqueta; sin opción fijada, "Respuesta más frecuente
 * en el total: X"; en una respuesta múltiple, "% que mencionó X"; en un cruce, "X, Mañana (285 casos)". `null` si la cifra no es de una opción.
 */
export function nombreDeLaOpcion(opcion: OpcionDeLaCifra, r: Resultado, etiqueta: string | null): string | null {
  if (opcion.tipo === "de_grupo") {
    const c = celdaDeLaOpcion(r, opcion);
    return c ? `${c.etiqueta}, ${c.segmento_etiqueta ?? c.segmento_codigo}${c.denominador !== null ? ` (${formatoCasos(c.denominador)})` : ""}` : null;
  }
  if (opcion.tipo !== "fija" && opcion.tipo !== "mas_frecuente") return null;
  const e = etiqueta?.trim();
  if (!e) return null;
  const nombre = r.medida === "multiple" ? `% que mencionó ${e}` : e;
  return opcion.tipo === "mas_frecuente" ? `Respuesta más frecuente en el total: ${nombre}` : nombre;
}

/** La etiqueta de la opción: de la celda con el filtro o, si no está (sin casos con el filtro), del total. */
export function etiquetaDeLaOpcion(r: Resultado, total: Resultado | null, opcion: OpcionDeLaCifra): string | null {
  if (opcion.tipo !== "fija" && opcion.tipo !== "mas_frecuente") return null;
  const de = (x: Resultado | null) => x?.celdas.find((c) => c.codigo === opcion.codigo)?.etiqueta ?? x?.grupos.find((g) => g.codigo === opcion.codigo)?.etiqueta ?? null;
  return de(r) ?? de(total);
}

/**
 * Lo que el editor guarda en `aspecto.codigo` al crear o editar un bloque sin opción: la más frecuente del total sin
 * filtro, resuelta una vez. `null` si con lo que el bloque tiene todavía no se puede saber (se vuelve a intentar
 * cuando llegan sus cifras).
 */
export function opcionParaFijar(bloque: Bloque, r: Resultado | null, contexto: ContextoDeLaOpcion): string | null {
  if (!r || codigoDelAspecto(bloque) !== null || !DE_UNA_OPCION.has(r.medida)) return null;
  const o = opcionDeLaCifra(bloque, r, contexto);
  return o.tipo === "mas_frecuente" ? o.codigo : null;
}
