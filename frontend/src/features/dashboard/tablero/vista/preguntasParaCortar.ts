/**
 * Lo que comparten el buscador "Preguntar" (`accionesDelBuscador.ts`, solo en la app) y las fichas del gráfico en foco
 * (`fichas/modeloDeFichas.ts`, en la app y en el tablero publicado): qué preguntas sirven para filtrar o comparar, cómo se
 * nombran sin que dos se lean igual y qué gráfico se trae al lado. Vive aparte para que el publicado, que no pregunta,
 * no cargue el buscador entero.
 *
 * Archivo puro: lo prueban `accionesDelBuscador.test.ts` y `modeloDeFichas.test.ts`.
 */

import { conTraido, daGrupos, escenaEnVivo, excedeElTope, puedeTraer, sinTarjeta, type ContextoEnVivo, type EstadoEnVivo, type PreguntaEnVivo } from "../modelo/consultasEnVivo";
import { escenaDelPaso } from "../escenas/escenaDelPaso";
import { claveDeEntrada } from "../escenas/entradas";
import { disposicionAlLado, ESCENA_COMPLETA, type Disposicion } from "../modelo/exploracion";
import type { Escena } from "../modelo/tipos";
import { recortesDistintos } from "../bloques/recorteDistintivo";
import { nombresDistintos, recodificadasPrimero } from "./fichas/nombresDistintos";

/** Largo que entra en dos líneas del buscador: más largo, la hoja lo corta con puntos suspensivos al final. */
export const LARGO_EN_DOS_LINEAS = 110;

const CAUSA_TOPE = "una cifra admite dos preguntas entre filtros y comparación";
/**
 * Causas del tope, iguales para todas las filas de su grupo: si todo el grupo está apagado por ella, el buscador la dice
 * una vez en el encabezado del grupo y no en cada fila.
 */
export const causaDelTope = (que: "filtrar" | "comparar" | "traer un gráfico", conComparar = false) => `Para ${que} quita un filtro${conComparar ? " o la comparación" : ""}: ${CAUSA_TOPE}`;

/**
 * El nombre de una pregunta en el buscador: el rótulo que le puso el tablero o, sin él, su enunciado completo (el
 * recorte corto de un enunciado puede quedar a media frase o igual al de otra pregunta).
 */
export const nombreEnElBuscador = (p: PreguntaEnVivo): string => (p.propio ? p.nombre : p.enunciado.trim() || p.nombre);

/**
 * Textos de un grupo sin dos iguales a la vista: si dos se cortarían igual en dos líneas, se recortan por el medio hasta
 * distinguirse (`recorteDistintivo.ts`). Los que ya se distinguen quedan enteros.
 */
export function textosDistintos(enteros: readonly string[]): string[] {
  const corte = (t: string) => (t.length > LARGO_EN_DOS_LINEAS ? t.slice(0, LARGO_EN_DOS_LINEAS) : t);
  const cortes = enteros.map(corte);
  // El corte solo sirve para saber qué textos se verían iguales: los que no se tocan van enteros y la hoja los corta
  // al final de la segunda línea con sus puntos suspensivos (nunca a media palabra sin aviso).
  return recortesDistintos(enteros, cortes, (_i, t) => t.length <= LARGO_EN_DOS_LINEAS).map((t, i) => (t === cortes[i] ? enteros[i] : t));
}
export const CAUSA_BASE = "Esta base no permite comparar: es una base de repeats y sus cruces se calculan solo cuando es la base activa";
export const CAUSAS_TRAER = {
  pagina: "La vista general de la página no recibe gráficos traídos",
  comparacion: "Una comparación muestra dos gráficos",
  lleno: "Una escena muestra hasta cuatro gráficos",
} as const;

/** Las preguntas que el buscador puede usar para filtrar o comparar: de respuesta única y, en modo estricto, declaradas. */
export function preguntasParaCortar(ctx: ContextoEnVivo): PreguntaEnVivo[] {
  const estricto = ctx.tablero.proteccion === "estricta";
  const declaradas = new Set(ctx.tablero.cortes.variables);
  return [...ctx.preguntas.values()].filter((p) => p.corte && p.opciones.length > 0 && (!estricto || declaradas.has(p.variable)));
}

/** Traer un gráfico de una pregunta, como acción del buscador o de "Al lado". */
export type AccionDeTraer = { clave: string; texto: string; detalle?: string; causa: string | null; estado: EstadoEnVivo; disposicion?: Disposicion };

