// Selector de un color del informe (portada, títulos, sección y pie). Gonzalo, 2026-12-21: el selector nativo suelto "no
// se ve bien"; 2026-12-22: la fila de ocho muestras por color "no se ve nada bien" tampoco. Cada color es ahora una fila
// de formulario: el rótulo a la izquierda y, a la derecha, un campo con la muestra y el nombre del color vigente que abre
// un panel con los colores de la casa, "Otro color" y "Del formato" (vuelve al que trae el formato).

import { useId, useState } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { Popover } from "../../../components/Popover";
import { Check, ChevronDown, RotateCcw } from "../../../vendor/lucide-react";
import "../../../components/kit-inputs.css";
import "./coloresRespuestas.css";
import "./formatoInforme.css";

export type MuestraDeColor = { nombre: string; hex: string };

/** Los colores de la casa para las partes del informe (api/inst/estandar/estandar_pulso.json, `ppt.colores`). */
export const COLORES_DE_LA_CASA: ReadonlyArray<MuestraDeColor> = [
  { nombre: "Azul", hex: "#081F5C" },
  { nombre: "Coral", hex: "#CA5651" },
  { nombre: "Azul medio", hex: "#4F7FAF" },
  { nombre: "Azul tenue", hex: "#8E9DBD" },
  { nombre: "Azul gris", hex: "#5A6480" },
  { nombre: "Gris", hex: "#D5D9DF" },
  { nombre: "Gris claro", hex: "#F2F2F2" },
  { nombre: "Blanco", hex: "#FFFFFF" },
];

/** Colores que se leen como cifra sobre el blanco de la lámina, con el verde del estándar primero (columna Top Two Box). */
export const COLORES_TOP_TWO_BOX: ReadonlyArray<MuestraDeColor> = [
  { nombre: "Verde", hex: "#70AD47" },
  { nombre: "Azul", hex: "#081F5C" },
  { nombre: "Azul medio", hex: "#4F7FAF" },
  { nombre: "Azul gris", hex: "#5A6480" },
  { nombre: "Coral", hex: "#CA5651" },
  { nombre: "Ocre", hex: "#C98A1B" },
  { nombre: "Marino", hex: "#122842" },
  { nombre: "Grafito", hex: "#232D3C" },
];

/** Los colores de las combinaciones del informe (modeloCombinaciones.ts), con nombre para el campo. */
const COLORES_DE_COMBINACIONES: ReadonlyArray<{ nombre: string; hex: string }> = [
  { nombre: "Marino", hex: "#122842" }, { nombre: "Verde", hex: "#4F9C3F" }, { nombre: "Gris azulado", hex: "#F2F5F9" },
  { nombre: "Gris azulado", hex: "#D9E2EC" }, { nombre: "Grafito", hex: "#232D3C" }, { nombre: "Rojo", hex: "#C00000" },
  { nombre: "Marfil", hex: "#F7F6F3" }, { nombre: "Gris cálido", hex: "#D8D2CC" }, { nombre: "Azul profundo", hex: "#042354" },
  { nombre: "Ocre", hex: "#C98A1B" }, { nombre: "Ocre claro", hex: "#EBB23B" }, { nombre: "Gris azulado", hex: "#F3F6F9" },
  { nombre: "Gris azulado", hex: "#D8E0E7" }, { nombre: "Tinta", hex: "#171717" }, { nombre: "Gris medio", hex: "#6F6F6F" },
  { nombre: "Pizarra", hex: "#374150" },
];

/** Nombre del color para el campo: el de la casa o el de una combinación si coincide, si no el código. */
export function nombreDelColor(hex: string): string {
  const h = hex.toUpperCase();
  return COLORES_DE_LA_CASA.find((c) => c.hex === h)?.nombre ?? COLORES_TOP_TWO_BOX.find((c) => c.hex === h)?.nombre ?? COLORES_DE_COMBINACIONES.find((c) => c.hex === h)?.nombre ?? h;
}

export function ColorDelInforme({ rotulo, valor, propio, onElegir, onDelFormato, muestras = COLORES_DE_LA_CASA, origen = "Del formato" }: {
  rotulo: string;
  /** El color vigente, propio o del formato, en `#RRGGBB`. */
  valor: string;
  propio: boolean;
  onElegir: (hex: string) => void;
  onDelFormato: () => void;
  /** Los colores que ofrece el panel; por defecto, los de la casa. */
  muestras?: ReadonlyArray<MuestraDeColor>;
  /** De dónde sale el color cuando no es propio: el formato o, en la tarjeta de un gráfico, el informe. */
  origen?: string;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const actual = valor.toUpperCase();
  const elegir = (hex: string) => { onElegir(hex); setAbierto(false); };
  const disparador = (
    <button type="button" className="pulso-select-trigger pulso-f6-fi-colorcampo" aria-haspopup="dialog" aria-expanded={abierto}
      aria-labelledby={`${id}-rotulo ${id}-valor`}>
      <i className="pulso-f6-fi-colorcampo-muestra" style={{ background: actual }} aria-hidden="true" />
      <span id={`${id}-valor`} className="pulso-f6-fi-colorcampo-nombre">{nombreDelColor(actual)}</span>
      {propio ? null : <span className="pulso-f6-fi-colorcampo-origen">{origen}</span>}
      <ChevronDown size={14} aria-hidden="true" />
    </button>
  );
  return (
    <div className="pulso-f6-fi-fila">
      <span id={`${id}-rotulo`} className="pulso-f6-fi-fila-rotulo">{rotulo}</span>
      <Popover trigger={disparador} open={abierto} onOpenChange={setAbierto} side="bottom" align="end" maxWidth={248}
        ariaLabel={`Color: ${rotulo}`} className="pulso-f6-fi-colorpanel" enfocarPanel>
        <div className="pulso-f6-fi-colorpanel-muestras" role="group" aria-label="Colores de la casa">
          {muestras.map((m) => {
            const elegida = actual === m.hex;
            return (
              <button key={m.hex} type="button" className={elegida ? "pulso-cr-muestra is-elegida" : "pulso-cr-muestra"}
                style={{ background: m.hex }} title={m.nombre} aria-label={`${rotulo}: ${m.nombre}`} aria-pressed={elegida}
                onClick={() => elegir(m.hex)}>
                {elegida ? <Check size={14} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
        <div className="pulso-f6-fi-colorpanel-pie">
          <label className="pulso-f6-fi-colorpanel-otro" htmlFor={`${id}-otro`}>
            <input id={`${id}-otro`} type="color" value={actual.toLowerCase()} aria-label={`${rotulo}: otro color`}
              onChange={(e) => onElegir(e.target.value.toUpperCase())} />
            Otro color
          </label>
          {propio ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => { onDelFormato(); setAbierto(false); }}
              aria-label={`${rotulo}: volver al ${origen.toLowerCase()}`}>
              <RotateCcw size={14} aria-hidden="true" />
              {origen}
            </PulsoButton>
          ) : null}
        </div>
      </Popover>
    </div>
  );
}
