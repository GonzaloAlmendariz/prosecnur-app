// Un gráfico que ordena solo sus filas (las divergentes por acuerdo, la brecha por diferencia) no sale en el orden de la
// tabla: moverlas ahí no cambia nada. El valor por defecto y su nombre salen del registro del motor (`orden`).

import type { ArgMetadata } from "../../../../api/graficos";
import { separadoresDe } from "../brecha/separadoresFilas";

/** Cómo ordena la lámina ("por acuerdo"), o `null` si respeta el orden de la tabla. */
export function ordenAutomatico(args: readonly ArgMetadata[], valores: Readonly<Record<string, unknown>>): string | null {
  const orden = args.find((a) => a.name === "orden");
  if (!orden?.choices?.some((c) => c.value === "declarado")) return null;
  if (separadoresDe(valores).length) return null;   // un separador fija el orden declarado
  const valor = String(valores.orden ?? orden.default ?? "declarado");
  const elegido = orden.choices.find((c) => c.value === valor);
  return !elegido || valor === "declarado" ? null : elegido.label.charAt(0).toLocaleLowerCase("es") + elegido.label.slice(1);
}
