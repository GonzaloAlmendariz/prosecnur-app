// Telefónica › Entrega › Asignación › Operadores por cuota (vista `telefonica.entrega.asignacion` del
// prototipo): los operadores de la campaña arriba y una caja por cuota; se arrastra un operador a la cuota
// que atiende y se quita con su ×. Con teclado: espacio toma al operador, las flechas saltan de cuota y
// espacio lo suelta (como en Estados del barrido). Sin variable de cuota hay una sola caja: la lista de
// arriba muestra solo a quien no está en ella (y desaparece si están todos), así no se lee dos veces la
// misma lista de operadores.
//
// Contrato de Superficie: C1 `material-campo/telefonica/entrega/asignacion/cuotas` (equal): las cajas de
// cuota son pares y comparten alto en cada fila (C2); el aire bajo sus operadores es de la caja, que es
// donde se suelta (C3). Sin casos que repartir, el vacío va dentro del panel con la causa del backend (C5).

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";

import { ChipControl, CLASE_CHIP_CON_CONTROLES } from "../../../components/ChipConControles";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteo } from "../../../lib/formatoNumero";
import { GripVertical, LayoutGrid, Users, X } from "../../../vendor/lucide-react";
import { conteoDe, type CuotaDeLaVista } from "./modeloAsignacion";

export const ID_OPERADOR = "operador:";
export const ID_CUOTA = "cuota:";
/** PulsoSelect no admite un valor vacío: "Sin cuota" viaja como "" al backend. */
export const SIN_CUOTA = "__sin_cuota__";

const colision: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args));

const SIGUIENTE = new Set<string>([KeyboardCode.Right, KeyboardCode.Down]);
const ANTERIOR = new Set<string>([KeyboardCode.Left, KeyboardCode.Up]);

/** Con teclado, cada flecha salta a la cuota vecina (el paso fijo de dnd-kit pedía muchas pulsaciones). */
function saltoDeCuota(destinos: readonly string[]): KeyboardCoordinateGetter {
  return (evento, { context }) => {
    const { active, collisionRect, droppableRects, over } = context;
    if (!active || !collisionRect) return undefined;
    const paso = SIGUIENTE.has(evento.code) ? 1 : ANTERIOR.has(evento.code) ? -1 : 0;
    if (!paso || !destinos.length) return undefined;
    evento.preventDefault();
    const desde = over ? destinos.indexOf(String(over.id)) : -1;
    const destino = destinos[Math.min(destinos.length - 1, Math.max(0, desde < 0 ? 0 : desde + paso))];
    const rect = droppableRects.get(destino);
    if (!rect) return undefined;
    return { x: rect.left + rect.width / 2 - collisionRect.width / 2, y: rect.top + Math.min(40, rect.height / 2) };
  };
}

type Props = {
  cuotas: CuotaDeLaVista[];
  responsables: string[];
  estratos: string[];
  variable: string;
  /** Sin casos que repartir: la causa del backend. */
  causa: string | null;
  guardando: boolean;
  onMarcar: (cuota: string, operador: string) => void;
  onQuitar: (cuota: string, operador: string) => void;
  onVariable: (variable: string) => void;
};

