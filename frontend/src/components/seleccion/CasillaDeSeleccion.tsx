import { useRef } from "react";
import type { SeleccionDeFilas } from "./useSeleccionDeFilas";
import "./seleccion.css";

type CasillaProps = {
  nombre: string;
  marcada: boolean;
  onCambio: (conMayuscula: boolean) => void;
  parcial?: boolean;
  deshabilitada?: boolean;
  marca?: string;
};

/** La casilla de elegir varios elementos de una lista. Para un ajuste de sí o no se usa `PulsoSwitch`. */
export function Casilla({ nombre, marcada, onCambio, parcial = false, deshabilitada = false, marca }: CasillaProps) {
  const conMayuscula = useRef(false);
  return (
    <label className="pulso-seleccion-casilla">
      <input
        type="checkbox"
        data-casilla-de-seleccion={marca}
        aria-label={nombre}
        checked={marcada}
        disabled={deshabilitada}
        ref={(nodo) => { if (nodo) nodo.indeterminate = parcial; }}
        onClick={(event) => { conMayuscula.current = event.shiftKey; }}
        onChange={() => onCambio(conMayuscula.current)}
      />
    </label>
  );
}

/** Casilla de una fila o, sin `clave`, la de la cabecera, que elige todas las filas a la vista. */
export function CasillaDeSeleccion({ seleccion, clave, nombre }: { seleccion: SeleccionDeFilas; clave?: string; nombre: string }) {
  if (clave === undefined) {
    const parcial = !seleccion.todas && seleccion.elegidas.length > 0;
    return <Casilla marca="todas" nombre={nombre} marcada={seleccion.todas} parcial={parcial} onCambio={() => seleccion.alternarTodas()} />;
  }
  return <Casilla marca={clave} nombre={nombre} marcada={seleccion.esta(clave)} onCambio={(mayuscula) => seleccion.alternar(clave, mayuscula)} />;
}
