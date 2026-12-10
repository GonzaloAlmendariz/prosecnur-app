// Barra de selección del Informe (I7 del rediseño, 2026-10-14): aparece flotando sobre el pie del clasificador cuando hay
// láminas elegidas y lleva sus acciones: mover a un capítulo, duplicar, eliminar (con confirmación) y soltar,
// con sus atajos a la vista. Flota: no empuja el contenido (C2). Mover y eliminar avisan con "Deshacer" (toast).
// G8 (2026-11-14): el destino es el select del kit y las acciones, botones del kit, sobre una tarjeta flotante clara.

import { esMac, nombreDeAtajo } from "../../../lib/teclado";
import { useRef, useState, type AnimationEvent, type RefObject } from "react";
import { alTerminarLaSalida, useHijosInertesAlSalir, useSalidaRetenida } from "../../../components/salidaDeModal";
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

/**
 * Al vaciar la selección la barra se retira bajando con un fundido (`data-saliendo`) y se desmonta al terminar su propia
 * animación. Mientras sale muestra lo último que tenía y sus controles quedan inertes: un segundo clic cae en la barra y
 * no en lo que hay debajo. Con movimiento reducido se retira de golpe.
 */
export function BarraSeleccion(props: Props) {
  const abierta = props.seleccionadas > 0;
  const ultima = useRef(props);
  if (abierta) ultima.current = props;
  const { montado, saliendo, terminar } = useSalidaRetenida(abierta);
  const barra = useRef<HTMLDivElement>(null);
  useHijosInertesAlSalir(barra, saliendo);
  // El destino elegido se recuerda entre una selección y la siguiente, como cuando la barra solo se ocultaba.
  const [destino, setDestino] = useState("");
  if (!montado) return null;
  return (
    <Barra
      {...(abierta ? props : ultima.current)}
      destino={destino}
      setDestino={setDestino}
      barra={barra}
      saliendo={saliendo}
      onFinSalida={alTerminarLaSalida(terminar)}
    />
  );
}

type PropsBarra = Props & {
  destino: string;
  setDestino: (valor: string) => void;
  barra: RefObject<HTMLDivElement | null>;
  saliendo: boolean;
  onFinSalida: (evento: AnimationEvent<HTMLDivElement>) => void;
};

function Barra(props: PropsBarra) {
  const { filas, seleccionadas, destinosHabilitados, onMoverA, onDuplicar, onEliminar, onVaciar } = props;
  const { destino, setDestino, barra, saliendo, onFinSalida } = props;
  const opciones = opcionesDestinoMover(filas, destinosHabilitados);
  const habilitadas = opciones.filter((o) => !o.disabled);
  const destinoValido = habilitadas.some((o) => o.value === destino) ? destino : habilitadas[0]?.value ?? "";
  return (
    <div
      ref={barra}
      className="pulso-f6-vg-selbar"
      role={saliendo ? undefined : "toolbar"}
      aria-label={saliendo ? undefined : "Acciones sobre las láminas elegidas"}
      aria-hidden={saliendo || undefined}
      data-saliendo={saliendo ? "" : undefined}
      onAnimationEnd={saliendo ? onFinSalida : undefined}
    >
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
