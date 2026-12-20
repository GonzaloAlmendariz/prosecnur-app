/**
 * Demostración de la animación al comparar, bajo su selector: un total que pasa a tres grupos con el movimiento
 * elegido (vuelo, división o fundido), para que se vea desde el inspector lo que hoy solo describe la frase de ayuda.
 * Corre una vez al montarse y cada vez que cambia la animación; "Repetir" la vuelve a correr. Solo transform y
 * opacity. Con movimiento reducido del sistema no se mueve: muestra el final y la frase basta.
 */

import { useState, type CSSProperties } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { RotateCcw } from "../../../../../vendor/lucide-react";
import type { AnimacionComparar } from "../../modelo/tipos";

/** Cada grupo: dónde está su trozo dentro del total (inicio y ancho) y el largo que alcanza en su fila. */
const GRUPOS = [
  { desde: 0, ancho: 0.5, largo: 0.86, tono: "--pulso-tablero-cat-1" },
  { desde: 0.5, ancho: 0.3, largo: 0.58, tono: "--pulso-tablero-cat-2" },
  { desde: 0.8, ancho: 0.2, largo: 0.34, tono: "--pulso-tablero-cat-3" },
] as const;

export function DemoDeAnimacion({ animacion }: { animacion: AnimacionComparar }) {
  const [vuelta, setVuelta] = useState(0);
  return (
    <div className="tablero-apa-demo">
      <div key={`${animacion}-${vuelta}`} className="tablero-apa-demo-escena" data-animacion={animacion} aria-hidden="true">
        <i className="tablero-apa-demo-total" />
        {GRUPOS.map((g, i) => (
          <i
            key={g.tono}
            className="tablero-apa-demo-trozo"
            style={
              {
                "--desde": g.desde,
                "--ancho": g.ancho,
                "--largo": g.largo,
                "--fila": i,
                "--orden": i,
                background: `var(${g.tono})`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <PulsoButton variant="secondary" size="sm" className="tablero-apa-demo-repetir" onClick={() => setVuelta((v) => v + 1)}>
        <RotateCcw size={13} aria-hidden="true" />
        Repetir
      </PulsoButton>
    </div>
  );
}
