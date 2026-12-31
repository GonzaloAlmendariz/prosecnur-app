// El área de una barra en la maqueta del gráfico que se edita: señala su celda en la tabla y, al pulsarla, le da el foco.

import type { Pieza } from "../maqueta/concepto/piezas";
import { useEdicionUi } from "./graficoEnEdicion";
import { irACelda } from "./enfocarCelda";
import "./zonaDeBarra.css";

export function ZonaDeBarra({ zona }: { zona: Extract<Pieza, { tipo: "zona" }> }) {
  const activa = useEdicionUi((s) => s.senalada === zona.fila);
  const senalar = useEdicionUi((s) => s.senalar);
  return (
    <rect className={`pulso-zona-barra${activa ? " is-senalada" : ""}`} x={zona.x} y={zona.y} width={zona.w} height={zona.h} rx={6}
      onMouseEnter={() => senalar(zona.fila)} onMouseLeave={() => senalar(null)}
      // La lámina ya es un botón (selecciona el gráfico); con teclado se llega a la celda por la tabla.
      data-clic-delegado="con teclado, la celda de la tabla de variables"
      onClick={() => irACelda(zona.fila)} />
  );
}
