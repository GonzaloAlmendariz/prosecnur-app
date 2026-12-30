// Mediciones anteriores (ADR 0171), sin interfaz: qué cifra va en cada celda, cómo cambia lo guardado con cada acción y
// cómo se lee una tabla pegada desde Excel. Los cálculos de porcentajes son del motor.

import type { CifraAnterior, DetalleAnterior, MedicionAnterior, Mediciones, PreguntaElegible, PublicoComparado, VistaMediciones } from "../../../../api/graficosMediciones";
import { paraBuscar } from "../../../../lib/busqueda";
import { ROTULO_ACTUAL } from "./textosMediciones";

export const codigosDeCorte = (corte: string): string[] => corte.split(",").map((c) => c.trim()).filter(Boolean);

let consecutivo = 0;
/** Identificador nuevo: fecha en base 36 y un consecutivo, para que dos altas en el mismo instante no se repitan. */
export const nuevoId = (prefijo: string): string => `${prefijo}-${Date.now().toString(36)}${(consecutivo++).toString(36)}`;

/** "71", "71.5", "71,5" o "71 %" como número de 0 a 100; `null` si está vacía y `undefined` si no se entiende. */
export function leerPorcentaje(texto: string): number | null | undefined {
  const t = texto.replace(/[%\s\u00a0]/g, "").replace(",", ".");
  if (!t) return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined;
  const n = Number(t);
  return n >= 0 && n <= 100 ? n : undefined;
}

/** Casos: un entero, con o sin separador de miles. */
export function leerCasos(texto: string): number | null | undefined {
  const t = texto.trim();
  if (!t) return null;
  if (!/^(\d+|\d{1,3}([,.\s\u00a0]\d{3})+)$/.test(t)) return undefined;
  return Number(t.replace(/\D/g, ""));
}

export type CeldaDeTabla = { valor: number | null; n: number | null; leida: boolean };

/** La cifra de un público en una medición: la escrita o la que suma el motor con las respuestas leídas. */
export function celdaDe(m: VistaMediciones["anteriores"][number], pregunta: string, publico: string): CeldaDeTabla {
  const c = m.cifras.find((x) => x.pregunta === pregunta && x.publico === publico);
  if (!c) return { valor: null, n: null, leida: false };
  if (!c.opciones) return { valor: c.valor, n: c.n, leida: false };
  return { valor: m.leidas.find((x) => x.pregunta === pregunta && x.publico === publico)?.valor ?? null, n: c.n, leida: true };
}

export const tieneCifras = (m: MedicionAnterior, pregunta: string): boolean => m.cifras.some((c) => c.pregunta === pregunta);

const enMedicion = (med: Mediciones, id: string, f: (m: MedicionAnterior) => MedicionAnterior): Mediciones =>
  ({ ...med, anteriores: med.anteriores.map((m) => (m.id === id ? f(m) : m)) });

/** Escribe o borra la cifra de una celda. Una cifra escrita sobre una leída la reemplaza y conserva sus casos. */
export function conCifra(med: Mediciones, id: string, pregunta: string, publico: string, cambio: { valor?: number | null; n?: number | null }): Mediciones {
  return enMedicion(med, id, (m) => {
    const previa = m.cifras.find((c) => c.pregunta === pregunta && c.publico === publico);
    const nueva: CifraAnterior = {
      pregunta, publico,
      n: cambio.n !== undefined ? cambio.n : previa?.n ?? null,
      valor: cambio.valor !== undefined ? cambio.valor : previa?.valor ?? null,
      opciones: cambio.valor !== undefined ? null : previa?.opciones ?? null,
    };
    // Sin porcentaje no hay resultado: los casos sueltos no se guardan.
    const vacia = nueva.valor === null && !nueva.opciones;
    const otras = m.cifras.filter((c) => c !== previa);
    return { ...m, cifras: vacia ? otras : [...otras, nueva] };
  });
}

export function conDetalle(med: Mediciones, id: string, pregunta: string, cambio: Partial<DetalleAnterior>): Mediciones {
  return enMedicion(med, id, (m) => {
    const d = { ...m.detalles[pregunta], ...cambio };
    for (const k of Object.keys(d) as (keyof DetalleAnterior)[]) if (d[k] === undefined || d[k] === "") delete d[k];
    return { ...m, detalles: { ...m.detalles, [pregunta]: d } };
  });
}

