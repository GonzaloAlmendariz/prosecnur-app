/** La escala con su variante (`modelo/varianteDeBloque.ts`): "Barras divergentes" o la apilada de siempre. */

import type { BloqueProps } from "../../modelo/contratoVista";
import { varianteDelBloque } from "../../modelo/varianteDeBloque";
import { Escala } from "../Escala";
import { EscalaDivergente } from "./EscalaDivergente";

export function EscalaConVariante(props: BloqueProps) {
  return varianteDelBloque(props.bloque) === "divergente" ? <EscalaDivergente {...props} /> : <Escala {...props} />;
}
