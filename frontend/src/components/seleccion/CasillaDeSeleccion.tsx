import type { SeleccionDeFilas } from "./useSeleccionDeFilas";
import "./seleccion.css";

type InterruptorProps = {
  nombre: string;
  marcada: boolean;
  onCambio: (conMayuscula: boolean) => void;
  parcial?: boolean;
  marca: string;
};

/**
 * El interruptor chico (28 x 16) que elige filas de una tabla. En la app no hay
 * casillas, tampoco para elegir filas. Hasta que se enciende va en gris, para que una tabla larga no se llene de color.
 */
function InterruptorDeFila({ nombre, marcada, onCambio, parcial = false, marca }: InterruptorProps) {
  return (
    <button
      type="button"
      role="switch"
      className="pulso-switch pulso-seleccion-interruptor"
      data-casilla-de-seleccion={marca}
      aria-label={nombre}
      aria-checked={parcial ? "mixed" : marcada}
      onClick={(event) => onCambio(event.shiftKey)}
    >
      <span className="pulso-switch-thumb" aria-hidden="true" />
    </button>
  );
}

/** Interruptor de una fila o, sin `clave`, el de la cabecera, que elige todas las filas a la vista. */
export function CasillaDeSeleccion({ seleccion, clave, nombre }: { seleccion: SeleccionDeFilas; clave?: string; nombre: string }) {
  if (clave === undefined) {
    const parcial = !seleccion.todas && seleccion.elegidas.length > 0;
    return <InterruptorDeFila marca="todas" nombre={nombre} marcada={seleccion.todas} parcial={parcial} onCambio={() => seleccion.alternarTodas()} />;
  }
  return <InterruptorDeFila marca={clave} nombre={nombre} marcada={seleccion.esta(clave)} onCambio={(mayuscula) => seleccion.alternar(clave, mayuscula)} />;
}
