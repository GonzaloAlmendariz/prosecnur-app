// Aplicar: qué cambió en los códigos después de aplicarlos. Puro.
import type { PreguntaCambiada } from "../../../api/codificacionCambios";
import { formatoConteo } from "../../../lib/formatoNumero";

/** "1 pregunta cambió", "2 preguntas cambiaron". */
export function rotuloDeCambiadas(n: number): string {
  return n === 1 ? "1 pregunta cambió" : `${formatoConteo(n)} preguntas cambiaron`;
}

export type FilaCambiada = { id: string; codigo: string; categoria: string; antes: string; enLaBase: string; enCodificar: string; cambio: boolean };

/** Una fila por código y, al final, las respuestas que ningún código recoge. */
export function filasCambiadas(pregunta: PreguntaCambiada): FilaCambiada[] {
  const filas = pregunta.codigos.map((c) => ({
    id: c.codigo,
    codigo: c.codigo,
    categoria: c.etiqueta || "Sin etiqueta",
    antes: c.etiquetaEnLaBase && c.etiquetaEnLaBase !== c.etiqueta ? c.etiquetaEnLaBase : "",
    enLaBase: formatoConteo(c.enLaBase),
    enCodificar: formatoConteo(c.enCodificar),
    cambio: c.enLaBase !== c.enCodificar,
  }));
  const { sinCodigoEnLaBase: base, sinCodigoEnCodificar: codificar } = pregunta;
  if ((base ?? 0) > 0 || (codificar ?? 0) > 0) {
    filas.push({
      id: "sin-codigo",
      codigo: "",
      categoria: pregunta.numerica ? "Sin rango" : "Sin código",
      antes: "",
      enLaBase: base === null ? "" : formatoConteo(base),
      enCodificar: codificar === null ? "" : formatoConteo(codificar),
      cambio: base !== codificar,
    });
  }
  return filas;
}
