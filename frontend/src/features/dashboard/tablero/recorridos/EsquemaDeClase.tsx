/**
 * Miniatura de una clase de escena (portada, separador, texto, imagen, metodología o cierre): un esquema de dónde van
 * su texto y su figura, con las mismas piezas que la miniatura de una composición (`EsquemaDeComposicion`: cajas `i`
 * y líneas `b` de `.tablero-arm-esquema`). Solo dibuja: el nombre lo pone el botón que la contiene.
 */

import type { ClaseDeEscena } from "../modelo/composiciones";

type Caja = readonly [x: number, y: number, w: number, h: number];
type Linea = readonly [x: number, y: number, w: number];

const ESQUEMAS: Readonly<Record<ClaseDeEscena, { cajas: readonly Caja[]; lineas: readonly Linea[] }>> = {
  portada: { cajas: [[58, 0, 42, 100]], lineas: [[6, 36, 36], [6, 50, 28], [6, 68, 16]] },
  separador: { cajas: [[6, 22, 14, 28]], lineas: [[6, 64, 48], [6, 78, 30]] },
  texto: { cajas: [], lineas: [[6, 14, 40], [6, 40, 78], [6, 54, 70], [6, 68, 74]] },
  imagen: { cajas: [[18, 8, 64, 66]], lineas: [[34, 86, 32]] },
  metodologia: { cajas: [[6, 36, 6, 12], [6, 56, 6, 12], [6, 76, 6, 12]], lineas: [[6, 14, 36], [16, 39, 56], [16, 59, 48], [16, 79, 52]] },
  cierre: { cajas: [[6, 34, 42, 56], [52, 34, 42, 56]], lineas: [[6, 14, 36]] },
};

export function EsquemaDeClase({ clase }: { clase: ClaseDeEscena }) {
  const { cajas, lineas } = ESQUEMAS[clase];
  return (
    <span className="tablero-arm-esquema" aria-hidden="true">
      {cajas.map(([x, y, w, h], i) => (
        <i key={`c${i}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} />
      ))}
      {lineas.map(([x, y, w], i) => (
        <b key={`l${i}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%` }} />
      ))}
    </span>
  );
}
