// Formulario de práctica del prototipo (`PREG`, `REPS` de tmp/revamp-armador-piezas/index.html), como contexto del
// armador. Solo lo usan los tests del modelo.

import type { ContextoArmador, OpcionPregunta, PreguntaArmador } from "../../tipos";

type Fila = [nombre: string, tipo: string, enunciado: string, lista?: string, repeticion?: string];

const FILAS: Fila[] = [
  ["n_miembros", "integer", "¿Cuántas personas viven habitualmente en este hogar?"],
  ["nombre_m", "text", "Primer nombre del miembro", undefined, "miembros"],
  ["edad_m", "integer", "¿Cuántos años cumplidos tiene?", undefined, "miembros"],
  ["fecha_nac", "date", "Fecha de nacimiento del jefe de hogar"],
  ["peso", "decimal", "Peso (kg)"],
  ["dormitorios", "integer", "¿Cuántas habitaciones usan solo para dormir?"],
  ["talla", "integer", "Talla (cm)"],
  ["inicio", "datetime", "Inicio de la entrevista (automático)"],
  ["fin", "datetime", "Fin de la entrevista (automático)"],
  ["conoc_1", "select_one", "¿Cada cuántos años se elige al alcalde?", "conoc_1"],
  ["conoc_2", "select_one", "¿Quién aprueba el presupuesto del distrito?", "conoc_2"],
  ["parentesco", "select_one", "Parentesco con el jefe de hogar", "parentesco", "miembros"],
  ["anio_viv", "integer", "¿En qué año se construyó la vivienda?"],
  ["servicios", "select_multiple", "¿Con qué servicios cuenta la vivienda?", "servicios"],
  ["pago_agua", "decimal", "¿Cuánto pagó por el agua el último mes?"],
  ["ingreso", "integer", "¿Cuál es el ingreso mensual aproximado del hogar?"],
  ["afiliacion", "text", "¿Cuál es su número de afiliación?"],
  ["minutos", "integer", "¿Cuántos minutos demora en llegar?"],
  ["programas", "select_multiple", "¿Qué programas sociales recibe el hogar?", "programas"],
  ["meses_prog", "integer", "¿Cuántos meses lleva el hogar recibiendo el programa?", undefined, "programas_rep"],
  ["internet_desde", "date", "¿Desde cuándo tiene internet fijo?"],
  ["hora_sale", "text", "¿A qué hora suele salir de su casa para atenderse?"],
  ["nota", "integer", "Del 0 al 10, ¿qué nota le pone a la municipalidad?"],
  ["conf_1", "select_one", "Grado de acuerdo: la municipalidad escucha a los vecinos", "acuerdo"],
  ["conf_2", "select_one", "Grado de acuerdo: la municipalidad informa bien sus decisiones", "acuerdo"],
  ["conf_3", "select_one", "Grado de acuerdo: los trámites municipales son rápidos", "acuerdo"],
  ["conf_4", "select_one", "Grado de acuerdo: confío en el alcalde", "acuerdo"],
  ["prio_1", "select_one", "Primera prioridad para el distrito", "prioridad"],
  ["prio_2", "select_one", "Segunda prioridad para el distrito", "prioridad"],
  ["prio_3", "select_one", "Tercera prioridad para el distrito", "prioridad"],
  ["prob_1", "select_one", "En el último mes, ¿hubo cortes de agua en su barrio?", "sino"],
  ["prob_2", "select_one", "En el último mes, ¿hubo cortes de luz en su barrio?", "sino"],
  ["prob_3", "select_one", "En el último mes, ¿quedó basura sin recoger en su calle?", "sino"],
  ["prob_4", "select_one", "En el último mes, ¿su calle estuvo sin alumbrado de noche?", "sino"],
  ["hombres", "integer", "¿Cuántos hombres viven en el hogar?"],
  ["mujeres", "integer", "¿Cuántas mujeres viven en el hogar?"],
  ["edad_jefe", "calculate", "Edad del jefe de hogar"],
  ["prog_codigo", "calculate", "Programa de esta vuelta (código)"],
];

const op = (pares: [string, string][]): OpcionPregunta[] => pares.map(([nombre, rotulo]) => ({ nombre, rotulo }));

const LISTAS: Record<string, OpcionPregunta[]> = {
  conoc_1: op([["a", "Cada 2 años"], ["b", "Cada 4 años"], ["c", "Cada 5 años"]]),
  conoc_2: op([["a", "El alcalde"], ["b", "El gobierno regional"], ["c", "El concejo municipal"]]),
  parentesco: op([["1", "Jefe o jefa"], ["2", "Cónyuge"], ["3", "Hijo o hija"], ["4", "Otro"]]),
  servicios: op([["agua", "Agua"], ["desague", "Desagüe"], ["luz", "Luz"], ["internet", "Internet"], ["ninguno", "Ninguno de los anteriores"], ["nosabe", "No sabe"], ["noopina", "No opina"]]),
  programas: op([["vaso", "Vaso de Leche"], ["juntos", "Juntos"], ["pension65", "Pensión 65"], ["qaliwarma", "Qali Warma"], ["pca", "Programa de Complementación Alimentaria (comedor popular)"], ["ninguno", "Ninguno"]]),
  acuerdo: op([["1", "Muy en desacuerdo"], ["2", "En desacuerdo"], ["3", "Ni de acuerdo ni en desacuerdo"], ["4", "De acuerdo"], ["5", "Muy de acuerdo"], ["99", "No sabe"]]),
  prioridad: op([["seg", "Seguridad"], ["lim", "Limpieza"], ["pis", "Pistas"], ["par", "Parques"], ["agu", "Agua"]]),
  sino: op([["1", "Sí"], ["2", "No"], ["99", "No sabe"]]),
};

export const PREGUNTAS: PreguntaArmador[] = FILAS.map(([nombre, tipo, enunciado, lista, repeticion]) => ({
  nombre, tipo, enunciado, ...(lista ? { lista } : {}), repeticion: repeticion ?? null,
}));

export const REPETICIONES: Record<string, string> = { miembros: "Miembros del hogar", programas_rep: "Programas del hogar" };

const base = (actual: PreguntaArmador, modo: ContextoArmador["modo"]): ContextoArmador => ({
  modo,
  actual,
  preguntas: PREGUNTAS.filter((p) => p.nombre !== actual.nombre),
  opcionesDe: (lista) => LISTAS[lista] ?? [],
  repeticiones: REPETICIONES,
});

/** Restricción de una pregunta del formulario de práctica. */
export function ctxR(nombre: string): ContextoArmador {
  const actual = PREGUNTAS.find((p) => p.nombre === nombre);
  if (!actual) throw new Error(`No existe ${nombre}`);
  return base(actual, "restriccion");
}

/** Cálculo nuevo. */
export function ctxC(): ContextoArmador {
  return base({ nombre: "calculo_1", tipo: "calculate", enunciado: "calculo_1", repeticion: null }, "calculo");
}

/** Formulario sin preguntas, para comprobar que nada se inventa. */
export function ctxVacio(modo: ContextoArmador["modo"]): ContextoArmador {
  return {
    modo,
    actual: { nombre: "q", tipo: "integer", enunciado: "Pregunta", repeticion: null },
    preguntas: [],
    opcionesDe: () => [],
    repeticiones: {},
  };
}
