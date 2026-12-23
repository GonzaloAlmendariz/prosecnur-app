// Color de la columna Top Two Box de un gráfico (Gonzalo, 2026-12-23): por defecto, el del informe (Identidad, Colores de
// las respuestas, "Barras de los gráficos"); el elegido aquí vale sólo para este gráfico. El motor lo lee de
// `overrides.color_barra_extra` (api/R/lamina_color_box.R) y la tarjeta lo escribe en espejo (mandosPorOverrides.ts).

import { ColorDelInforme, COLORES_TOP_TWO_BOX } from "../../estilo/ColorDelInforme";
import { colorTopTwoBoxDelInforme } from "../../estilo/modeloFormatoInforme";
import { usePlanStore } from "../../store";
import { valorDeMando } from "../mandosPorOverrides";

export const ARG_COLOR_TOP_TWO_BOX = "color_barra_extra";

/** El color que el gráfico declara, en `#RRGGBB`; `null` si no declara uno válido (rige el del informe). */
export function colorTopTwoBoxPropio(args: Readonly<Record<string, unknown>>): string | null {
  const v = valorDeMando(args, ARG_COLOR_TOP_TWO_BOX);
  const texto = typeof v === "string" ? v.trim() : "";
  return /^#?[0-9a-f]{6}$/i.test(texto) ? `#${texto.replace(/^#/, "").toUpperCase()}` : null;
}

type Props = { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void };

export function ColorTopTwoBox({ args, onCambio }: Props) {
  const estilo = usePlanStore((s) => s.estiloCliente);
  const propio = colorTopTwoBoxPropio(args);
  return (
    <ColorDelInforme rotulo="Color del Top Two Box" valor={propio ?? colorTopTwoBoxDelInforme(estilo)} propio={propio !== null}
      muestras={COLORES_TOP_TWO_BOX} origen="Del informe"
      onElegir={(hex) => onCambio({ [ARG_COLOR_TOP_TWO_BOX]: hex })}
      onDelFormato={() => onCambio({ [ARG_COLOR_TOP_TWO_BOX]: null })} />
  );
}
