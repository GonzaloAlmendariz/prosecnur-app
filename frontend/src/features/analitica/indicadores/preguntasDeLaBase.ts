// Las preguntas de la base que el constructor de indicadores ofrece (ADR 0153
// §2), leídas de `/api/analitica/data-review`: de opción única, de opción
// múltiple y numéricas, con sus opciones en el orden del instrumento. Las
// columnas que ya son el valor por caso de un indicador no se ofrecen como
// pregunta: se ofrecen como indicador, con su nombre.
//
// Aquí también vive la regla del puntaje de escala que el constructor muestra
// (`indicadores_caso.R`, `.indicadores_caso_puntaje_pregunta`): cada opción
// sustantiva se lleva al rango según su posición, con inversión por pregunta, y
// los códigos 80 a 99 quedan sin valor.

import type { DataReviewVariable } from "../../../api/analitica";
import type { Indicador } from "../../../api/indicadores";

export type OpcionDePregunta = { codigo: string; etiqueta: string };

export type ClaseDePregunta = "opcion" | "multiple" | "numero";

export type PreguntaDeLaBase = {
  variable: string;
  etiqueta: string;
  clase: ClaseDePregunta;
  opciones: OpcionDePregunta[];
};

/** Una fuente numérica que se puede elegir: una pregunta o el valor por caso de un indicador. */
export type FuenteNumerica = { columna: string; etiqueta: string; indicador: string | null };

/** ¿Es un código especial (80 a 99), que no ocupa posición en una escala? */
export function esCodigoEspecial(codigo: string): boolean {
  if (!/^\d+$/.test(codigo.trim())) return false;
  const n = Number(codigo);
  return n >= 80 && n <= 99;
}

export function sustantivas(p: PreguntaDeLaBase): OpcionDePregunta[] {
  return p.opciones.filter((o) => !esCodigoEspecial(o.codigo));
}

/** Las preguntas utilizables de la base, sin texto, sin el id y sin las dummies de una múltiple. */
export function preguntasDeVariables(variables: readonly DataReviewVariable[]): PreguntaDeLaBase[] {
  const dummies = new Map<string, OpcionDePregunta[]>();
  for (const v of variables) {
    if (v.tipo_xlsform !== "dummy_select_multiple" || !v.dummy_parent || !v.dummy_option_code) continue;
    const lista = dummies.get(v.dummy_parent) ?? [];
    lista.push({ codigo: String(v.dummy_option_code), etiqueta: v.dummy_option_label || String(v.dummy_option_code) });
    dummies.set(v.dummy_parent, lista);
  }
  const out: PreguntaDeLaBase[] = [];
  for (const v of variables) {
    if (!v.included) continue;
    const etiqueta = (v.label_actual || v.label_original || v.name).trim();
    const opciones = (v.opciones ?? []).map((o) => ({ codigo: String(o.code), etiqueta: o.label || String(o.code) }));
    if (v.tipo_xlsform === "select_one" && opciones.length) out.push({ variable: v.name, etiqueta, clase: "opcion", opciones });
    else if (v.tipo_xlsform === "select_multiple") {
      const ops = opciones.length ? opciones : dummies.get(v.name) ?? [];
      if (ops.length) out.push({ variable: v.name, etiqueta, clase: "multiple", opciones: ops });
    } else if (v.tipo_xlsform === "integer" || v.tipo_xlsform === "decimal") {
      out.push({ variable: v.name, etiqueta, clase: "numero", opciones: [] });
    }
  }
  return out;
}

/** Columnas que son el valor por caso de un indicador: no se ofrecen como pregunta. */
export function columnasDeIndicadores(inds: readonly Indicador[]): Set<string> {
  return new Set(inds.filter((i) => i.caso !== null).map((i) => i.columna));
}

/** Las preguntas, sin las columnas de los indicadores. */
export function soloPreguntas(preguntas: readonly PreguntaDeLaBase[], inds: readonly Indicador[]): PreguntaDeLaBase[] {
  const propias = columnasDeIndicadores(inds);
  return preguntas.filter((p) => !propias.has(p.variable));
}

/** Indicadores cuyo valor por caso es un número que otro indicador puede usar. */
export function indicadoresConNumeroPorCaso(inds: readonly Indicador[]): Indicador[] {
  return inds.filter((i) => {
    if (!i.caso) return i.tipo === "promedio";
    return ["puntaje", "suma", "indice", "condiciones", "razon", "formula"].includes(i.caso.regla);
  });
}

/**
 * Indicadores que dependen de `id`, directa o indirectamente (por sus
 * componentes o por la columna que leen): no pueden ser parte de él.
 */