/**
 * Traer un gráfico: cualquier pregunta del estudio que no esté en la escena, con la consulta de partida de Diseño. Con un
 * gráfico en foco (`disposicion`) el que se trae va al lado. Pide cifras nuevas al motor: solo la app lo ofrece.
 */
export function accionesDeTraer(ctx: ContextoEnVivo, escena: Escena, vivo: EstadoEnVivo, disposicion: Disposicion = ESCENA_COMPLETA): AccionDeTraer[] {
  const enFoco = disposicion.tipo !== "escena";
  const completa = escenaEnVivo(ctx, escena, vivo);
  const ver = (v: EstadoEnVivo, d: Disposicion) => (d.tipo === "escena" ? escenaEnVivo(ctx, escena, v) : escenaDelPaso(ctx, escena, { disposicion: d, condiciones: v, comparacion: null }, 1));
  const traer = puedeTraer(completa.escena);
  const enEscena = new Set(
    [...completa.escena.encuadre.bloques.map((x) => x.bloque)].flatMap((id) => {
      const b = [...ctx.tablero.paginas.flatMap((pg) => pg.bloques), ...completa.recorrido.graficos].find((y) => y.id === id);
      return b?.consulta?.variables.length === 1 ? [b.consulta.variables[0]] : [];
    }),
  );
  // La recodificada delante de la que se llama igual, y cada una con lo que la distingue (D2).
  // Sin las preguntas que no reparten casos (el consentimiento, todos en "Sí"; o ninguno): no dan un gráfico que mirar.
  const paraTraer = recodificadasPrimero([...ctx.preguntas.values()].filter((p) => !enEscena.has(p.variable) && daGrupos(p)), nombreEnElBuscador);
  const textos = textosDistintos(nombresDistintos(paraTraer, nombreEnElBuscador));
  return paraTraer.map((p, i) => {
    const v = conTraido(enFoco && vivo.tarjeta ? sinTarjeta(vivo, escena) : vivo, p.variable);
    const suya = enFoco ? disposicionAlLado(disposicion, claveDeEntrada({ bloque: v.traidos[v.traidos.length - 1].id, lado: null })) : undefined;
    const causa = traer !== "si" ? CAUSAS_TRAER[traer] : excedeElTope(ctx, ver(v, suya ?? disposicion)) ? causaDelTope("traer un gráfico") : null;
    // Con rótulo propio, el enunciado va debajo; sin él, el texto ya es el enunciado.
    const detalle = p.propio && p.enunciado.trim() && p.enunciado.trim() !== p.nombre ? p.enunciado.trim() : undefined;
    return { clave: `traer:${p.variable}`, texto: textos[i], ...(detalle ? { detalle } : {}), causa, estado: v, ...(suya ? { disposicion: suya } : {}) };
  });
}

/**
 * Lo que se trae al lado de un gráfico, con los vecinos de su página primero (del más cercano al más lejano en el orden de
 * la página) y después las demás preguntas en su orden. El primero es "el otro gráfico" de "Dos gráficos" (prototipo,
 * `segundo()`, la pareja del gráfico): el que está a su lado en el tablero, no la primera pregunta del cuestionario.
 */
export function vecinosPrimero<T extends { clave: string }>(acciones: readonly T[], paginas: readonly { bloques: readonly { id: string; consulta: { variables: readonly string[] } | null }[] }[], bloque: string): T[] {
  const pagina = paginas.find((p) => p.bloques.some((b) => b.id === bloque));
  if (!pagina) return [...acciones];
  const i = pagina.bloques.findIndex((b) => b.id === bloque);
  const distancia = new Map<string, number>();
  pagina.bloques.forEach((b, j) => {
    const v = b.consulta?.variables.length === 1 ? b.consulta.variables[0] : null;
    const clave = v ? `traer:${v}` : null;
    if (clave && j !== i && !distancia.has(clave)) distancia.set(clave, Math.abs(j - i) * 2 + (j < i ? 1 : 0));
  });
  const lejos = Number.POSITIVE_INFINITY;
  return acciones.map((a, k) => ({ a, k })).sort((x, y) => (distancia.get(x.a.clave) ?? lejos) - (distancia.get(y.a.clave) ?? lejos) || x.k - y.k).map((x) => x.a);
}
