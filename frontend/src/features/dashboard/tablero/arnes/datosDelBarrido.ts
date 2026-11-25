/**
 * Datos sintéticos del barrido de bloques (solo desarrollo): el contenido de cada caso de la matriz (cardinalidad baja,
 * media y alta; rótulos de 80 a 120 caracteres; y un contenido especial con una celda protegida, un grupo de base
 * pequeña, un grupo sin casos y una cifra de 100.0 %), con la forma que escribe R (pasa por `normalizarResultado`).
 *
 * Solo lo importan el arnés del barrido (`arnes/barrido.html`) y sus pruebas. No entra en la app ni en el visor.
 */

import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Consulta, Resultado } from "../modelo/tipos";

export const CLAVES_DE_CONTENIDO = ["bajo", "medio", "alto", "largo", "especial"] as const;
export type ClaveDeContenido = (typeof CLAVES_DE_CONTENIDO)[number];

export type Contenido = { clave: ClaveDeContenido; opciones: number; grupos: number; preguntas: number; largo: boolean; especial: boolean };

export const CONTENIDOS: Readonly<Record<ClaveDeContenido, Contenido>> = {
  bajo: { clave: "bajo", opciones: 2, grupos: 2, preguntas: 3, largo: false, especial: false },
  medio: { clave: "medio", opciones: 5, grupos: 3, preguntas: 5, largo: false, especial: false },
  alto: { clave: "alto", opciones: 12, grupos: 7, preguntas: 12, largo: false, especial: false },
  largo: { clave: "largo", opciones: 5, grupos: 3, preguntas: 5, largo: true, especial: false },
  especial: { clave: "especial", opciones: 5, grupos: 4, preguntas: 5, largo: false, especial: true },
};

const OPCIONES_CORTAS = ["Mucho", "Bastante", "Algo", "Poco", "Nada", "No sabe", "Siempre", "Casi siempre", "A veces", "Casi nunca", "Nunca", "No responde"];
const OPCIONES_DE_DOS = ["Sí", "No"];
/** Rótulos de 80 a 120 caracteres, distintos desde su comienzo y también en su final. */
const OPCIONES_LARGAS = [
  "La atención recibida en el establecimiento de salud durante la última visita resolvió por completo el problema",
  "El personal explicó con claridad el tratamiento y respondió todas las preguntas de la familia durante la consulta",
  "El tiempo de espera antes de ser atendido fue razonable en comparación con otras visitas al mismo establecimiento",
  "Las instalaciones estaban limpias, ordenadas y contaban con los equipos necesarios para la atención requerida",
  "Recomendaría este establecimiento a un familiar o a una persona cercana que necesite el mismo tipo de atención",
  "Los medicamentos indicados estuvieron disponibles en la farmacia del establecimiento el mismo día de la consulta",
  "El trato del personal administrativo en la ventanilla de admisión fue respetuoso durante todo el trámite realizado",
  "La información sobre horarios y requisitos estaba a la vista y coincidía con lo que indicó el personal de admisión",
  "El costo total de la atención, incluidos exámenes y medicamentos, estuvo dentro de lo que el hogar podía pagar",
  "La cita se pudo reservar por teléfono o por internet sin tener que acudir en persona al establecimiento de salud",
  "El establecimiento queda a una distancia que se puede recorrer a pie o con un solo medio de transporte público",
  "Después de la consulta alguien del establecimiento se comunicó con el hogar para saber cómo seguía la persona",
];
const GRUPOS_DE_DOS = ["Hombre", "Mujer"];
const GRUPOS_CORTOS = ["Lima Norte", "Lima Sur", "Lima Este", "Lima Centro", "Callao", "Lima provincias", "Resto del país"];
const GRUPOS_LARGOS = ["Primaria completa o incompleta, o sin nivel educativo", "Secundaria completa o incompleta en institución pública", "Educación superior universitaria o técnica, completa o incompleta"];
const INSTITUCIONES = ["Policía nacional", "Municipalidad de su distrito", "Poder judicial", "Juntas vecinales", "Medios de comunicación", "Congreso", "Fiscalía", "Gobierno regional", "Fuerzas armadas", "Iglesia", "Defensoría del pueblo", "Partidos políticos"];
const ESCALA = ["Nada", "Poco", "Algo", "Bastante", "Mucho"];

