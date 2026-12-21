// Marcas bajo el lienzo de la lámina (escena 4 del prototipo): Título, Gráfico, Base y el pie. Pasar el cursor o
// enfocar una resalta su pieza sobre la hoja; un clic la deja resaltada (aria-pressed) y otro la suelta. La marca del
// pie se rotula con lo que la lámina lleva ("Logos y pie", "Logos", "Número de lámina") y no aparece si no lleva nada.

import { PulsoButton } from "../../../components/PulsoButton";
import { ArrowUpRight } from "../../../vendor/lucide-react";
import type { ClavePieza } from "../estilo/modeloPiezasIdentidad";
import { usePiezaResaltada, type PiezaDelLienzo } from "./piezaResaltadaStore";
import "./formato.css";

const MARCAS: ReadonlyArray<{ id: PiezaDelLienzo; rotulo: string }> = [
  { id: "titulo", rotulo: "Título" },
  { id: "grafico", rotulo: "Gráfico" },
  { id: "base", rotulo: "Base" },
];

/**
 * Dónde se cambia cada pieza para todas las láminas (Gonzalo, 2026-12-21): el tamaño del título, del gráfico y de la
 * base está en Formato › Letra; los logos en Formato › Logos; la línea y el número del pie en "Portada, sección y pie".
 */
export function piezaDeFormato(pieza: PiezaDelLienzo, rotuloPie: string | null): ClavePieza {
  if (pieza !== "logos") return "letra";
  return rotuloPie?.startsWith("Logos") ? "logos" : "partes";
}

/** `rotuloPie`: el de `rotuloMarcaPie`; `null` quita la marca del pie. `onEditar`: lleva a Formato con esa pieza. */
export function MarcasDelLienzo({ rotuloPie, onEditar }: { rotuloPie: string | null; onEditar?: (pieza: ClavePieza) => void }) {
  const marcas = rotuloPie ? [...MARCAS, { id: "logos" as const, rotulo: rotuloPie }] : MARCAS;
  const fijada = usePiezaResaltada((s) => s.fijada);
  const pasar = usePiezaResaltada((s) => s.pasar);
  const alternar = usePiezaResaltada((s) => s.alternar);
  const elegida = marcas.find((m) => m.id === fijada);
  return (
    <ul className="pulso-formato-marcas" aria-label="Piezas del formato en esta lámina">
      {marcas.map((m) => (
        <li key={m.id}>
          <PulsoButton variant="secondary" size="sm" aria-pressed={fijada === m.id}
            onMouseEnter={() => pasar(m.id)} onMouseLeave={() => pasar(null)}
            onFocus={() => pasar(m.id)} onBlur={() => pasar(null)}
            onClick={() => alternar(m.id)}>
            {m.rotulo}
          </PulsoButton>
        </li>
      ))}
      {/* Con una pieza fijada, el camino a donde se cambia para todas las láminas. */}
      {elegida && onEditar && (
        <li className="pulso-formato-marcas-editar">
          <PulsoButton variant="ghost" size="sm" onClick={() => onEditar(piezaDeFormato(elegida.id, rotuloPie))}
            title={`Cambia ${elegida.rotulo.toLowerCase()} en todas las láminas`}>
            Editar en Formato
            <ArrowUpRight aria-hidden="true" />
          </PulsoButton>
        </li>
      )}
    </ul>
  );
}
