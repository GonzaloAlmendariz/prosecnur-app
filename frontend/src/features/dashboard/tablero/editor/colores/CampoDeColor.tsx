/**
 * Selector libre de un color: la muestra abre el selector del sistema y el campo HEX acepta el código escrito o
 * pegado (con o sin #). Un HEX que no es un color de seis cifras queda marcado y no se usa.
 */

import { useEffect, useState, type CSSProperties } from "react";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { normalizarHex } from "./colorimetria";

export type CampoDeColorProps = {
  /** `#rrggbb`. */
  valor: string;
  alCambiar: (hex: string) => void;
  /** Qué color es ("Color base", "Inicio"): nombra la muestra y el campo. */
  etiqueta: string;
};

export function CampoDeColor({ valor, alCambiar, etiqueta }: CampoDeColorProps) {
  const [texto, setTexto] = useState(valor.toUpperCase());
  useEffect(() => setTexto(valor.toUpperCase()), [valor]);
  const hex = normalizarHex(texto);
  const confirmar = () => {
    if (hex && hex !== valor) alCambiar(hex);
  };
  return (
    <span className="tablero-colores-campo">
      <span className="tablero-colores-campo-muestra" style={{ "--tb-color": valor } as CSSProperties}>
        <input type="color" value={valor} aria-label={etiqueta} onChange={(e) => alCambiar(e.target.value)} />
      </span>
      <PulsoInput
        size="sm"
        className="tablero-colores-hex"
        value={texto}
        maxLength={7}
        spellCheck={false}
        invalid={hex === null}
        aria-label={`${etiqueta}, código HEX`}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") confirmar();
        }}
      />
    </span>
  );
}