export const opcionDe = (i: number, c: Contenido): string => (c.largo ? OPCIONES_LARGAS[i % OPCIONES_LARGAS.length] : c.opciones === 2 ? OPCIONES_DE_DOS[i] : OPCIONES_CORTAS[i % OPCIONES_CORTAS.length]);
export const grupoDe = (j: number, c: Contenido): string => (c.largo ? GRUPOS_LARGOS[j % GRUPOS_LARGOS.length] : c.grupos === 2 ? GRUPOS_DE_DOS[j] : GRUPOS_CORTOS[j % GRUPOS_CORTOS.length]);
/** El enunciado de la pregunta `k` de una batería: su parte distintiva es la institución (o la frase larga entera). */
export const preguntaDe = (k: number, c: Contenido): string => (c.largo ? `¿Qué tan de acuerdo está con esta afirmación? ${OPCIONES_LARGAS[k % OPCIONES_LARGAS.length]}` : `¿Cuánta confianza tiene usted en ${INSTITUCIONES[k % INSTITUCIONES.length].toLowerCase()}?`);
export const rotuloDePregunta = (k: number, c: Contenido): string | null => (c.largo ? null : INSTITUCIONES[k % INSTITUCIONES.length]);

/** Base de cada grupo. En el contenido especial, el tercero tiene 24 casos (base pequeña) y el cuarto, ninguno. */
export function baseDeGrupo(j: number, c: Contenido): number {
  if (c.especial && j === 2) return 24;
  if (c.especial && j === 3) return 0;
  return 180 + ((j * 53) % 240);
}

/** Proporciones que suman uno, decrecientes y distintas, para `n` categorías, giradas `giro` lugares. */
function proporciones(n: number, giro = 0): number[] {
  const pesos = Array.from({ length: n }, (_, i) => 1 / (i + 1.6));
  const suma = pesos.reduce((a, b) => a + b, 0);
  const ps = pesos.map((p) => Math.round((p / suma) * 1000) / 1000);
  return ps.map((_p, i) => ps[(i + giro) % n]);
}

const comun = { corte: [], ponderado: false, avisos: [], grupos: [] };

export function normal(crudo: unknown): Resultado {
  const r = normalizarResultado(crudo);
  if (!r) throw new Error("resultado del barrido vacío");
  return r;
}

type Cruda = { codigo: string; etiqueta: string; segmento_codigo: string | null; segmento_etiqueta: string | null; valor: number | null; n: number | null; denominador: number | null; estado: string };

/** Las celdas de un grupo (o del Total, con `j` nulo) para una lista de opciones. */
function celdasDe(etiquetas: readonly string[], j: number | null, c: Contenido, base: number, giro = 0): Cruda[] {
  const ps = proporciones(etiquetas.length, j === null ? 0 : j + giro);
  const seg: [string | null, string | null] = j === null ? [null, null] : [String(j + 1), grupoDe(j, c)];
  return etiquetas.map((e, i) => {
    const id = { codigo: String(i + 1), etiqueta: e, segmento_codigo: seg[0], segmento_etiqueta: seg[1] };
    if (base === 0) return { ...id, valor: null, n: 0, denominador: 0, estado: "sin_casos" };
    // Especial: una celda protegida en el segundo grupo y en el Total; el primer grupo, con 100.0 % en su primera opción.
    if (c.especial && (j === 1 || j === null) && i === etiquetas.length - 1) return { ...id, valor: null, n: null, denominador: null, estado: "suprimida" };
    if (c.especial && j === 0) return { ...id, valor: i === 0 ? 1 : 0, n: null, denominador: base, estado: "publicable" };
    return { ...id, valor: ps[i], n: j === null ? Math.round(ps[i] * base) : null, denominador: base, estado: "publicable" };
  });
}

