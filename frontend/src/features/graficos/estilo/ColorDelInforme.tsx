// Selector de un color del informe (portada, títulos, sección y pie). Gonzalo, 2026-12-21: el selector nativo suelto "no
// se ve bien". Cada color marca el vigente entre los colores de la casa como muestras y "Otro color" para
// uno libre; "Del formato" vuelve al que trae el formato. Mismas muestras que Colores de las respuestas.

import { useId } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { Check } from "../../../vendor/lucide-react";
import "./coloresRespuestas.css";
import "./formatoInforme.css";

/** Los colores de la casa para las partes del informe (api/inst/estandar/estandar_pulso.json, `ppt.colores`). */
export const COLORES_DE_LA_CASA: ReadonlyArray<{ nombre: string; hex: string }> = [
  { nombre: "Azul", hex: "#081F5C" },
  { nombre: "Coral", hex: "#CA5651" },
  { nombre: "Azul medio", hex: "#4F7FAF" },
  { nombre: "Azul tenue", hex: "#8E9DBD" },
  { nombre: "Texto suave", hex: "#5A6480" },
  { nombre: "Filete", hex: "#D5D9DF" },
  { nombre: "Fondo", hex: "#F2F2F2" },
  { nombre: "Blanco", hex: "#FFFFFF" },
];

export function ColorDelInforme({ rotulo, valor, propio, onElegir, onDelFormato }: {
  rotulo: string;
  /** El color vigente, propio o del formato, en `#RRGGBB`. */
  valor: string;
  propio: boolean;
  onElegir: (hex: string) => void;
  onDelFormato: () => void;
}) {
  const id = useId();
  const actual = valor.toUpperCase();
  return (
    <div className="pulso-f6-fi-colorsel" role="group" aria-labelledby={`${id}-rotulo`}>
      <div className="pulso-f6-fi-colorsel-cabeza">
        <span id={`${id}-rotulo`} className="pulso-f6-fi-colorsel-rotulo">{rotulo}</span>
        {/* Gonzalo, 2026-12-22: sin color propio no se muestra (antes iba deshabilitado en cada color). La cabecera
            guarda la altura del botón para que la fila no salte al elegir. */}
        {propio ? (
          <span className="pulso-f6-fi-colorsel-estado">
            <PulsoButton variant="ghost" size="sm" onClick={onDelFormato} aria-label={`${rotulo}: volver al del formato`}>Del formato</PulsoButton>
          </span>
        ) : null}
      </div>
      <div className="pulso-f6-fi-colorsel-muestras">
        {COLORES_DE_LA_CASA.map((m) => {
          const elegida = actual === m.hex;
          return (
            <button key={m.hex} type="button" className={elegida ? "pulso-cr-muestra is-elegida" : "pulso-cr-muestra"}
              style={{ background: m.hex }} title={m.nombre} aria-label={`${rotulo}: ${m.nombre}`} aria-pressed={elegida}
              onClick={() => onElegir(m.hex)}>
              {elegida ? <Check size={14} aria-hidden="true" /> : null}
            </button>
          );
        })}
        <label className="pulso-cr-otro" htmlFor={`${id}-otro`} title={actual}>
          <input id={`${id}-otro`} type="color" value={actual.toLowerCase()} aria-label={`${rotulo}: otro color`}
            onChange={(e) => onElegir(e.target.value.toUpperCase())} />
          Otro color
        </label>
      </div>
    </div>
  );
}
