// =============================================================================
// cuestionario/modeloFicha.ts — la ficha de solo lectura de una pregunta
// =============================================================================
// En «Vista del cuestionario» el clic en una pregunta despliega su ficha bajo
// ella (ítem 50): tipo, variable, obligatoriedad, condición en lenguaje llano,
// lista de opciones y restricción. Nada de esto navega; la única salida al
// Constructor es «Editar en Constructor».
// =============================================================================

import { typeLabel } from "../parsing/parseType";
import { aparienciaActiva, aparienciasDe } from "../canvas/ficha/modeloFicha";
import type { OpcionDoc, PreguntaDoc } from "./modeloCuestionario";

export type FichaPregunta = {
  numero: number;
  variable: string;
  tipo: string;
  obligatoria: boolean;
  /** "Aparece si" en lenguaje llano; null si no tiene condición propia. */
  condicion: string | null;
  /** Condiciones de las secciones que la contienen: también deciden si aparece. */
  heredadas: readonly { seccion: string; condicion: string }[];
  /** Cómo se muestra en la plataforma (el nombre de la ficha del Constructor); null si el tipo se ve de una sola forma. */
  apariencia: string | null;
  lista: { nombre: string; opciones: readonly OpcionDoc[] } | null;
  /** La restricción en una frase (un rango) o, si no se reconoce, la regla tal cual. */
  restriccion: { texto: string; tecnica: boolean } | null;
  mensajeRestriccion: string | null;
};

export function textoRango(rango: NonNullable<PreguntaDoc["rango"]>): string {
  if (rango.min && rango.max) return `entre ${rango.min} y ${rango.max}`;
  return rango.min ? `desde ${rango.min}` : `hasta ${rango.max}`;
}

export function fichaDePregunta(pregunta: PreguntaDoc): FichaPregunta {
  const { nodo } = pregunta;
  const regla = nodo.constraint.trim();
  const restriccion = !regla
    ? null
    : pregunta.rango
      ? { texto: `El valor va ${textoRango(pregunta.rango)}.`, tecnica: false }
      : { texto: regla, tecnica: true };
  const listName = nodo.typeInfo.listName.trim();
  return {
    numero: pregunta.numero,
    variable: nodo.name,
    tipo: typeLabel(nodo.typeInfo.base),
    obligatoria: nodo.required,
    condicion: pregunta.condicion,
    heredadas: pregunta.heredadas,
    apariencia: aparienciaDe(nodo.typeInfo.base, nodo.appearance),
    lista: listName ? { nombre: listName, opciones: pregunta.opciones } : null,
    restriccion,
    mensajeRestriccion: nodo.constraint_message?.trim() || null,
  };
}

/** Nombre de la apariencia activa ("Escala Likert", "Desplegable"); null si el tipo no tiene dónde elegir. */
export function aparienciaDe(base: string, appearance: string): string | null {
  const opciones = aparienciasDe(base);
  if (!opciones) return null;
  const activa = aparienciaActiva(base, appearance ?? "");
  return opciones.find((o) => o.valor === activa)?.nombre ?? null;
}
