/**
 * Un gráfico de varias preguntas comparado ("Comparar por", tanda 4 del diseño de comparar gráficos, sección 2.3): la
 * batería de escala, el radar y la tabla de varias preguntas. El motor ya parte cada pregunta por la de comparar (una
 * parte por pregunta, cada una con sus grupos: consulta CB, o P en un promedio); el Total es el mismo gráfico sin
 * comparar (consulta T).
 *
 * Una fila por pregunta, con la cifra del indicador de cada grupo y la del Total. El indicador sale, en este orden, de
 * `aspecto.codigo` (o del promedio, en un promedio) y, sin él, del primer extremo que calculó el motor (el mismo que
 * escribe la columna de resumen de la escala). Después, la cifra con que parte el gráfico sin comparar (el Top Two Box
 * de una escala, `partidaDeBateria`). Sin ninguno no se adivina: la batería apilada no lo necesita; las
 * demás formas quedan sin comparar y lo dicen.
 *
 * Lo que se compara se dice siempre en la vista (revisión metodológica del 2026-11-24, M3): `notasDelIndicador` da
 * `Porcentaje de "Favorable".` (o el promedio con su escala) y nombra las preguntas que no traen esa respuesta, que
 * quedan sin cifra en su fila.
 *
 * Aquí solo se eligen celdas que el motor publicó: no se resta, suma ni promedia nada. Archivo puro.
 */

import type { ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Celda, MinimoCasos, ParteDeResultado, Resultado } from "../../modelo/tipos";
import { gruposElegidos } from "../../escenas/formaComparada";
import { cifraDePartida } from "../cifraDePartida";
import { ID_OTROS } from "../grupos";
import { celdaDelIndicador, escalaDelIndicador, queSeCompara, textoDeLoQueSeCompara, traeElIndicador, type EscalaDelIndicador, type QueSeCompara, type Segmento } from "../indicador";
import { columnasDelCalor } from "../MapaCalor";
import { conEtiquetaDe, nombreDePregunta } from "../partes";
import { partesQueDistinguen } from "../../modelo/rotulos";
import type { DatosComparados, FilaComparada } from "./comparado";

/** Lo que dibuja una batería, un radar o una tabla de varias preguntas comparados. */
export type BateriaComparada = {
  /** Filas: una por pregunta (su código es la pregunta), con la celda del indicador del Total. */
  datos: DatosComparados;
  /** Las celdas del indicador de cada pregunta y grupo, con la pregunta por código: lo leen los puntos, el mapa y la tabla. */
  r: Resultado;
  /** Qué se compara: `null` si no se sabe (solo la batería apilada se dibuja sin él). */
  que: QueSeCompara;
  escala: EscalaDelIndicador;
  /** Las partes del cruce, una por pregunta, y las del Total (para las barras apiladas por pregunta). */
  partes: ParteDeResultado[];
  partesTotal: ParteDeResultado[];
  /** Lo que se compara y las preguntas que no lo traen, dichos bajo el dibujo (`notasDelIndicador`). */
  notas: string[];
};

const enLista = (xs: readonly string[]): string => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/**
 * Notas de lo que se compara en una batería, un radar o una tabla de varias preguntas: `Porcentaje de "Favorable".`
 * y, si alguna pregunta no trae esa respuesta, `Sin "Favorable" en Confianza en la policía.` Vacío sin indicador.
 */
export function notasDelIndicador(partes: readonly ParteDeResultado[], partesTotal: readonly ParteDeResultado[], que: QueSeCompara, nombre: (clave: string) => string): string[] {
  if (!que) return [];
  const todas = [...partesTotal, ...partes].map((p) => p.resultado);
  const texto = textoDeLoQueSeCompara(todas, que);
  if (!texto) return [];
  const faltan = partes.filter((p) => {
    const t = partesTotal.find((x) => x.clave === p.clave)?.resultado;
    return !traeElIndicador(p.resultado, que) && !(t && traeElIndicador(t, que));
  });
  const opcion = que.tipo === "codigo" ? texto.replace(/^Porcentaje de /, "") : "promedio";
  return [`${texto}.`, ...(faltan.length ? [`Sin ${opcion} en ${enLista(faltan.map((p) => nombre(p.clave)))}.`] : [])];
}

/**
 * Qué se compara: la opción o el promedio del bloque (`queSeCompara`); sin él, el primer extremo que el motor
 * calculó para estas preguntas. `null` si no hay ninguno.
 */
export function indicadorDeBateria(original: Bloque, partes: readonly ParteDeResultado[]): QueSeCompara {
  const propio = queSeCompara(original);
  if (propio) return propio;
  const extremo = partes.flatMap((p) => p.resultado.grupos.filter((g) => g.codigo !== ID_OTROS && g.codigo !== null))[0];
  return extremo?.codigo ? { tipo: "codigo", codigo: extremo.codigo } : null;
}

/**
 * Con qué parte la batería comparada si no hay opción elegida ni extremo del motor: la misma cifra que el gráfico sin
 * comparar (`cifraDePartida.ts`), el Top Two Box en una escala. La primera opción de la lista solo vale en los gráficos
 * que ya la muestran sin comparar (el radar): una batería apilada muestra todas y no se adivina cuál comparar.
 */
function partidaDeBateria(original: Bloque, partes: readonly ParteDeResultado[], partesTotal: readonly ParteDeResultado[], listas: ContextoDeBloque["listas"]) {
  const propio = indicadorDeBateria(original, partesTotal.length ? partesTotal : partes);
  if (propio) return { que: propio, partes, partesTotal };
  const p = cifraDePartida(original, partes, { listas });
  if (!p.que || (p.partida === "primera" && original.tipo !== "radar")) return { que: null, partes, partesTotal };
  return { que: p.que, partes: p.partes, partesTotal: cifraDePartida(original, partesTotal, { listas }).partes };
}

