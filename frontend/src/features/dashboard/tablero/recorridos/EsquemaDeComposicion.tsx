/**
 * Miniatura de una composición (prototipo aprobado, `armar.js`, `esquema`): las cajas del reparto real
 * (`escenas/reparto.ts`) en la proporción de la zona de evidencia, y las líneas del texto si la composición tiene
 * su columna. Solo dibuja: el nombre lo pone el botón que la contiene.
 */

import { esquemaDeComposicion } from "./modeloDelArmado";
import type { Composicion } from "../modelo/composiciones";

export function EsquemaDeComposicion({ composicion }: { composicion: Composicion }) {
  const { cajas, texto } = esquemaDeComposicion(composicion);
  return (
    <span className="tablero-arm-esquema" aria-hidden="true">
      {cajas.map((c, i) => (
        <i key={i} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }} />
      ))}
      {texto
        ? [18, 40, 54].map((y, i) => <b key={y} style={{ left: `${texto.x * 100}%`, top: `${y}%`, width: `${texto.w * (i ? 100 : 60)}%` }} />)
        : null}
    </span>
  );
}