/** Cambia las respuestas que suman. Las cifras escritas eran de otras respuestas, así que se retiran. */
export function conCorte(med: Mediciones, pregunta: string, codigos: readonly string[]): { mediciones: Mediciones; retiradas: number } {
  let retiradas = 0;
  const anteriores = med.anteriores.map((m) => ({
    ...m,
    cifras: m.cifras.filter((c) => {
      const queda = c.pregunta !== pregunta || !!c.opciones;
      if (!queda) retiradas += 1;
      return queda;
    }),
  }));
  return { mediciones: { ...med, anteriores, preguntas: med.preguntas.map((q) => (q.id === pregunta ? { ...q, corte: codigos.join(",") } : q)) }, retiradas };
}

/** Enciende o apaga una respuesta, en el orden de la escala. Con varias respuestas por persona se compara una a la vez. */
export function alternarRespuesta(p: PreguntaElegible, corte: string, codigo: string): string[] {
  const actuales = codigosDeCorte(corte);
  if (p.tipo === "varias") return [codigo];
  const siguientes = actuales.includes(codigo) ? actuales.filter((c) => c !== codigo) : [...actuales, codigo];
  return p.opciones.map((o) => o.codigo).filter((c) => siguientes.includes(c));
}

/** Respuestas de una pregunta de varias que ya se comparan en otra entrada: cada una lleva sus propias cifras. */
export const respuestasTomadas = (preguntas: Mediciones["preguntas"], variable: string, id = ""): string[] =>
  preguntas.filter((q) => q.variable === variable && q.id !== id).flatMap((q) => codigosDeCorte(q.corte));

/** ¿Se puede agregar? Una pregunta va una vez; la de varias respuestas, una vez por respuesta. */
export function sePuedeAgregar(p: PreguntaElegible, preguntas: Mediciones["preguntas"]): boolean {
  const suyas = preguntas.filter((q) => q.variable === p.variable);
  if (!suyas.length) return true;
  const tomadas = respuestasTomadas(preguntas, p.variable);
  // Con una entrada todavía sin respuesta no hace falta otra.
  return p.tipo === "varias" && suyas.every((q) => q.corte) && p.opciones.some((o) => o.sustantiva && !tomadas.includes(o.codigo));
}

export function conPreguntas(med: Mediciones, nuevas: readonly PreguntaElegible[]): Mediciones {
  return { ...med, preguntas: [...med.preguntas, ...nuevas.map((p) => ({ id: nuevoId("q"), variable: p.variable, corte: p.corte_sugerido, indicador: "", rotulo: "" }))] };
}

export function sinPregunta(med: Mediciones, id: string): Mediciones {
  return { ...med, preguntas: med.preguntas.filter((q) => q.id !== id), anteriores: med.anteriores.map((m) => ({ ...m, cifras: m.cifras.filter((c) => c.pregunta !== id) })) };
}

export const sinMedicion = (med: Mediciones, id: string): Mediciones => ({ ...med, anteriores: med.anteriores.filter((m) => m.id !== id) });

export const medicionEscrita = (rotulo: string): MedicionAnterior => ({ id: nuevoId("m"), rotulo, origen: "escrita", fuente: "", detalles: {}, cifras: [] });

/** Causa por la que un nombre no sirve, o "". `propio` es el nombre que la medición ya tenía. */
export function errorDeNombre(nombre: string, v: VistaMediciones, propio = ""): string {
  const n = nombre.trim();
  if (!n) return "Falta el nombre";
  if (n === propio) return "";
  if (v.anteriores.some((m) => m.rotulo === n) || v.rotulo_actual === n) return `Ya hay una medición "${n}"`;
  return "";
}

/** El año anterior a la primera medición, o al de la actual: lo que más probablemente se agrega. */
export function nombrePropuesto(v: VistaMediciones): string {
  const anio = (t: string) => (/^\d{4}$/.test(t) ? Number(t) : null);
  const usados = new Set(v.anteriores.map((m) => anio(m.rotulo)));
  let a = anio(v.rotulo_actual);
  if (a === null) return "";
  do { a -= 1; } while (usados.has(a));
  return String(a);
}

const ES_ANIO = /^\d{4}$/;
/** Con años por nombre el motor las ordena; con los demás, el orden lo pone el analista. */
export const ordenPropio = (v: VistaMediciones): boolean => v.anteriores.length > 1 && !v.anteriores.every((m) => ES_ANIO.test(m.rotulo));

