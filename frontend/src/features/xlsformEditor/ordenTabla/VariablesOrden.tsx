// Las variables que tendrá la base por una pregunta de orden con tabla de lugares. Se leen, no se editan: salen del
// código de la pregunta y de su configuración.

import type { ChoiceItem } from "../types";
import { rotuloOpcion } from "./BloqueOrdenTabla";
import { BloqueFicha } from "../canvas/ficha/piezasFicha";
import { nombresGenerados, ordinal, type ConfigOrdenTabla } from "./modeloOrdenTabla";

export function VariablesOrden({ nombre, config, choices }: { nombre: string; config: ConfigOrdenTabla; choices: readonly ChoiceItem[] }) {
  if (!nombre) return null;
  const g = nombresGenerados(nombre, config, choices.map((c) => c.name));
  const otro = choices.find((c) => c.name === config.otro);
  const filas: { codigo: string; que: string }[] = [
    { codigo: nombre, que: "Opciones marcadas" },
    ...(config.otro ? [{ codigo: `${nombre}_otro`, que: otro ? `Texto de "${rotuloOpcion(otro)}"` : "Texto de la opción con texto" }] : []),
    ...g.puestos.map((p, i) => ({ codigo: p, que: `Opción en el ${ordinal(i + 1)} lugar` })),
  ];
  return (
    <BloqueFicha titulo="Variables en la base">
      <ul className="xfot-vars" aria-label="Variables en la base" data-qa-geometry-group="xlsform/orden-tabla-variables" data-qa-geometry-contract="intrinsic">
        {filas.map((f) => (
          <li key={f.codigo} data-qa-geometry-member="">
            <code>{f.codigo}</code>
            <span>{f.que}</span>
          </li>
        ))}
      </ul>
    </BloqueFicha>
  );
}
