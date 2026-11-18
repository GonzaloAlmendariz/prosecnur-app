/**
 * "Ítems de sentido opuesto" (tipo `items_opuestos`): una pregunta de
 * referencia y una o varias de sentido contrario. La regla marca el caso
 * cuando la referencia y alguna opuesta están las dos en el extremo alto de su
 * propia escala, o las dos en el extremo bajo.
 *
 * Contrato con el motor:
 *   variables: [referencia, opuesta_1, ..., opuesta_n]   (n >= 1, sin repetidas)
 *   params: { tramo: 1 | 2, no_cuentan: string[], escalas: { [variable]: { min, max } } }
 *
 * La escala de cada pregunta la calcula el editor desde su lista de opciones
 * (`escalaDeOpciones`): los códigos numéricos, sin los que no cuentan, y la
 * serie consecutiva que empieza en el menor. Un código suelto más allá de la
 * serie (88, 99) no es parte de la escala y se propone en `no_cuentan`. Qué
 * casos marca sale del motor; aquí no se compara ninguna respuesta.
 */
import type { ResumenDeOpuestos } from "../../../api/itemsOpuestos";
import type { ExploradorVariable } from "../types";
import { paramList } from "./modeloRegla";

export type TramoDeOpuestos = 1 | 2;

export type Escala = { min: number; max: number };

/** Lo que se sabe de la escala de una pregunta: la usada o por qué no hay. */
export type EstadoDeEscala =
  | { estado: "ok"; escala: Escala; fuera: string[] }
  | { estado: "cargando" }
  /** La pregunta no tiene lista de opciones, o no se pudo leer. */
  | { estado: "sin_lista" }
  /** La lista no tiene códigos numéricos. */
  | { estado: "no_numerica" }
  /** Los códigos no forman una serie de al menos dos valores seguidos. */
  | { estado: "corta" };

