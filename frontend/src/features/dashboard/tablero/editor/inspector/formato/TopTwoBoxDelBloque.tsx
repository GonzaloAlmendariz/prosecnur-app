/**
 * Switch "Top Two Box" de una escala (Formato > Cifras): enciende o apaga la columna con la suma de las dos opciones
 * más altas (`bloques/topTwoBox.ts`). Se guarda en `aspecto.top_two_box`; sin la clave vale la regla de partida, que
 * se lee de las opciones de la primera pregunta del bloque.
 */

import { PulsoSwitch } from "../../../../../../components/PulsoSwitch";
import { Hash } from "../../../../../../vendor/lucide-react";
import { conTopTwoBox } from "../../../bloques/topTwoBox";
import { useCapasVigentes } from "../../../estado/baseVigente";
import { useTableroStore } from "../../../estado/useTableroStore";
import { fuenteDeBase } from "../../../modelo/bases";
import type { Bloque, Tablero } from "../../../modelo/tipos";
import { ponerAspecto } from "../accionesInspector";
import { SeccionDelInspector } from "../SeccionDelInspector";

export const AJUSTES_DE_TOP_TWO_BOX = ["Cifras", "Top Two Box"] as const;

export function TopTwoBoxDelBloque({ bloque, tablero }: { bloque: Bloque; tablero: Tablero }) {
  const capas = useCapasVigentes(tablero);
  const fuente = useTableroStore((s) => s.fuente);
  const primera = bloque.consulta?.variables?.[0];
  const opciones = (primera && fuenteDeBase(fuente, capas.base_datos)?.variables.find((v) => v.variable === primera)?.opciones) || [];
  const activo = conTopTwoBox({ ...bloque, consulta: bloque.consulta ? { ...bloque.consulta, cruce: null } : null }, opciones);
  return (
    <SeccionDelInspector icono={Hash} titulo="Cifras" resumen={activo ? "Top Two Box" : undefined}>
      <PulsoSwitch size="sm" label="Top Two Box" checked={activo} onCheckedChange={(si) => ponerAspecto(bloque, "top_two_box", si)} />
    </SeccionDelInspector>
  );
}
