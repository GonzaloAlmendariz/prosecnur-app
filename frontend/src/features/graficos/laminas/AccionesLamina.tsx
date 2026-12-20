// Acciones sobre la lámina seleccionada en la Estructura (F6.1, parte 2): insertar después, duplicar, subir, bajar y
// eliminar (con deshacer). Siempre visibles para la lámina activa, no sólo al pasar el mouse: se alcanzan con teclado.
// Atajos equivalentes del editor: Alt+↑/↓ mueve, Cmd/Ctrl+D duplica, Cmd/Ctrl+Z deshace.

import { nombreDeAtajo, rotuloDeAtajo } from "../../../lib/teclado";
import { ArrowDown, ArrowUp, Copy, CopyPlus, Plus, Trash2 } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";

type Props = {
  posicion: number;
  total: number;
  onInsertar: () => void;
  onDuplicar: () => void;
  /** Repetir para otras preguntas; con `motivoSinRepetir` el botón queda apagado y lo dice. */
  onRepetir?: () => void;
  motivoSinRepetir?: string | null;
  /** "Repetir para otras preguntas" o, en una lámina de varias premisas, "Repetir para otros bloques". */
  rotuloRepetir?: string;
  onMover: (dir: "up" | "down") => void;
  onEliminar: () => void;
};


export function AccionesLamina({ posicion, total, onInsertar, onDuplicar, onRepetir, motivoSinRepetir = null, rotuloRepetir = "Repetir para otras preguntas", onMover, onEliminar }: Props) {
  return (
    <div className="pulso-f6-acciones-lamina" role="toolbar" aria-label={`Acciones de la lámina ${posicion}`}>
      <span className="pulso-f6-acciones-rotulo">Lámina {posicion}</span>
      <PulsoButton variant="icon" tone="quiet" size="md" onClick={onInsertar}
        aria-label="Insertar una lámina después" title="Insertar una lámina después">
        <Plus aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" tone="quiet" size="md" onClick={onDuplicar}
        aria-label="Duplicar" title={rotuloDeAtajo("Duplicar", "D")}>
        <Copy aria-hidden="true" />
      </PulsoButton>
      {onRepetir && (
        <PulsoButton variant="icon" tone="quiet" size="md" onClick={onRepetir} disabled={!!motivoSinRepetir}
          aria-label={rotuloRepetir} title={motivoSinRepetir ?? rotuloRepetir}>
          <CopyPlus aria-hidden="true" />
        </PulsoButton>
      )}
      <span className="pulso-f6-acciones-separador" aria-hidden="true" />
      <PulsoButton variant="icon" tone="quiet" size="md" onClick={() => onMover("up")} disabled={posicion <= 1}
        aria-label="Subir" title="Subir (Alt+↑)">
        <ArrowUp aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" tone="quiet" size="md" onClick={() => onMover("down")} disabled={posicion >= total}
        aria-label="Bajar" title="Bajar (Alt+↓)">
        <ArrowDown aria-hidden="true" />
      </PulsoButton>
      <span className="pulso-f6-acciones-separador" aria-hidden="true" />
      <PulsoButton variant="icon" tone="quiet" size="md" intent="remove" onClick={onEliminar}
        aria-label="Eliminar" title={`Eliminar (se deshace con ${nombreDeAtajo("Z")})`}>
        <Trash2 aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}
