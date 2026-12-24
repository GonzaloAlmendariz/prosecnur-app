// Los bloques de la multiapilada, a la vista a la vez: cada opción dice qué compara el suyo. Debajo se edita el elegido,
// y las acciones de la derecha son las suyas.

import { AlertTriangle, ArrowLeft, ArrowRight, X } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { tipoDeBloque, type Bloque } from "./modeloBloques";
import { resumenDeBloque } from "./resumenBloque";
import { MiniaturaTipo } from "./SelectorTipoBarra";

type Props = {
  bloques: readonly Bloque[];
  /** Cuáles tienen algo que corregir. */
  pendientes: readonly boolean[];
  activo: number;
  onAbrir: (i: number) => void;
  onMover: (d: -1 | 1) => void;
  onQuitar: () => void;
};

const nombreDe = (b: Bloque, i: number) => (typeof b.titulo === "string" && b.titulo.trim() ? b.titulo.trim() : `Bloque ${i + 1}`);

export function IndiceDeBloques({ bloques, pendientes, activo, onAbrir, onMover, onQuitar }: Props) {
  const nombre = nombreDe(bloques[activo], activo);
  return (
    <div className="pulso-mapi-indice">
      <RadioSegmentado etiqueta="Bloques del gráfico" className="pulso-mapi-indice-lista" valor={String(activo)} onCambiar={(k) => onAbrir(Number(k))}
        opciones={bloques.map((b, i) => ({
          clave: String(i),
          rotulo: (
            <>
              <MiniaturaTipo tipo={tipoDeBloque(b)} />
              <span className="pulso-mapi-bloque-texto">
                <span className="pulso-mapi-bloque-nombre">{nombreDe(b, i)}</span>
                <span className="pulso-mapi-bloque-resumen">
                  {resumenDeBloque(b)}
                  {pendientes[i] && <span className="pulso-mapi-pendiente"><AlertTriangle size={12} aria-hidden="true" /> Por revisar</span>}
                </span>
              </span>
            </>
          ),
        }))} />
      <span className="pulso-mapi-acciones">
        <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Mover antes ${nombre}`} disabled={activo === 0} onClick={() => onMover(-1)}><ArrowLeft aria-hidden="true" /></PulsoButton>
        <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Mover después ${nombre}`} disabled={activo === bloques.length - 1} onClick={() => onMover(1)}><ArrowRight aria-hidden="true" /></PulsoButton>
        <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar ${nombre}`} onClick={onQuitar}><X aria-hidden="true" /></PulsoButton>
      </span>
    </div>
  );
}
