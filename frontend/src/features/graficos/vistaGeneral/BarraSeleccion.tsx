// Barra de selección del Informe (I7 del rediseño, 2026-10-14): aparece flotando sobre el pie del clasificador cuando hay
// láminas elegidas y lleva sus acciones: mover a un capítulo, duplicar, eliminar (con confirmación) y soltar,
// con sus atajos a la vista. Flota: no empuja el contenido (C2). Mover y eliminar avisan con "Deshacer" (toast).
// G8 (2026-11-14): el destino es el select del kit y las acciones, botones del kit, sobre una tarjeta flotante clara.

import { esMac, nombreDeAtajo } from "../../../lib/teclado";
import { useState } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Copy, ListTree, Trash2, X } from "../../../vendor/lucide-react";
import { opcionesDestinoMover, type FilaVistaGeneral } from "./modeloVistaGeneral";

const MAC = esMac();

type Props = {
  filas: readonly FilaVistaGeneral[];
  seleccionadas: number;
  /** Destinos válidos para la selección (con un separador elegido, sólo otros capítulos: viaja el capítulo entero). */
  destinosHabilitados: ReadonlySet<string>;
  onMoverA: (filaId: string) => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onVaciar: () => void;
};

export function BarraSeleccion({ filas, seleccionadas, destinosHabilitados, onMoverA, onDuplicar, onEliminar, onVaciar }: Props) {
  const [destino, setDestino] = useState("");
  if (seleccionadas === 0) return null;
  const opciones = opcionesDestinoMover(filas, destinosHabilitados);
  const habilitadas = opciones.filter((o) => !o.disabled);
  const destinoValido = habilitadas.some((o) => o.value === destino) ? destino : habilitadas[0]?.value ?? "";
  return (
    <div className="pulso-f6-vg-selbar" role="toolbar" aria-label="Acciones sobre las láminas elegidas">
      <span className="pulso-f6-vg-selbar-n" aria-live="polite">
        <strong>{seleccionadas}</strong> {seleccionadas === 1 ? "lámina elegida" : "láminas elegidas"}
      </span>
      <span className="pulso-f6-vg-selbar-sep" aria-hidden="true" />
      <PulsoSelect
        size="sm"
        className="pulso-f6-vg-selbar-destino"
        ariaLabel="Capítulo de destino"
        value={destinoValido || undefined}
        onValueChange={setDestino}
        options={opciones}
        placeholder="Sin destino"
        disabled={!habilitadas.length}
      />
      <PulsoButton variant="secondary" size="sm" disabled={!destinoValido} onClick={() => onMoverA(destinoValido)}>
        <ListTree size={14} aria-hidden="true" />
        Mover
      </PulsoButton>
      <PulsoButton variant="secondary" size="sm" onClick={onDuplicar} aria-keyshortcuts={MAC ? "Meta+D" : "Control+D"}>
        <Copy size={14} aria-hidden="true" />
        Duplicar <kbd>{nombreDeAtajo("D", MAC)}</kbd>
      </PulsoButton>
      <PulsoButton variant="danger" size="sm" onClick={onEliminar} aria-keyshortcuts="Delete">
        <Trash2 size={14} aria-hidden="true" />
        Eliminar <kbd>Supr</kbd>
      </PulsoButton>
      <PulsoButton variant="icon" size="sm" onClick={onVaciar} aria-label="Soltar la selección" title="Soltar la selección (Esc)">
        <X size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}
