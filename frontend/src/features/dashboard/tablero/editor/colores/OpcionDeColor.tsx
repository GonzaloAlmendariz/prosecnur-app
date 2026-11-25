/**
 * Una opción de la lista abierta: su muestra, que abre el selector, su nombre y su código HEX (prototipo, `filaOpcion`).
 * El selector ofrece los colores de datos de la casa, por paleta, y un color libre con HEX; el libre se confirma con
 * "Usar", para que arrastrar en el selector del sistema no escriba un paso de deshacer por cada tono.
 */

import { useState, type CSSProperties } from "react";
import { Popover } from "../../../../../components/Popover";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PALETAS, TIPOS_DE_PALETA, type ColorDeDatos } from "../../modelo/paletas";
import { esClaro, type VistaDeColor } from "./colorimetria";
import { CampoDeColor } from "./CampoDeColor";
import { hexEnVista, pintura } from "./presentacion";

export type OpcionDeColorProps = {
  nombre: string;
  color: ColorDeDatos;
  /** Opción que queda fuera de la escala ("No sabe"): va en gris y no ocupa un punto. */
  fuera: boolean;
  vista: VistaDeColor;
  alElegir: (hex: string) => void;
};

const conColor = (css: string) => ({ "--tb-color": css }) as CSSProperties;

function ColorLibre({ actual, alElegir }: { actual: string; alElegir: (hex: string) => void }) {
  const [borrador, setBorrador] = useState(actual);
  return (
    <div className="tablero-colores-fila" role="group" aria-label="Otro color">
      <span className="tablero-colores-fila-rot">Otro color</span>
      <span className="tablero-colores-libre">
        <CampoDeColor valor={borrador} alCambiar={setBorrador} etiqueta="Otro color" />
        <PulsoButton variant="secondary" size="sm" disabled={borrador === actual} onClick={() => alElegir(borrador)}>
          Usar
        </PulsoButton>
      </span>
    </div>
  );
}

export function OpcionDeColor({ nombre, color, fuera, vista, alElegir }: OpcionDeColorProps) {
  const hex = color.hex.slice(0, 7);
  return (
    <li className="tablero-colores-opcion">
      <Popover
        align="start"
        maxWidth={300}
        ariaLabel={`Color de ${nombre}`}
        className="tablero-colores-selector"
        cerrarAlCambiar={color.hex}
        trigger={(
          <button
            type="button"
            className={`tablero-colores-aa${esClaro(hexEnVista(color, vista)) ? " is-claro" : ""}`}
            style={conColor(pintura(color, vista))}
            aria-label={`Color de ${nombre}: ${color.nombre}`}
          >
            Aa
          </button>
        )}
      >
        {TIPOS_DE_PALETA.map((t) => (
          <div key={t} className="tablero-colores-fila" role="group" aria-label={PALETAS[t].nombre}>
            <span className="tablero-colores-fila-rot">{PALETAS[t].nombre}</span>
            <span className="tablero-colores-muestras">
              {PALETAS[t].colores.map((k) => {
                const puesto = color.hex === k.hex;
                return (
                  <button
                    key={k.token}
                    type="button"
                    className={`tablero-colores-muestra${puesto ? " is-puesta" : ""}`}
                    style={conColor(pintura(k, vista))}
                    aria-pressed={puesto}
                    aria-label={k.nombre}
                    title={k.nombre}
                    onClick={() => alElegir(k.hex)}
                  />
                );
              })}
            </span>
          </div>
        ))}
        <ColorLibre actual={hex} alElegir={alElegir} />
      </Popover>
      <span className="tablero-colores-opcion-textos">
        <span className="tablero-colores-opcion-nombre">{nombre}</span>
        <small className="tablero-colores-hex-texto">{hex.toUpperCase()}</small>
        {fuera ? <small>Fuera de la escala</small> : null}
      </span>
    </li>
  );
}