const BASE_TOTAL = 1283;

/** Una pregunta por grupos y su Total: `opciones` por `grupos`. */
export function cruceDe(c: Contenido, variable = "P1", etiquetas: readonly string[] = Array.from({ length: c.opciones }, (_, i) => opcionDe(i, c)), giro = 0): { r: Resultado; total: Resultado } {
  const grupos = Array.from({ length: c.grupos }, (_, j) => j);
  const r = normal({
    ...comun, medida: "cruce", variables: [variable], cruce: "SEG", escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: BASE_TOTAL,
    celdas: grupos.flatMap((j) => celdasDe(etiquetas, j, c, baseDeGrupo(j, c), giro)),
  }); // prettier-ignore
  const total = normal({ ...comun, medida: "frecuencia", variables: [variable], cruce: null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: BASE_TOTAL, celdas: celdasDe(etiquetas, null, c, BASE_TOTAL, giro) });
  return { r, total };
}

/** Una batería por grupos y su Total: una parte por pregunta, cada una con la escala de cinco respuestas. */
export function bateriaDe(c: Contenido): { r: Resultado; total: Resultado; variables: string[]; enunciados: Record<string, string>; rotulos: Record<string, string> } {
  const variables = Array.from({ length: c.preguntas }, (_, k) => `A${k + 1}`);
  const partes = variables.map((v, k) => ({ clave: v, etiqueta: preguntaDe(k, c), ...cruceDe(c, v, ESCALA, k) }));
  const base = { ...comun, variables, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: BASE_TOTAL, celdas: [] };
  const r = normal({ ...base, medida: "cruce", cruce: "SEG", partes: partes.map((p) => ({ clave: p.clave, etiqueta: p.etiqueta, resultado: p.r })) });
  const total = normal({ ...base, medida: "frecuencia", cruce: null, partes: partes.map((p) => ({ clave: p.clave, etiqueta: p.etiqueta, resultado: p.total })) });
  const rotulos = Object.fromEntries(variables.flatMap((v, k) => (rotuloDePregunta(k, c) ? [[v, rotuloDePregunta(k, c) as string]] : [])));
  return { r, total, variables, enunciados: Object.fromEntries(variables.map((v, k) => [v, preguntaDe(k, c)])), rotulos };
}

export function bloqueDe(id: string, tipo: Bloque["tipo"], consulta: Partial<Consulta>, aspecto: Bloque["aspecto"]): Bloque {
  return {
    id,
    tipo,
    posicion: { col: 0, fila: 0, ancho: 12, alto: 8 },
    consulta: { medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...consulta },
    aspecto,
    interaccion: {},
    animacion: {},
  };
}

export const TITULO_CORTO = "Confianza en la municipalidad";
export const TITULO_LARGO = "¿Qué tan de acuerdo está con la calidad de la atención que recibió su familia en el establecimiento durante la última visita?";
export const tituloDe = (c: Contenido): string => (c.largo ? TITULO_LARGO : TITULO_CORTO);

/**
 * El contenido especial sobre el resultado de un tipo sin grupos: su primera cifra pasa a 100.0 %, la segunda queda
 * protegida y las demás pasan a 0: lo publicado suma uno, como en una base real (una opción con el 100.0 % deja a las
 * otras en cero; antes conservaban su cifra y una barra apilada sumaba 186 %). También en la primera parte. No toca lo
 * que ya viene partido por grupos (lo arma `cruceDe`).
 */
export function conEspeciales(r: Resultado): Resultado {
  const celdas = r.celdas.map((x, i) => {
    if (x.segmento_codigo !== null || x.valor === null) return x;
    if (i === 0) return { ...x, valor: 1, n: x.denominador ?? x.n };
    if (i === 1) return { ...x, valor: null, n: null, denominador: null, estado: "suprimida" as const };
    return { ...x, valor: 0, n: x.n === null ? null : 0 };
  });
  return { ...r, celdas, partes: r.partes.map((p, k) => (k === 0 ? { ...p, resultado: conEspeciales(p.resultado) } : p)) };
}
