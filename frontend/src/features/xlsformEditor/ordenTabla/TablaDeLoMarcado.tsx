// Probar: la tabla de lugares con las opciones que se marcaron, en el orden de la lista, y tantos lugares como
// opciones marcadas. Aparece cuando hay más de una; la que se marca sola no entra. Desde el 2026-12-08 (H15 de la
// guía de ejemplos) se responde: cada opción toma un lugar y un lugar no se repite, como en el teléfono.

import { useState } from "react";
import type { ChoiceItem } from "../types";
import { rotuloOpcion } from "./BloqueOrdenTabla";
import { lugares, ordenables, type ConfigOrdenTabla } from "./modeloOrdenTabla";
import { TablaLugares } from "./TablaLugares";

/** El lugar de cada fila tras elegir `lugar` para `clave`: el lugar que ya tenía otra fila queda libre. */
export function elegirLugar(previos: Readonly<Record<string, number>>, clave: string, lugar: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(previos)) if (k !== clave && v !== lugar) out[k] = v;
  out[clave] = lugar;
  return out;
}

export function TablaDeLoMarcado({ config, choices, marcadas }: { config: ConfigOrdenTabla; choices: readonly ChoiceItem[]; marcadas: readonly string[] }) {
  const [elegidos, setElegidos] = useState<Record<string, number>>({});
  const elegidas = new Set(marcadas);
  const ord = new Set(ordenables(config, choices.map((c) => c.name)).filter((c) => elegidas.has(c)));
  const filas = choices.filter((c) => ord.has(c.name.trim())).map((c) => ({ clave: `${c.rowIndex}`, rotulo: rotuloOpcion(c) }));
  const columnas = lugares(config, ord.size);
  // Una opción desmarcada pierde su lugar; un lugar que ya no existe, también.
  const vigentes = Object.fromEntries(Object.entries(elegidos).filter(([k, v]) => filas.some((f) => f.clave === k) && v <= columnas));
  return (
    <TablaLugares
      filas={filas}
      columnas={columnas}
      instruccion={config.texto || "Elige el lugar de cada opción marcada."}
      elegidos={vigentes}
      onElegir={(clave, lugar) => setElegidos((prev) => elegirLugar(prev, clave, lugar))}
    />
  );
}
