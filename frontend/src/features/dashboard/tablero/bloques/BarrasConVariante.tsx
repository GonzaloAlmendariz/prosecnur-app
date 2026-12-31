/**
 * Las barras con su variante (`modelo/varianteDeBloque.ts`): "Columnas" las dibuja de pie (`Columnas.tsx`); "Líneas y círculos"
 * y la forma de partida, las barras (`Barras.tsx`). Una pieza aparte para que Barras y Columnas no se importen entre sí.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { varianteDelBloque } from "../modelo/varianteDeBloque";
import { Barras } from "./Barras";
import { Columnas } from "./Columnas";

export function BarrasConVariante(props: BloqueProps) {
  return varianteDelBloque(props.bloque) === "columnas" ? <Columnas {...props} /> : <Barras {...props} />;
}
