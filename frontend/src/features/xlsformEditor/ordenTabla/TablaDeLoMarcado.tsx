// Probar: la tabla de lugares con las opciones que se marcaron, en el orden de la lista, y tantos lugares como
// opciones marcadas. Aparece cuando hay más de una; la que se marca sola no entra.

import type { ChoiceItem } from "../types";
import { rotuloOpcion } from "./BloqueOrdenTabla";
import { lugares, ordenables, textoPorDefecto, type ConfigOrdenTabla } from "./modeloOrdenTabla";
import { TablaLugares } from "./TablaLugares";

export function TablaDeLoMarcado({ config, choices, marcadas }: { config: ConfigOrdenTabla; choices: readonly ChoiceItem[]; marcadas: readonly string[] }) {
  const elegidas = new Set(marcadas);
  const ord = new Set(ordenables(config, choices.map((c) => c.name)).filter((c) => elegidas.has(c)));
  const filas = choices.filter((c) => ord.has(c.name.trim())).map((c) => ({ clave: `${c.rowIndex}`, rotulo: rotuloOpcion(c) }));
  return <TablaLugares filas={filas} columnas={lugares(config, ord.size)} instruccion={config.texto || textoPorDefecto(config.trato)} />;
}
