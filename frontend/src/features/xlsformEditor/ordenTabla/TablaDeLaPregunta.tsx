// "Así se ve" de una pregunta de orden con tabla de lugares: debajo de la selección, la tabla con todas las opciones
// que se pueden ordenar y tantos lugares como el máximo (como sale en el impreso).

import type { ChoiceItem } from "../types";
import { rotuloOpcion } from "./BloqueOrdenTabla";
import { lugares, ordenables, textoPorDefecto, type ConfigOrdenTabla } from "./modeloOrdenTabla";
import { TablaLugares } from "./TablaLugares";

export function TablaDeLaPregunta({ config, choices, impreso }: { config: ConfigOrdenTabla; choices: readonly ChoiceItem[]; impreso?: boolean }) {
  const ord = new Set(ordenables(config, choices.map((c) => c.name)));
  const filas = choices.filter((c) => ord.has(c.name.trim())).map((c) => ({ clave: `${c.rowIndex}`, rotulo: rotuloOpcion(c) }));
  return <TablaLugares filas={filas} columnas={lugares(config, ord.size)} instruccion={config.texto || textoPorDefecto(config.trato)} impreso={impreso} sangria />;
}
