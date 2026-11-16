import type { CSSProperties, ReactNode } from "react";
import { useLienzoHojasRuta } from "../store";
import { mismoFoco, type FocoDistrito } from "./focoDistrito";

/**
 * Fila accionable del panel del distrito: la fila entera es el botón. Pasar el puntero o el foco la resalta en el mapa;
 * el clic la encuadra y un segundo clic suelta el encuadre (como las vías de la capa Calles).
 */
export function FilaFoco({ foco, titulo, columnas, children }: { foco: FocoDistrito; titulo: string; columnas: string; children: ReactNode }) {
  const { resaltadoDistrito, encuadreDistrito, setResaltadoDistrito, setEncuadreDistrito } = useLienzoHojasRuta();
  const encuadrada = mismoFoco(encuadreDistrito, foco);
  return (
    <li>
      <button
        type="button"
        className="hr-pcapa-fila"
        style={{ "--hr-pcapa-columnas": columnas } as CSSProperties}
        aria-pressed={encuadrada}
        data-resaltada={mismoFoco(resaltadoDistrito, foco) || undefined}
        title={titulo}
        onMouseEnter={() => setResaltadoDistrito(foco)}
        onMouseLeave={() => setResaltadoDistrito(null)}
        onFocus={() => setResaltadoDistrito(foco)}
        onBlur={() => setResaltadoDistrito(null)}
        onClick={() => setEncuadreDistrito(encuadrada ? null : foco)}
      >
        {children}
      </button>
    </li>
  );
}

/** Barra de una cantidad contra el máximo de su lista. */
export function Pista({ valor, maximo, color }: { valor: number; maximo: number; color: string }) {
  const ancho = maximo > 0 ? Math.max(valor > 0 ? 2 : 0, (valor / maximo) * 100) : 0;
  return (
    <span className="hr-pcapa-pista" aria-hidden="true">
      <i style={{ width: `${ancho}%`, background: color }} />
    </span>
  );
}
