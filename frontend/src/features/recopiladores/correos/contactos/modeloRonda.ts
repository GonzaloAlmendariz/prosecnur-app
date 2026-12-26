// Las cifras de la lista propuesta para una ronda posterior, en palabras. Puro.

import type { ListaDeLaRonda } from "../../../../api/mailRonda";
import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";

type Oferta = Extract<ListaDeLaRonda, { disponible: true }>;

export function cifrasDeLaRonda(o: Oferta): { titulo: string; fuera: string } {
  const parciales = o.parciales ? ` y ${formatoConteo(o.parciales)} con respuesta parcial` : "";
  const fuera = [
    o.efectivas ? `${formatoConteo(o.efectivas)} con respuesta completa` : "",
    o.rechazos ? formatoConteoDe(o.rechazos, "rechazo") : "",
  ].filter(Boolean);
  return {
    titulo: `${formatoConteo(o.sin_respuesta)} sin respuesta${parciales}`,
    fuera: fuera.length ? `${o.efectivas + o.rechazos === 1 ? "Queda" : "Quedan"} fuera ${fuera.join(" y ")}.` : "",
  };
}
