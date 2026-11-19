// Las tarjetas del mazo en su grilla, ordenables arrastrando por el asa (o con espacio y flechas). El orden que deja el
// analista es el de inserción; los números de las tarjetas lo siguen.

import type { CSSProperties } from "react";
import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FantasmaArrastre } from "../../arrastre/FantasmaArrastre";
import { TRANSICION_ORDENABLE } from "../../arrastre/movimientoArrastre";
import { useFantasma } from "../../arrastre/useFantasma";
import { FantasmaTarjetaMazo } from "./FantasmaTarjetaMazo";
import { anunciosArrastre, instruccionesArrastre } from "./anunciosArrastre";
import { AsaMazo } from "./AsaMazo";
import { moverA, type PropuestaMazo } from "./modeloMazo";
import { TarjetaMazo } from "./TarjetaMazo";
import { useArrastreMazo } from "./useArrastreMazo";

type Props = {
  propuestas: readonly PropuestaMazo[];
  elegidas: Readonly<Record<string, true>>;
  editando: string | null;
  /** La imagen de cada propuesta, por id; sin entrada, el glifo. */
  miniaturas: Readonly<Record<string, string | null>>;
  scope: "active" | "consolidated";
  idLateral: string;
  onAlternar: (id: string) => void;
  onEditar: (id: string) => void;
  onOrdenar: (ids: string[]) => void;
};

type PropsItem = Omit<Props, "propuestas" | "elegidas" | "editando" | "miniaturas" | "onOrdenar"> & {
  numero: number;
  propuesta: PropuestaMazo;
  elegida: boolean;
  editando: boolean;
  miniatura: string | null;
};

function ItemOrdenable({ numero, propuesta: p, elegida, editando, miniatura, scope, idLateral, onAlternar, onEditar }: PropsItem) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, transition: TRANSICION_ORDENABLE });
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  return (
    <li ref={setNodeRef} style={estilo} className={isDragging ? "is-arrastrando" : undefined} data-qa-geometry-member>
      <TarjetaMazo
        numero={numero}
        propuesta={p}
        elegida={elegida}
        editando={editando}
        miniatura={miniatura}
        scope={scope}
        idLateral={idLateral}
        onAlternar={() => onAlternar(p.id)}
        onEditar={() => onEditar(p.id)}
        asa={<AsaMazo ref={setActivatorNodeRef} etiqueta={`Mover ${p.nombre}`} {...attributes} {...listeners} />}
      />
    </li>
  );
}

export function ListaTarjetasMazo({ propuestas, elegidas, editando, miniaturas, onOrdenar, ...resto }: Props) {
  const { sensores, alEmpezar, alTerminar } = useArrastreMazo();
  const fantasma = useFantasma();
  const ids = propuestas.map((p) => p.id);
  const nombre = (id: string) => propuestas.find((p) => p.id === id)?.nombre ?? id;
  const soltar = ({ active, over }: DragEndEvent) => {
    alTerminar();
    const cambio = !!over && active.id !== over.id;
    if (cambio) onOrdenar(moverA(ids, String(active.id), String(over.id)));
    fantasma.alTerminar(cambio);
  };
  const enMano = fantasma.activo ? propuestas.findIndex((p) => p.id === fantasma.activo) : -1;
  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={(e) => { alEmpezar(); fantasma.alEmpezar(e); }}
      onDragEnd={soltar}
      onDragCancel={() => { alTerminar(); fantasma.alTerminar(false); }}
      accessibility={{ announcements: anunciosArrastre({ que: "la lámina", ids, nombre }), screenReaderInstructions: instruccionesArrastre("la lámina") }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <ul
          className="pulso-f6-mazo-tarjetas"
          aria-label="Láminas propuestas"
          data-qa-geometry-group="graficos/f6-mazo-tarjetas"
          data-qa-geometry-contract="equal"
        >
          {propuestas.map((p, i) => (
            <ItemOrdenable key={p.id} numero={i + 1} propuesta={p} elegida={!!elegidas[p.id]} editando={editando === p.id}
              miniatura={miniaturas[p.id] ?? null} {...resto} />
          ))}
        </ul>
      </SortableContext>
      <FantasmaArrastre dropAnimation={fantasma.dropAnimation} forma="tarjeta">
        {enMano >= 0 ? (
          <FantasmaTarjetaMazo numero={enMano + 1} propuesta={propuestas[enMano]} elegida={!!elegidas[propuestas[enMano].id]}
            miniatura={miniaturas[propuestas[enMano].id] ?? null} />
        ) : null}
      </FantasmaArrastre>
    </DndContext>
  );
}
