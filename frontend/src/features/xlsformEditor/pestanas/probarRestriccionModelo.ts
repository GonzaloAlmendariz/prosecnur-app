import type { BuilderNode } from "../types";
import { evaluarRestriccion, valoresDeEjemplo, type ResultadoPrueba } from "../logic/probarRestriccion";
import { bloquesDesdePatron, cuerpoDeConstraint, ejemploValido, FORMATOS } from "./armador/armadorModelo";
import { ejemploNumerico, ejemploPorTipo } from "./probarCalculoModelo";
import { evaluarRestriccionConVueltas, repeticionesFiltradas, type Vuelta } from "./probarVueltas";

// Casos de «Probar valores» sacados de la regla vigente. Un formato que el armador entiende da un ejemplo válido y
// variantes que fallan por una sola cosa (falta, sobra, un espacio, una letra); lo demás usa los bordes del motor.
// Una respuesta vacía no se evalúa contra la restricción en XLSForm: se muestra así, no como «Pide corregir».

export type ResultadoCaso = ResultadoPrueba | "no-se-evalua";

export const ETIQUETA_CASO: Record<ResultadoCaso, string> = {
  acepta: "Se acepta",
  rechaza: "Pide corregir",
  "no-evaluable": "No se puede probar aquí",
  "no-se-evalua": "No se evalúa",
};

/**
 * Resultado de un valor. `respuestas`: lo que vale cada otra pregunta que la regla lee (H4: sin ellas, "no mayor que
 * otra respuesta" comparaba contra una respuesta vacía). `otrasVueltas`: en una regla que mira las vueltas de su
 * repetición, las respuestas de las demás vueltas.
 */
export function resultadoDeCaso(
  node: Pick<BuilderNode, "constraint" | "name">, valor: string, respuestas: Readonly<Record<string, string>> = {}, otrasVueltas: readonly Vuelta[] | null = null,
): ResultadoCaso {
  if (!valor.trim()) return "no-se-evalua";
  if (otrasVueltas) return evaluarRestriccionConVueltas(node.constraint, valor, node.name, respuestas, otrasVueltas);
  return evaluarRestriccion(node.constraint, valor, { ...respuestas }, node.name);
}

/** ¿La regla mira las vueltas de una repetición con un filtro? Entonces se prueba con otras vueltas. */
export const miraVueltas = (constraint: string): boolean => repeticionesFiltradas(constraint).length > 0;

export type TipoPrueba = { base: string; opciones: readonly { name: string }[]; acepta?: (valor: string) => boolean };

/** Valores iniciales de las otras preguntas: lo tecleado manda; lo demás sale del tipo, como en Cálculos. */
export function respuestasDePrueba(nombres: readonly string[], tecleados: Readonly<Record<string, string>>, tipoDe: (n: string) => TipoPrueba): Record<string, string> {
  return Object.fromEntries(nombres.map((n) => {
    if (Object.prototype.hasOwnProperty.call(tecleados, n)) return [n, tecleados[n] ?? ""];
    const t = tipoDe(n);
    return [n, ejemploPorTipo(t.base, t.opciones, t.acepta)];
  }));
}

/**
 * Vueltas de prueba: en cada una, las preguntas que se miran por vuelta. Una pregunta de opciones toma una opción
 * distinta en cada vuelta (la primera, la segunda…) y un número otro valor (3, 30, 18), para que el filtro tenga
 * vueltas que cumplen y vueltas que no.
 */
export function vueltasIniciales(campos: readonly string[], cuantas: number, tipoDe: (n: string) => TipoPrueba): Vuelta[] {
  return Array.from({ length: cuantas }, (_, i) => Object.fromEntries(campos.map((c) => {
    const t = tipoDe(c);
    if (t.base === "select_one" && t.opciones.length) return [c, t.opciones[i % t.opciones.length]!.name];
    if (["integer", "decimal", "range"].includes(t.base)) return [c, ejemploNumerico(i, t.acepta)];
    return [c, ejemploPorTipo(t.base, t.opciones, t.acepta)];
  })));
}

/** Variantes de un valor válido que rompen una sola cosa. */
function variantes(ej: string): string[] {
  const medio = Math.max(1, Math.floor(ej.length / 2));
  const otraClase = (c: string) => (/\d/.test(c) ? "a" : /\p{L}/u.test(c) ? "9" : "x");
  return [
    ej.slice(0, -1),
    ej + ej.slice(-1),
    `${ej.slice(0, medio)} ${ej.slice(medio)}`,
    ej.slice(0, medio) + otraClase(ej[medio] ?? "") + ej.slice(medio + 1),
  ].filter((v) => v && v !== ej);
}

export function casosDeRestriccion(node: BuilderNode, opciones: readonly string[] = []): string[] {
  const cuerpo = node.typeInfo.base === "text" ? cuerpoDeConstraint(node.constraint) : null;
  const leido = cuerpo !== null ? bloquesDesdePatron(cuerpo) : null;
  if (leido) {
    const formato = FORMATOS.find((f) => f.id === leido.formato);
    const ej = ejemploValido(leido.bloques, leido.formato)?.map((t) => t.texto).join("") ?? "";
    const malos = [...(formato?.malos ?? []), ...(ej ? variantes(ej) : [])].filter((v) => resultadoDeCaso(node, v) === "rechaza");
    const validos = [formato?.ej, ej].filter((v): v is string => !!v && resultadoDeCaso(node, v) === "acepta");
    const casos = [...new Set([...validos.slice(0, 1), ...malos])].slice(0, 5);
    if (casos.length) return [...casos, ""];
  }
  return valoresDeEjemplo(node, opciones);
}
