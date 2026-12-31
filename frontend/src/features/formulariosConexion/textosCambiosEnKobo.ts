// Textos de la comparación con Kobo: qué cambia y qué pasa con las respuestas ya recogidas.

import type { CambioEnKobo, ComparacionConKobo } from "../../api/formulariosConexion";
import { typeLabel } from "../xlsformEditor/parsing/parseType";

const entre = (t: string) => `"${t}"`;
const cita = (texto: string, codigo: string) => (texto ? `${entre(texto)} (${codigo})` : codigo);
const enPreguntas = (nombres: string[]) => (nombres.length === 1 ? `la pregunta ${nombres[0]}` : `las preguntas ${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`);

export function textoDeCambio(c: CambioEnKobo): { titulo: string; efecto: string; arreglo?: string } {
  switch (c.clase) {
    case "codigo_pregunta":
      return {
        titulo: `Código de ${c.texto ? entre(c.texto) : "una pregunta"}: ${c.de} pasa a ${c.a}`,
        efecto: "Kobo crea otra columna: las respuestas anteriores quedan en una y las nuevas en otra.",
        arreglo: `Conservar el código ${c.de}`,
      };
    case "pregunta_quitada":
      return { titulo: `Pregunta eliminada: ${cita(c.texto, c.de)}`, efecto: "Sus respuestas quedan en Kobo, en una columna que ya no está en el formulario." };
    case "tipo_pregunta":
      return {
        titulo: `Tipo de ${cita(c.texto, c.nombre)}: ${typeLabel(c.de)} pasa a ${typeLabel(c.a)}`,
        efecto: "La misma columna reúne respuestas de los dos tipos. Con un código nuevo quedan separadas.",
      };
    case "entra_repeticion":
      return { titulo: `${cita(c.texto, c.nombre)} pasa a una sección repetible`, efecto: "Las respuestas nuevas van a otra tabla, separadas de las anteriores." };
    case "sale_repeticion":
      return { titulo: `${cita(c.texto, c.nombre)} sale de una sección repetible`, efecto: "Las respuestas nuevas van a otra tabla, separadas de las anteriores." };
    case "codigo_opcion":
      return {
        titulo: `Código de la opción ${entre(c.texto)}: ${c.de} pasa a ${c.a}`,
        efecto: `En ${enPreguntas(c.preguntas)}, la misma opción queda con dos códigos.`,
        arreglo: `Conservar el código ${c.de}`,
      };
    case "opcion_quitada":
      return {
        titulo: `Opción eliminada: ${cita(c.texto, c.de)}`,
        efecto: `En ${enPreguntas(c.preguntas)}, quienes la eligieron quedan con el código y sin su texto.`,
        arreglo: "Mantener la opción oculta",
      };
    case "texto_opcion":
      return {
        titulo: `Texto de la opción ${c.de}: ${entre(c.antes)} pasa a ${entre(c.texto)}`,
        efecto: `En ${enPreguntas(c.preguntas)}, las respuestas anteriores se leerán con el texto nuevo. Si es otra opción, necesita otro código.`,
      };
  }
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que solo rige para las respuestas siguientes, en una línea por tema. */
export function lineasDeNuevas(n: Extract<ComparacionConKobo, { legible: true }>["nuevas"]): string[] {
  return [
    n.preguntas ? plural(n.preguntas, "pregunta nueva", "preguntas nuevas") : "",
    n.opciones ? plural(n.opciones, "opción nueva", "opciones nuevas") : "",
    n.textos ? plural(n.textos, "pregunta con otro texto", "preguntas con otro texto") : "",
    n.reglas ? plural(n.reglas, "pregunta con otra condición, restricción o cálculo", "preguntas con otra condición, restricción o cálculo") : "",
  ].filter(Boolean);
}
