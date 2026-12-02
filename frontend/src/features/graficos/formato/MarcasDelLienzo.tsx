// Marcas bajo el lienzo de la lámina (escena 4 del prototipo): Título, Gráfico, Base y Logos y pie. Pasar el cursor o
// enfocar una resalta su pieza sobre la hoja; un clic la deja resaltada (aria-pressed) y otro la suelta.

import { PulsoButton } from "../../../components/PulsoButton";
import { usePiezaResaltada, type PiezaDelLienzo } from "./piezaResaltadaStore";
import "./formato.css";

const MARCAS: ReadonlyArray<{ id: PiezaDelLienzo; rotulo: string }> = [
  { id: "titulo", rotulo: "Título" },
  { id: "grafico", rotulo: "Gráfico" },
  { id: "base", rotulo: "Base" },
  { id: "logos", rotulo: "Logos y pie" },
];

export function MarcasDelLienzo() {
  const fijada = usePiezaResaltada((s) => s.fijada);
  const pasar = usePiezaResaltada((s) => s.pasar);
  const alternar = usePiezaResaltada((s) => s.alternar);
  return (
    <ul className="pulso-formato-marcas" aria-label="Piezas del formato en esta lámina">
      {MARCAS.map((m) => (
        <li key={m.id}>
          <PulsoButton variant="secondary" size="sm" aria-pressed={fijada === m.id}
            onMouseEnter={() => pasar(m.id)} onMouseLeave={() => pasar(null)}
            onFocus={() => pasar(m.id)} onBlur={() => pasar(null)}
            onClick={() => alternar(m.id)}>
            {m.rotulo}
          </PulsoButton>
        </li>
      ))}
    </ul>
  );
}