export function dependientesDe(id: string, inds: readonly Indicador[]): Set<string> {
  const columnaDe = new Map(inds.map((i) => [i.id, i.columna]));
  // Sin valor por caso propio, la columna del indicador es la que lee (un promedio de otro indicador).
  const leidas = (i: Indicador): string[] => [
    ...(i.caso ? [] : [i.columna, i.numerador, i.denominador]),
    ...(i.caso?.componentes.map((c) => c.variable) ?? []),
    ...(i.caso?.fuentes.map((f) => f.variable) ?? []),
    ...(i.caso?.condiciones.map((c) => c.variable) ?? []),
    i.caso?.fuente ?? "",
    i.caso?.numerador ?? "",
    i.caso?.denominador ?? "",
  ];
  const out = new Set<string>([id]);
  let crecio = true;
  while (crecio) {
    crecio = false;
    for (const i of inds) {
      if (out.has(i.id)) continue;
      const columnas = leidas(i).filter(Boolean);
      const citadas = new Set([...out].map((o) => columnaDe.get(o)));
      if (i.componentes.some((c) => out.has(c.indicador)) || columnas.some((c) => citadas.has(c))) {
        out.add(i.id);
        crecio = true;
      }
    }
  }
  return out;
}

/** Fuentes numéricas para un indicador: preguntas numéricas y, aparte, indicadores con número por caso. */
export function fuentesNumericas(
  preguntas: readonly PreguntaDeLaBase[],
  inds: readonly Indicador[],
  propio: string,
): FuenteNumerica[] {
  const fuera = dependientesDe(propio, inds);
  const numericas = soloPreguntas(preguntas, inds).filter((p) => p.clase === "numero");
  const yaOfrecidas = new Set(numericas.map((p) => p.variable));
  return [
    ...numericas.map((p) => ({ columna: p.variable, etiqueta: p.etiqueta, indicador: null })),
    // Un promedio de una pregunta lee esa misma columna: ya se ofrece como pregunta.
    ...indicadoresConNumeroPorCaso(inds)
      .filter((i) => !fuera.has(i.id) && !yaOfrecidas.has(i.columna))
      .map((i) => ({ columna: i.columna, etiqueta: i.nombre, indicador: i.id })),
  ];
}

// ---------------------------------------------------------------------------
// Escalas
// ---------------------------------------------------------------------------

/** Las preguntas que pueden entrar a un puntaje: de opción única con dos o más opciones sustantivas. */
export function preguntasDeEscala(preguntas: readonly PreguntaDeLaBase[]): PreguntaDeLaBase[] {
  return preguntas.filter((p) => p.clase === "opcion" && sustantivas(p).length >= 2);
}

/** La firma de la escala de una pregunta: sus opciones, código y etiqueta, en orden. */
export function firmaDeEscala(p: PreguntaDeLaBase): string {
  return p.opciones.map((o) => `${o.codigo}=${o.etiqueta}`).join("|");
}

export type EscalaDeLaBase = { firma: string; rotulo: string; opciones: OpcionDePregunta[]; preguntas: number };

/** Las escalas que usan las preguntas de la base, nombradas por sus extremos: "Muy en desacuerdo a Muy de acuerdo, 4 opciones". */
export function escalasDeLaBase(preguntas: readonly PreguntaDeLaBase[]): EscalaDeLaBase[] {
  const porFirma = new Map<string, EscalaDeLaBase>();
  for (const p of preguntasDeEscala(preguntas)) {
    const firma = firmaDeEscala(p);
    const previa = porFirma.get(firma);
    if (previa) {
      previa.preguntas += 1;
      continue;
    }
    const s = sustantivas(p);
    porFirma.set(firma, {
      firma,
      rotulo: `${s[0].etiqueta} a ${s[s.length - 1].etiqueta}, ${s.length} opciones`,
      opciones: p.opciones,
      preguntas: 1,
    });
  }
  return [...porFirma.values()];
}

/**
 * El valor de cada opción en el puntaje, como lo calcula el motor: la
 * posición entre las sustantivas llevada al rango; invertida, de atrás para
 * adelante; con una sola sustantiva, el máximo. Las especiales no tienen valor.
 */
export function valoresDeOpciones(
  opciones: readonly OpcionDePregunta[],
  rango: readonly [number, number],
  invertir: boolean,
): { opcion: OpcionDePregunta; valor: number | null }[] {
  const sust = opciones.filter((o) => !esCodigoEspecial(o.codigo));
  const k = sust.length;
  const [lo, hi] = rango;
  return opciones.map((o) => {
    const i = sust.findIndex((s) => s.codigo === o.codigo);
    if (i < 0) return { opcion: o, valor: null };
    const pos = invertir ? k - 1 - i : i;
    return { opcion: o, valor: k === 1 ? hi : lo + (pos / (k - 1)) * (hi - lo) };
  });
}

/** ¿Los códigos sustantivos de la escala son enteros consecutivos? Entonces el puntaje puede ir en sus códigos. */
export function rangoDeCodigos(opciones: readonly OpcionDePregunta[]): [number, number] | null {
  const sust = opciones.filter((o) => !esCodigoEspecial(o.codigo)).map((o) => Number(o.codigo));
  if (sust.length < 2 || sust.some((n) => !Number.isInteger(n))) return null;
  for (let i = 1; i < sust.length; i += 1) if (sust[i] !== sust[i - 1] + 1) return null;
  return [sust[0], sust[sust.length - 1]];
}
