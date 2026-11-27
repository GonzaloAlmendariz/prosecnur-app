/**
 * Cifra principal bajo el título de un gráfico de una pregunta (`cifraPrincipal.ts`): la cifra en grande y en peso 600,
 * la unidad más chica al lado y el rótulo de la opción en gris (manual de estética del tablero, ajuste 8). Va en la
 * cabecera del bloque, así que el gráfico conserva su cuerpo y, si no cabe, recorta primero sus filas
 * (`BarrasEnLaCelda.ts`).
 */

import { ESPACIO_PORCENTAJE } from "../modelo/formato";
import type { CifraPrincipal as Datos } from "./cifraPrincipal";

export function CifraPrincipal({ datos }: { datos: Datos }) {
  return (
    <p className="tb-cifra-principal">
      <span className="tb-cifra-principal-valor">
        {datos.cifra}
        {datos.unidad ? <small>{`${ESPACIO_PORCENTAJE}${datos.unidad}`}</small> : null}
      </span>
      <span className="tb-cifra-principal-rot" title={datos.rotulo}>{datos.rotulo}</span>
    </p>
  );
}