/** Lleva una medición detrás de otra; con `tras` vacío, al comienzo. */
export function conPosicion(med: Mediciones, id: string, tras: string): Mediciones {
  const m = med.anteriores.find((x) => x.id === id);
  if (!m || tras === id) return med;
  const resto = med.anteriores.filter((x) => x.id !== id);
  const i = resto.findIndex((x) => x.id === tras) + 1;
  return { ...med, anteriores: [...resto.slice(0, i), m, ...resto.slice(i)] };
}

// ---------- Pegar desde Excel ----------

export type Pegado = {
  /** Mediciones reconocidas, en el orden de sus columnas; `nueva` si todavía no existe. */
  columnas: { rotulo: string; nueva: boolean }[];
  filas: { clave: string; publico: string; valores: (number | null)[] }[];
  /** Filas cuyo público no está en el estudio. */
  sinPublico: string[];
  error: string;
};

const separar = (texto: string): string[][] => {
  const lineas = texto.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const sep = lineas.some((l) => l.includes("\t")) ? "\t" : ";";
  return lineas.map((l) => l.split(sep).map((c) => c.trim()));
};

/** Lee una tabla con los públicos en filas y las mediciones en columnas. Todo se empareja por nombre, nunca por posición. */
export function leerPegado(texto: string, v: VistaMediciones): Pegado {
  const vacio: Pegado = { columnas: [], filas: [], sinPublico: [], error: "" };
  if (!texto.trim()) return vacio;
  const [cabeza, ...cuerpo] = separar(texto);
  const actual = v.rotulo_actual || ROTULO_ACTUAL;
  const cols = cabeza.map((rotulo, i) => ({ rotulo, i })).slice(1).filter((c) => c.rotulo && c.rotulo !== actual);
  if (!cols.length || !cuerpo.length) return { ...vacio, error: "La primera fila lleva las mediciones y la primera columna, los públicos." };
  if (new Set(cols.map((c) => c.rotulo)).size < cols.length) return { ...vacio, error: "Hay dos columnas con el mismo nombre." };
  const publicos = new Map(v.publicos.map((p) => [paraBuscar(p.rotulo), p] as const));
  const filas: Pegado["filas"] = [];
  const sinPublico: string[] = [];
  for (const linea of cuerpo) {
    const p: PublicoComparado | undefined = publicos.get(paraBuscar(linea[0]));
    if (!p) { if (linea[0]) sinPublico.push(linea[0]); continue; }
    const valores: (number | null)[] = [];
    for (const c of cols) {
      const x = leerPorcentaje(linea[c.i] ?? "");
      if (x === undefined) return { ...vacio, error: `"${linea[c.i]}", de ${p.rotulo} en ${c.rotulo}, no es un porcentaje de 0 a 100.` };
      valores.push(x);
    }
    filas.push({ clave: p.clave, publico: p.rotulo, valores });
  }
  const todos = filas.flatMap((f) => f.valores).filter((x): x is number => x !== null);
  if (!filas.length) return { ...vacio, sinPublico, error: "Ningún público de la tabla está en el estudio." };
  if (!todos.length) return { ...vacio, sinPublico, error: "La tabla no tiene cifras." };
  if (todos.length > 1 && todos.every((x) => x <= 1) && todos.some((x) => x > 0 && x < 1)) return { ...vacio, sinPublico, error: "Las cifras van de 0 a 100. En Excel, copia las celdas con formato de porcentaje." };
  return { columnas: cols.map((c) => ({ rotulo: c.rotulo, nueva: !v.anteriores.some((m) => m.rotulo === c.rotulo) })), filas, sinPublico, error: "" };
}

export function conPegado(med: Mediciones, pregunta: string, p: Pegado): Mediciones {
  let out = med;
  p.columnas.forEach((col, j) => {
    if (!out.anteriores.some((m) => m.rotulo === col.rotulo)) out = { ...out, anteriores: [...out.anteriores, medicionEscrita(col.rotulo)] };
    const id = out.anteriores.find((m) => m.rotulo === col.rotulo)!.id;
    for (const f of p.filas) if (f.valores[j] !== null) out = conCifra(out, id, pregunta, f.clave, { valor: f.valores[j] });
  });
  return out;
}

/** La lámina de una pregunta comparada: el tipo "Resultado por medición" con sus respuestas ya elegidas. */
export function laminaDe(p: PreguntaElegible, corte: string, variasBases: boolean): Record<string, unknown> {
  const vars = variasBases && p.bases.length ? p.bases.map((b) => `${b}$${p.variable}`) : [p.variable];
  return { titulo: p.rotulo, grafico: { graficador: "p_sintesis_anios", args: { vars, corte } } };
}