function pregunta(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/** La referencia (la primera) y las opuestas, sin vacías, sin repetidas y sin la referencia. */
export function preguntasDeOpuestos(variables: readonly string[]): { referencia: string; opuestas: string[] } {
  const referencia = pregunta(variables[0]);
  const opuestas: string[] = [];
  for (const v of variables.slice(1)) {
    const nombre = pregunta(v);
    if (nombre && nombre !== referencia && !opuestas.includes(nombre)) opuestas.push(nombre);
  }
  return { referencia, opuestas };
}

/** Las variables del borrador: la referencia primero (vacía si falta) y luego las opuestas. */
export function variablesDeOpuestos(referencia: string, opuestas: readonly string[]): string[] {
  const { opuestas: limpias } = preguntasDeOpuestos([referencia, ...opuestas]);
  return [referencia.trim(), ...limpias];
}

/** Las variables que se guardan: la referencia y las opuestas, sin la fila vacía. */
export function variablesEfectivasDeOpuestos(variables: readonly string[]): string[] {
  const { referencia, opuestas } = preguntasDeOpuestos(variables);
  return referencia ? [referencia, ...opuestas] : opuestas;
}

export function tramoDeOpuestos(valor: unknown): TramoDeOpuestos {
  return valor === 2 || valor === "2" ? 2 : 1;
}

const NUMERICO = /^-?\d+(\.\d+)?$/;

/**
 * La escala de una pregunta desde los códigos de su lista. `opciones`
 * `undefined` es una lista que todavía no llega. `fuera` son los códigos
 * numéricos que no son parte de la serie, incluidos los que ya no cuentan: es
 * lo que se propone en "No cuentan".
 */
export function escalaDeOpciones(
  opciones: readonly { code: string }[] | undefined,
  noCuentan: readonly string[],
): EstadoDeEscala {
  if (opciones === undefined) return { estado: "cargando" };
  if (!opciones.length) return { estado: "sin_lista" };
  const fuera = new Set(noCuentan.map((c) => c.trim()).filter(Boolean));
  const fueraNum = new Set([...fuera].filter((c) => NUMERICO.test(c)).map(Number));
  const numericos = new Map<number, string>();
  for (const o of opciones) {
    const c = o.code.trim();
    if (NUMERICO.test(c) && !numericos.has(Number(c))) numericos.set(Number(c), c);
  }
  if (!numericos.size) return { estado: "no_numerica" };
  const cuentan = [...numericos.keys()].filter((n) => !fueraNum.has(n)).sort((a, b) => a - b);
  if (!cuentan.length) return { estado: "corta" };
  const enLista = new Set(cuentan);
  const min = cuentan[0];
  let max = min;
  while (enLista.has(max + 1)) max += 1;
  if (max === min) return { estado: "corta" };
  const sueltos = [...numericos.entries()]
    .filter(([n]) => !(Number.isInteger(n) && n >= min && n <= max && enLista.has(n)))
    .sort(([a], [b]) => a - b)
    .map(([, c]) => c);
  return { estado: "ok", escala: { min, max }, fuera: sueltos };
}

/** Cuántos valores tiene la escala (de 1 a 7, siete). */
export function valoresDeEscala(e: Escala): number {
  return e.max - e.min + 1;
}

/** Los valores que cuentan como extremo bajo y alto con el tramo elegido. */
export function extremosDeEscala(e: Escala, tramo: TramoDeOpuestos): { bajo: number[]; alto: number[] } {
  if (tramo === 2) return { bajo: [e.min, e.min + 1], alto: [e.max - 1, e.max] };
  return { bajo: [e.min], alto: [e.max] };
}

/** "1 a 7 (bajo 1, alto 7)" o, con los dos de cada punta, "1 a 7 (bajo 1 y 2, alto 6 y 7)". */
export function textoDeEscala(e: Escala, tramo: TramoDeOpuestos): string {
  const { bajo, alto } = extremosDeEscala(e, tramo);
  return `${e.min} a ${e.max} (bajo ${bajo.join(" y ")}, alto ${alto.join(" y ")})`;
}

/** Por qué una pregunta no tiene escala, en llano. `tipo` distingue la que no tiene lista de la que no se pudo leer. */
export function causaSinEscala(estado: EstadoDeEscala["estado"], tipo?: ExploradorVariable["tipo"]): string {
  switch (estado) {
    case "cargando":
      return "Leyendo su lista de opciones.";
    case "sin_lista":
      return tipo === "so" || tipo === "sm"
        ? "No se pudo leer su lista de opciones."
        : "No tiene lista de opciones: la base la trae como respuesta abierta o numérica.";
    case "no_numerica":
      return "Sus opciones no tienen códigos numéricos.";
    case "corta":
      return "Sus códigos no forman una escala de dos o más valores seguidos.";
    default:
      return "";
  }
}

/** Las escalas que se guardan: las de las variables de la regla, en su orden. */
export function escalasDeParams(params: Record<string, unknown>, variables?: readonly string[]): Record<string, Escala> {
  const crudo = params.escalas;
  const fuente = crudo && typeof crudo === "object" && !Array.isArray(crudo) ? (crudo as Record<string, unknown>) : {};
  const nombres = variables ?? Object.keys(fuente);
  const out: Record<string, Escala> = {};
  for (const v of nombres) {
    const e = fuente[v];
    if (!e || typeof e !== "object") continue;
    const { min, max } = e as Record<string, unknown>;
    const a = typeof min === "number" ? min : Number(min);
    const b = typeof max === "number" ? max : Number(max);
    if (Number.isFinite(a) && Number.isFinite(b) && a < b) out[v] = { min: a, max: b };
  }
  return out;
}

/**
 * Las escalas que el editor deja en el borrador: la calculada de cada pregunta
 * con lista leída; la que todavía carga conserva la que tenía; la que no tiene
 * escala no lleva ninguna, y eso bloquea el guardado.
 */
export function escalasCalculadas(
  variables: readonly string[],
  estados: ReadonlyMap<string, EstadoDeEscala>,
  previas: Record<string, Escala>,
): Record<string, Escala> {
  const out: Record<string, Escala> = {};
  for (const v of variables) {
    const e = estados.get(v);
    if (e?.estado === "ok") out[v] = e.escala;
    else if ((!e || e.estado === "cargando") && previas[v]) out[v] = previas[v];
  }
  return out;
}

/** Los códigos que quedan fuera de alguna escala, en orden numérico y sin repetir. */
export function codigosFueraDeEscala(estados: Iterable<EstadoDeEscala>): string[] {
  const vistos = new Map<string, number>();
  for (const e of estados) {
    if (e.estado !== "ok") continue;
    for (const c of e.fuera) if (!vistos.has(c)) vistos.set(c, Number(c));
  }
  return [...vistos.entries()].sort(([, a], [, b]) => a - b).map(([c]) => c);
}

/** Los parámetros de arranque de una regla nueva. */
export function paramsDeArranqueDeOpuestos(): Record<string, unknown> {
  return { tramo: 1, no_cuentan: [], escalas: {} };
}

/** Los parámetros como los espera el motor, en el orden del contrato. Con `variables`, solo sus escalas. */
export function paramsDeOpuestos(params: Record<string, unknown>, variables?: readonly string[]): Record<string, unknown> {
  return {
    tramo: tramoDeOpuestos(params.tramo),
    no_cuentan: Array.from(new Set(paramList(params.no_cuentan))),
    escalas: escalasDeParams(params, variables),
  };
}

/** El primer problema, o "" si se puede guardar. */
export function validarOpuestos(params: Record<string, unknown>, variables: readonly string[]): string {
  const { referencia, opuestas } = preguntasDeOpuestos(variables);
  if (!referencia || !opuestas.length) return "Elige la pregunta y al menos una de sentido opuesto.";
  const crudo = params.tramo;
  if (crudo !== undefined && crudo !== 1 && crudo !== 2 && crudo !== "1" && crudo !== "2") {
    return "Elige si cuenta como extremo solo el valor de la punta o los dos valores de cada punta.";
  }
  const tramo = tramoDeOpuestos(crudo);
  const escalas = escalasDeParams(params);
  for (const v of [referencia, ...opuestas]) {
    const e = escalas[v];
    if (!e) return `${v} no tiene una escala numérica para comparar.`;
    if (tramo === 2 && valoresDeEscala(e) < 4) {
      return `Con los dos valores de cada punta, la escala de ${v} necesita al menos 4 valores; tiene ${valoresDeEscala(e)}.`;
    }
  }
  return "";
}

/** Las preguntas del formulario de `desde` a `hasta`, las dos incluidas, en el orden del formulario (sin importar cuál se eligió primero). */
export function preguntasEnRango(desde: string, hasta: string, variables: readonly ExploradorVariable[]): string[] {
  const i = variables.findIndex((v) => v.name === desde);
  const j = variables.findIndex((v) => v.name === hasta);
  if (i < 0 || j < 0) return [];
  const [a, b] = i <= j ? [i, j] : [j, i];
  return variables.slice(a, b + 1).map((v) => v.name);
}

/** Lo que se ve de un caso marcado: el extremo y las preguntas que coinciden en él, la referencia primero. */
export type EjemploDeOpuestosEnTexto = {
  extremo: string;
  preguntas: { variable: string; valor: string | null; referencia: boolean }[];
};

/**
 * El ejemplo del conteo previo: "Extremo alto" y la referencia con las
 * opuestas de `choca_con`, cada una con su respuesta. La referencia es la
 * primera pregunta del caso que no está en `choca_con` (el motor manda las
 * preguntas en el orden de la regla).
 */
export function ejemploDeOpuestos(
  resumen: ResumenDeOpuestos,
  valores: readonly { variable: string; valor: string | null; papel?: string | null }[],
): EjemploDeOpuestosEnTexto {
  const propias = valores.filter((v) => v.papel !== "filtro");
  const ref = propias.find((v) => !resumen.chocaCon.includes(v.variable));
  const valorDe = (variable: string) => propias.find((v) => v.variable === variable)?.valor ?? null;
  return {
    extremo: resumen.extremo === "alto" ? "Extremo alto" : "Extremo bajo",
    preguntas: [
      ...(ref ? [{ variable: ref.variable, valor: ref.valor, referencia: true }] : []),
      ...resumen.chocaCon.map((variable) => ({ variable, valor: valorDe(variable), referencia: false })),
    ],
  };
}

/** "Extremo alto: p8_4 (7) y p13_1 (6)", para leer la celda sin estilos. */
export function textoDeEjemploDeOpuestos(e: EjemploDeOpuestosEnTexto): string {
  const partes = e.preguntas.map((p) => `${p.variable} (${p.valor ?? "vacía"})`);
  const lista = partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
  return lista ? `${e.extremo}: ${lista}` : e.extremo;
}
