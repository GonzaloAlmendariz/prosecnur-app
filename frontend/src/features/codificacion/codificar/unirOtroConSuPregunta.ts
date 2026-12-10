// Unir desde Codificar el texto de un "Otro" con su pregunta cerrada, para recodificar sus respuestas a las opciones
// que la pregunta ya tiene. Es la misma unión que hace Preguntas (POST /pareja, opción única en modo "padre": la
// pregunta original se recodifica con sus opciones). Los códigos que ya se hubieran creado en el texto los traslada
// el motor a la cerrada al unir (api/R/codificacion_absorber_otro.R), por cualquiera de los dos caminos.

import { apiCodifPareja, guessDummyColFromOpciones, type Grupo, type PreguntaAbierta } from "../../../api/codificacion";
import { columnaOtros } from "../preguntas/modeloUnidades";

export type ResultadoDeUnir = {
  /** Códigos del texto que pasaron a la cerrada. */
  trasladados: number;
  /** Una múltiple sin opción "Otro" reconocida: falta indicarla en Preguntas. */
  faltaOpcionOtro: boolean;
};

export async function unirOtroConSuPregunta(
  texto: PreguntaAbierta,
  madre: PreguntaAbierta,
  gruposDelTexto: readonly Grupo[],
): Promise<ResultadoDeUnir> {
  const columna = texto.col_efectiva || texto.parent;
  const modo = madre.tipo === "select_one" ? "padre" : undefined;
  const otros = madre.tipo === "select_multiple" ? columnaOtros(madre) || guessDummyColFromOpciones(madre.opciones_sm) : "";
  await apiCodifPareja(madre.parent, columna, modo, otros || undefined);
  return {
    trasladados: gruposDelTexto.filter((g) => g.origen !== "existente" && g.respuestas.length > 0).length,
    faltaOpcionOtro: madre.tipo === "select_multiple" && !otros,
  };
}
