import type { PreguntaAbierta } from "../../api/codificacion";

/**
 * Las preguntas que se codifican en Codificar, en el orden del formulario.
 * El texto de un "Otro, especifique" emparejado se codifica dentro de su
 * pregunta de opción: si además quedó marcado por su cuenta, no se lista dos veces.
 */
export function marcadasParaCodificar(data: readonly PreguntaAbierta[]): PreguntaAbierta[] {
  const aportanTexto = new Set(
    data
      .filter((p) => p.marcada && p.pareja && Object.keys(p.pareja).length > 0 && p.text_col && p.text_col !== p.parent)
      .map((p) => p.text_col),
  );
  return data
    .filter((p) => p.marcada && !aportanTexto.has(p.parent))
    .sort((a, b) => (a.q_order ?? 999999) - (b.q_order ?? 999999));
}