/** La celda del indicador como fila de la pregunta (su código es la pregunta, su rótulo el nombre de la pregunta). */
const comoFila = (c: Celda | undefined, clave: string, nombre: string): Celda | undefined => (c ? { ...c, codigo: clave, etiqueta: nombre } : undefined);

/**
 * Arma la batería comparada desde el cruce (cada pregunta partida por la de comparar) y el Total. `null` si el
 * cruce no trae partes.
 */
export function armarBateria(cruce: Resultado, total: Resultado | null, original: Bloque, minimo: Pick<MinimoCasos, "insuficiente">, rotulos: Readonly<Record<string, string>>, pedidos: readonly string[] | null = null, listas: ContextoDeBloque["listas"] = undefined): BateriaComparada | null {
  if (!cruce.partes.length) return null;
  const { que, partes, partesTotal } = partidaDeBateria(original, cruce.partes, total?.partes ?? [], listas);
  const escala = escalaDelIndicador(partes.map((p) => p.resultado), que);
  // Grupos: los de todas las preguntas, con la base de cada una (o el rango si difieren); los sin casos, aparte.
  const todos = columnasDelCalor(partes);
  const sin = todos.filter((s) => s.base === 0);
  const con: Segmento[] = sin.length === todos.length ? todos : todos.filter((s) => s.base !== 0);
  const elegidos = new Set(gruposElegidos(con.map((s) => ({ cod: s.codigo, base: s.base ?? 0.5 })), pedidos).map((x) => x.cod));
  const dibujados = elegidos.size ? con.filter((s) => elegidos.has(s.codigo)) : con;
  const conEtiqueta = conEtiquetaDe(partesTotal, partes);
  const nombre = (clave: string) => nombreDePregunta(original, conEtiqueta(clave), rotulos);
  // Cada fila se escribe como en el gráfico sin comparar, sin el comienzo que comparten todas ("Estados financieros");
  // el enunciado entero queda en su etiqueta (el `title` y la tabla del lector de pantalla).
  const cortos = rotulosDeLasFilas(partes.map((p) => ({ etiqueta: nombre(p.clave) })));
  const filas: FilaComparada[] = partes.map((p, i) => {
    const t = partesTotal.find((x) => x.clave === p.clave)?.resultado;
    return { codigo: p.clave, etiqueta: nombre(p.clave), ...(cortos[i] !== nombre(p.clave) ? { rotulo: cortos[i] } : {}), total: (t && que ? comoFila(celdaDelIndicador(t, que, null), p.clave, nombre(p.clave)) : null) ?? null };
  });
  const celdas = que
    ? partes.flatMap((p) => dibujados.flatMap((s) => comoFila(celdaDelIndicador(p.resultado, que, s.codigo), p.clave, nombre(p.clave)) ?? []))
    : [];
  const r: Resultado = { ...cruce, celdas, grupos: [], partes: [] };
  const datos: DatosComparados = {
    filas,
    grupos: dibujados.map((s) => ({ ...s, chica: s.base !== null && s.base > 0 && s.base < minimo.insuficiente })),
    sinCasos: sin.length === todos.length ? [] : sin,
    fuera: con.length - dibujados.length,
    conCasos: con.length,
    total: total ? { rotulo: total.corte.length ? "Total con el filtro" : "Total del estudio", base: total.base } : null,
    resultadoTotal: total,
    escala,
    todos,
  };
  // Las partes van como las dio el motor: la suma de partida no es un extremo declarado y no quita la columna de resumen.
  return { datos, r, que, escala, partes: cruce.partes, partesTotal: total?.partes ?? [], notas: notasDelIndicador(partes, partesTotal, que, nombre) };
}

/** Opciones de la escala de las preguntas, en el orden de la primera que las trae (la leyenda de la batería apilada). */
export function opcionesDeLaBateria(partes: readonly ParteDeResultado[]): { codigo: string | null; etiqueta: string }[] {
  const vistas = new Set<string>();
  const out: { codigo: string | null; etiqueta: string }[] = [];
  for (const p of partes)
    for (const c of p.resultado.celdas) {
      const k = `${c.codigo ?? ""}\u0001${c.etiqueta}`;
      if (vistas.has(k)) continue;
      vistas.add(k);
      out.push({ codigo: c.codigo, etiqueta: c.etiqueta || "Sin rótulo" });
    }
  return out;
}

/**
 * El rótulo de cada pregunta de una batería que se lee junta (los ejes de un radar y las filas de su tabla): la parte que
 * la distingue de las demás si comparten el comienzo ("Policía nacional" y no "¿Cuánta confianza tiene…") o, si no, su
 * nombre de siempre. El enunciado entero queda en el `title` de quien lo escribe.
 */
export function rotulosDeLasFilas(filas: readonly Pick<FilaComparada, "etiqueta">[]): string[] {
  const partes = partesQueDistinguen(filas.map((f, i) => ({ clave: String(i), enunciado: f.etiqueta })));
  return filas.map((f, i) => partes?.get(String(i)) ?? f.etiqueta);
}

/**
 * Ancho que se reserva a cada lado de un radar para el nombre de sus ejes, en em de ese rótulo: el del nombre más largo
 * en una línea, hasta el tope en que el nombre pasa a dos líneas. Es una estimación por letras (0.52 em por letra): no
 * mide en pantalla, así el dibujo no cambia de tamaño al llegar la letra.
 */
export function anchoDeLosEjes(rotulos: readonly string[], tope = 7): number {
  const letras = Math.max(0, ...rotulos.map((r) => r.length));
  return Math.round(Math.min(tope, letras * 0.52 + 0.4) * 10) / 10;
}
