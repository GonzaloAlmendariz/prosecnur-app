import { useRef } from "react";
import type { SeleccionDeFilas } from "./useSeleccionDeFilas";
import "./seleccion.css";

/** Casilla de una fila o, sin `clave`, la de la cabecera, que elige todas las filas a la vista. */
export function CasillaDeSeleccion({ seleccion, clave, nombre }: { seleccion: SeleccionDeFilas; clave?: string; nombre: string }) {
  const conMayuscula = useRef(false);
  const deTodas = clave === undefined;
  const parcial = deTodas && !seleccion.todas && seleccion.elegidas.length > 0;
  return (
    <label className="pulso-seleccion-casilla">
      <input
        type="checkbox"
        data-casilla-de-seleccion={deTodas ? "todas" : clave}
        aria-label={nombre}
        checked={deTodas ? seleccion.todas : seleccion.esta(clave)}
        ref={(nodo) => { if (nodo) nodo.indeterminate = parcial; }}
        onClick={(event) => { conMayuscula.current = event.shiftKey; }}
        onChange={() => (deTodas ? seleccion.alternarTodas() : seleccion.alternar(clave, conMayuscula.current))}
      />
    </label>
  );
}
