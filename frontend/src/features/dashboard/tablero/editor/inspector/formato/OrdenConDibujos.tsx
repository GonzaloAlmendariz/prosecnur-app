/**
 * Orden de las filas de unas barras, con un dibujo por orden (auditoría del editor, E9): Cuestionario, Mayor a menor,
 * Menor a mayor y Alfabético en una rejilla de dos por dos. Es un grupo de opciones del kit: una sola elegida y
 * flechas para recorrerlas.
 */

import { GlidingRadioGroup } from "../../../../../../components/GlidingRadioGroup";
import { PulsoField } from "../../../../../../components/PulsoField";
import { ArrowDownAZ } from "../../../../../../vendor/lucide-react";
import { ORDENES, type OrdenDeFilas } from "../../../modelo/formatoBloque";

export const NOMBRE_DE_ORDEN: Readonly<Record<OrdenDeFilas, string>> = {
  cuestionario: "Cuestionario",
  mayor: "Mayor a menor",
  menor: "Menor a mayor",
  alfabetico: "Alfabético",
};

/** Largo de las tres barras de cada dibujo, en unidades de 24. */
const LARGOS: Readonly<Record<OrdenDeFilas, readonly [number, number, number]>> = {
  cuestionario: [14, 22, 9],
  mayor: [22, 14, 9],
  menor: [9, 14, 22],
  alfabetico: [14, 22, 9],
};

function DibujoDeOrden({ orden }: { orden: OrdenDeFilas }) {
  // El orden alfabético lleva el ícono de la casa: unas letras dibujadas a este tamaño quedarían bajo el piso de letra.
  if (orden === "alfabetico") return <ArrowDownAZ className="tablero-orden-dibujo" size={18} strokeWidth={1.75} aria-hidden="true" />;
  return (
    <svg className="tablero-orden-dibujo" viewBox="0 0 30 18" width="30" height="18" aria-hidden="true">
      {LARGOS[orden].map((largo, i) => (
        <rect key={i} x="2" y={1.5 + i * 5.5} width={Math.min(largo, 26)} height="3.5" rx="1.2" className="tablero-orden-barra" />
      ))}
    </svg>
  );
}

export function OrdenConDibujos({ valor, alCambiar }: { valor: OrdenDeFilas; alCambiar: (o: OrdenDeFilas) => void }) {
  return (
    <PulsoField label="Orden" group>
      <GlidingRadioGroup value={valor} options={ORDENES} getOptionValue={(o) => o} onValueChange={alCambiar} className="tablero-seg tablero-ordenes" aria-label="Orden">
        {(o) => (
          <span className="tablero-orden">
            <DibujoDeOrden orden={o} />
            <span>{NOMBRE_DE_ORDEN[o]}</span>
          </span>
        )}
      </GlidingRadioGroup>
    </PulsoField>
  );
}
