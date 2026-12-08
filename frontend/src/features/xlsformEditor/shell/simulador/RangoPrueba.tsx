import type { CSSProperties } from "react";
import { avanceRango, marcasRango } from "./marcasRango";

type Props = {
  start: number;
  end: number;
  step: number;
  valor: string;
  nombre: string;
  disabled?: boolean;
  onCambio: (valor: string) => void;
};

/** Deslizador de un `range` en "Probar formulario": riel con el tramo recorrido, valores rotulados y el valor elegido. */
export function RangoPrueba({ start, end, step, valor, nombre, disabled, onCambio }: Props) {
  const vacio = valor === "";
  const numero = vacio ? start : Number(valor);
  const actual = Number.isFinite(numero) ? numero : start;
  const marcas = marcasRango(start, end, step);
  const estilo = { "--xfsim-rango-avance": `${vacio ? 0 : avanceRango(actual, start, end) * 100}%` } as CSSProperties;
  return (
    <div className="pulso-xfsim-range">
      <div className="pulso-xfsim-range-pista">
        <input
          type="range"
          className={`pulso-xfsim-range-input${vacio ? " is-empty" : ""}`}
          style={estilo}
          min={start}
          max={end}
          step={step}
          value={actual}
          disabled={disabled}
          aria-label={nombre}
          onChange={(event) => onCambio(event.target.value)}
        />
        <div className="pulso-xfsim-range-marcas" aria-hidden="true">
          {marcas.map((m) => (
            <span
              key={m.valor}
              className={`pulso-xfsim-range-marca${!vacio && m.valor === actual ? " is-actual" : ""}`}
              style={{ left: `${m.posicion * 100}%` }}
            >
              {m.valor}
            </span>
          ))}
        </div>
      </div>
      <output className={`pulso-xfsim-range-value${vacio ? " is-empty" : ""}`}>{vacio ? "Sin elegir" : valor}</output>
    </div>
  );
}