export function OperadoresPorCuota({ cuotas, responsables, estratos, variable, causa, guardando, onMarcar, onQuitar, onVariable }: Props) {
  const destinos = useMemo(() => cuotas.map((q) => ID_CUOTA + q.valor), [cuotas]);
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: saltoDeCuota(destinos) }),
  );
  const [arrastrado, setArrastrado] = useState<string | null>(null);
  const opciones = [{ value: SIN_CUOTA, label: "Sin cuota" }, ...estratos.map((e) => ({ value: e, label: e }))];
  // Sin variable de cuota, la única caja ya lista a los operadores: arriba quedan solo los que se quitaron.
  const unaSola = !variable && cuotas.length === 1;
  const libres = unaSola ? responsables.filter((o) => !cuotas[0].operadores.includes(o)) : responsables;
  const nombreDe = (id: string | number) => String(id).slice(ID_OPERADOR.length);
  const cuotaDe = (id: string | number | undefined) => (id === undefined ? null : String(id).slice(ID_CUOTA.length));

  const alSoltar = ({ active, over }: DragEndEvent) => {
    setArrastrado(null);
    if (!over) return;
    const cuota = cuotaDe(over.id);
    if (cuota !== null && String(over.id).startsWith(ID_CUOTA)) onMarcar(cuota, nombreDe(active.id));
  };

  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-asg-cuotas-panel"
      data-entra="sube"
      data-qa-geometry-member
      title={<><LayoutGrid size={16} aria-hidden /> Operadores por cuota</>}
      actions={(
        <span className="rec-tel-asg-variable">
          <span aria-hidden>Variable de cuota</span>
          <PulsoSelect
            size="sm"
            ariaLabel="Variable de cuota"
            value={variable || SIN_CUOTA}
            options={opciones}
            onValueChange={(v) => onVariable(v === SIN_CUOTA ? "" : v)}
          />
        </span>
      )}
    >
      {causa === null ? <p className="rec-terr-nota">
        {unaSola
          ? "Sin variable de cuota, todos los casos se reparten entre los operadores de la lista; quien se quita con su × deja de recibir casos."
          : "Se arrastra a cada operador a la cuota que atiende. Sus casos se reparten solo entre los operadores de esa cuota. Un operador puede atender más de una."}
      </p> : null}
      <DndContext
        sensors={sensores}
        collisionDetection={colision}
        onDragStart={({ active }) => setArrastrado(nombreDe(active.id))}
        onDragEnd={alSoltar}
        onDragCancel={() => setArrastrado(null)}
        accessibility={{
          screenReaderInstructions: { draggable: "Para marcar a un operador en una cuota: espacio para tomarlo, flechas para pasar de cuota, espacio para soltarlo y Escape para cancelar." },
          announcements: {
            onDragStart: ({ active }) => `${nombreDe(active.id)} tomado.`,
            onDragOver: ({ active, over }) => { const q = cuotaDe(over?.id); return q ? `${nombreDe(active.id)} sobre ${q}.` : undefined; },
            onDragEnd: ({ active, over }) => { const q = cuotaDe(over?.id); return q ? `${nombreDe(active.id)} atiende ${q}.` : `${nombreDe(active.id)} sin cambios.`; },
            onDragCancel: ({ active }) => `${nombreDe(active.id)} sin cambios.`,
          },
        }}
      >
        {libres.length && causa === null ? (
        <div className="rec-tel-asg-pool">
          <span className="rec-tel-asg-pool-titulo" id="rec-tel-asg-pool">{unaSola ? "Sin casos" : "Operadores"}</span>
          <ul
            className="rec-tel-asg-chips"
            aria-labelledby="rec-tel-asg-pool"
            data-qa-geometry-group="material-campo/telefonica/entrega/asignacion/operadores"
            data-qa-geometry-contract="intrinsic"
          >
            {libres.map((o) => <OperadorArrastrable key={o} nombre={o} />)}
          </ul>
        </div>
        ) : null}
        {causa !== null ? (
          <EstadoVacio icono={<Users size={18} />} titulo="Sin casos que repartir" descripcion={causa} />
        ) : (
          <div
            className="rec-tel-asg-cuotas"
            data-qa-geometry-group="material-campo/telefonica/entrega/asignacion/cuotas"
            data-qa-geometry-contract="equal"
            aria-busy={guardando}
          >
            {cuotas.map((q) => <CajaDeCuota key={q.valor} cuota={q} onQuitar={onQuitar} />)}
          </div>
        )}
        {createPortal(
          <DragOverlay dropAnimation={null}>
            {arrastrado ? (
              <span className="rec-tel-asg-chip is-fantasma">
                <GripVertical size={13} aria-hidden className="rec-tel-asg-asa-icono" />
                {arrastrado}
              </span>
            ) : null}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
    </Panel>
  );
}

function OperadorArrastrable({ nombre }: { nombre: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ID_OPERADOR + nombre });
  return (
    <li className="rec-tel-asg-item">
      <button
        type="button"
        ref={setNodeRef}
        className={`rec-tel-asg-chip is-arrastrable${isDragging ? " is-arrastrando" : ""}`}
        data-qa-geometry-member
        aria-label={`Marcar a ${nombre} en una cuota`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={13} aria-hidden className="rec-tel-asg-asa-icono" />
        {nombre}
      </button>
    </li>
  );
}

function CajaDeCuota({ cuota, onQuitar }: { cuota: CuotaDeLaVista; onQuitar: (cuota: string, operador: string) => void }) {
  const zona = useDroppable({ id: ID_CUOTA + cuota.valor });
  const n = cuota.operadores.length;
  return (
    <section
      ref={zona.setNodeRef}
      className={`rec-tel-asg-cuota${zona.isOver ? " is-destino" : ""}`}
      data-qa-geometry-member
      data-qa-geometry-capacity="owned"
      aria-label={cuota.valor}
    >
      <header className="rec-tel-asg-cuota-cabeza">
        <strong>{cuota.valor}</strong>
        <span className="rec-tel-asg-cuota-cifra">
          {`${conteoDe(cuota.casos, "caso", "casos", formatoConteo)}, ${conteoDe(n, "operador", "operadores", formatoConteo)}`}
        </span>
      </header>
      {n ? (
        <ul className="rec-tel-asg-chips" data-qa-geometry-group="material-campo/telefonica/entrega/asignacion/cuota-operadores" data-qa-geometry-contract="intrinsic">
          {cuota.operadores.map((o) => (
            <li key={o} className={`rec-tel-asg-chip is-marcado ${CLASE_CHIP_CON_CONTROLES}`} data-qa-geometry-member>
              <span>{o}</span>
              <ChipControl aria-label={`Quitar a ${o} de ${cuota.valor}`} onClick={() => onQuitar(cuota.valor, o)}>
                <X size={12} aria-hidden />
              </ChipControl>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rec-tel-asg-cuota-vacia">Sin operadores; se arrastran aquí</p>
      )}
    </section>
  );
}
