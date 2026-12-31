// Textos del momento del envío siguiente (MomentoDelEnvio.tsx).

import type { MomentoDelEnvio } from "../../../api/mailMomento";
import { diaDeLaSemana, leerFecha } from "../../../lib/formatoFecha";
import { formatoConteoDe } from "../../../lib/formatoNumero";

/** "respuestas a la invitación llegaron en los 2 primeros días (98.5 %)". */
export function llegaronEn(m: Pick<MomentoDelEnvio, "envio" | "total" | "primeros" | "en_primeros">): string {
  const pct = `(${((100 * m.en_primeros) / m.total).toFixed(1)} %)`;
  const plazo = m.primeros === 1 ? "el mismo día" : `en los ${m.primeros} primeros días`;
  const envio = /^invitaci/i.test(m.envio) ? "a la invitación" : `a "${m.envio}"`;
  return `respuestas ${envio} llegaron ${plazo} ${pct}`;
}

/** ", 3 días después"; vacío si la fecha no es posterior a la salida. */
export function separacion(m: Pick<MomentoDelEnvio, "salida" | "siguiente">): string {
  const a = leerFecha(m.salida);
  const b = leerFecha(m.siguiente.fecha);
  if (!a || !b) return "";
  const dias = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return dias > 0 ? `, ${formatoConteoDe(dias, "día")} después` : "";
}

export const diaDeLaBarra = (fecha: string): string => `${diaDeLaSemana(fecha)} ${leerFecha(fecha)?.getDate() ?? ""}`.trim();
