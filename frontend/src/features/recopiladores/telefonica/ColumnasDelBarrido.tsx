// Libro de barrido › Columnas del barrido: el orden de izquierda a derecha de la hoja Barrido y qué
// columnas van. Se ordenan arrastrando el asa (dnd-kit, como el tablero de Status) o con "Subir" y
// "Bajar", que son el camino con teclado. "Cod pulso" no se mueve del primer lugar. Una columna fija
// (la leen Monitoreo y supervisión) no se excluye: su interruptor queda deshabilitado con la causa.
// Cada cambio manda la lista completa en el PUT (`columnas`: nombre e inclusión, en el orden nuevo).
//
// Contrato de Superficie: es una tabla del kit (PulsoTable) sin scroll propio: el alto se le da entero
// y el dueño del scroll sigue siendo el panel de la sección (C4).

import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import { COD_PULSO, type ColumnaDelBarrido, type ConfigTelefonica } from "../../../api/materialTelefonica";
import { Panel } from "../../../components/Panel";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, PULSO_TABLE_ALTO_FILA, type PulsoTableColumna } from "../../../components/PulsoTable";
import { ChevronDown, ChevronUp, Columns3, GripVertical, Lock } from "../../../vendor/lucide-react";
import type { GuardarLibro } from "./LibroDeBarrido";
import { CAUSA_DE_FIJA, columnasDelPut, incluirColumna, moverColumna, notaDeColumna, ROTULO_DE_GRUPO } from "./modeloLibro";

type Props = { config: ConfigTelefonica; guardar: GuardarLibro };

type Fila = { columna: ColumnaDelBarrido; indice: number };

const destino = (nombre: string) => `destino:${nombre}`;

export function ColumnasDelBarrido({ config, guardar }: Props) {
  const { columnas, opciones } = config;
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const [arrastrada, setArrastrada] = useState<string | null>(null);
  const idCausa = useId();
  const caja = useRef<HTMLDivElement>(null);

  const mover = (desde: number, hasta: number) => {
    const nuevas = moverColumna(columnas, desde, hasta);
    if (nuevas) guardar({ columnas: columnasDelPut(nuevas) });
  };
  // Con Subir o Bajar la fila cambia de lugar y el navegador suelta el foco del botón movido: vuelve a él, o
  // al otro botón de la fila si el pulsado quedó deshabilitado en el borde.
  const moverConTeclado = (desde: number, paso: -1 | 1) => {
    const nombre = columnas[desde]?.nombre;
    mover(desde, desde + paso);
    if (!nombre) return;
    requestAnimationFrame(() => {
      const botones = Array.from(caja.current?.querySelectorAll<HTMLButtonElement>("button[data-mover]") ?? [])
        .filter((b) => b.dataset.columna === nombre);
      const pulsado = botones.find((b) => b.dataset.mover === String(paso) && !b.disabled);
      (pulsado ?? botones.find((b) => !b.disabled))?.focus();
    });
  };
  const incluir = (nombre: string, incluida: boolean) => {
    const nuevas = incluirColumna(columnas, nombre, incluida);
    if (nuevas) guardar({ columnas: columnasDelPut(nuevas) });
  };
  const alSoltar = ({ active, over }: DragEndEvent) => {
    setArrastrada(null);
    if (!over) return;
    const desde = columnas.findIndex((c) => c.nombre === String(active.id));
    const hasta = columnas.findIndex((c) => destino(c.nombre) === String(over.id));
    if (desde >= 0 && hasta >= 0) mover(desde, hasta);
  };

  const totalDeColumnas = columnas.length;
  const tabla: PulsoTableColumna<Fila>[] = [
    {
      id: "orden",
      encabezado: "Orden",
      ancho: 104,
      celda: (f) => <OrdenDeColumna fila={f} total={totalDeColumnas} onMover={moverConTeclado} />,
    },
    {
      id: "columna",
      encabezado: "Columna",
      ancho: 360,
      celda: ({ columna }) => {
        const nota = notaDeColumna(columna.nombre, config.observacion);
        return (
          <span className="rec-tel-libro-col-nombre">
            <strong>{columna.nombre}</strong>
            {nota ? <span>, {nota}</span> : null}
          </span>
        );
      },
    },
    {
      id: "origen",
      encabezado: "Origen",
      ancho: 190,
      celda: ({ columna }) => <span className="rec-tel-libro-pastilla" data-grupo={columna.grupo}>{ROTULO_DE_GRUPO[columna.grupo]}</span>,
    },
    {
      id: "protegida",
      encabezado: "Protegida",
      ancho: 110,
      celda: ({ columna }) => (columna.protegida && opciones.proteger
        ? <span className="rec-tel-libro-protegida"><Lock size={12} aria-hidden /> Sí</span>
        : <span className="rec-tel-libro-protegida is-no">No</span>),
    },
    {
      id: "incluida",
      encabezado: "Incluida",
      ancho: 120,
      celda: ({ columna }) => (
        <span className="rec-tel-libro-incluida">
          <PulsoSwitch
            size="sm"
            ariaLabel={`Incluir ${columna.nombre}`}
            checked={columna.incluida}
            disabled={columna.fija}
            title={columna.fija ? CAUSA_DE_FIJA : undefined}
            describedBy={columna.fija ? idCausa : undefined}
            onCheckedChange={(v) => incluir(columna.nombre, v)}
          />
          {columna.fija ? <span className="rec-tel-libro-fija" title={CAUSA_DE_FIJA}>Fija</span> : null}
        </span>
      ),
    },
  ];

  const filas: Fila[] = columnas.map((columna, indice) => ({ columna, indice }));

  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-libro-columnas"
      data-entra="sube"
      data-qa-geometry-member
      title={<><Columns3 size={16} aria-hidden /> Columnas del barrido</>}
    >
      <p className="rec-terr-nota">
        Se ordenan arrastrando la fila; el orden es el de izquierda a derecha en el Sheets. Las protegidas solo las cambia el
        analista; el operador escribe desde Status.
      </p>
      <span id={idCausa} className="pulso-sr-only">{CAUSA_DE_FIJA}</span>
      <DndContext
        sensors={sensores}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setArrastrada(String(active.id))}
        onDragEnd={alSoltar}
        onDragCancel={() => setArrastrada(null)}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) => `${String(active.id)} tomada.`,
            onDragOver: ({ active, over }) => (over ? `${String(active.id)} sobre ${String(over.id).replace(/^destino:/, "")}.` : undefined),
            onDragEnd: ({ active, over }) => (over ? `${String(active.id)} pasa al lugar de ${String(over.id).replace(/^destino:/, "")}.` : `${String(active.id)} sin cambios.`),
            onDragCancel: ({ active }) => `${String(active.id)} sin cambios.`,
          },
        }}
      >
        <div ref={caja} className={`rec-tel-libro-tabla-columnas${arrastrada ? " is-arrastrando" : ""}`}>
          <PulsoTable
            columnas={tabla}
            filas={filas}
            idDeFila={(f) => f.columna.nombre}
            ariaLabel="Columnas de la hoja Barrido, en orden"
            densidad="compacta"
            // Sin scroll propio: la tabla entera cabe y el panel de la sección es el único dueño del scroll.
            altoMaximo={(columnas.length + 2) * PULSO_TABLE_ALTO_FILA.compacta + 40}
          />
        </div>
        {/* El fantasma va al body: el Panel entra con un transform y un `fixed` dentro de él se corre. */}
        {typeof document === "undefined" ? null : createPortal(
          <DragOverlay dropAnimation={null}>
            {arrastrada ? (
              <div className="rec-tel-libro-fantasma">
                <GripVertical size={13} aria-hidden />
                <strong>{arrastrada}</strong>
              </div>
            ) : null}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
    </Panel>
  );
}

type PropsOrden = { fila: Fila; total: number; onMover: (desde: number, paso: -1 | 1) => void };

function OrdenDeColumna({ fila, total, onMover }: PropsOrden) {
  const { columna, indice } = fila;
  const anclada = columna.nombre === COD_PULSO;
  const arrastre = useDraggable({ id: columna.nombre, disabled: anclada });
  const zona = useDroppable({ id: destino(columna.nombre) });
  const arrastrando = arrastre.isDragging;
  return (
    <span
      ref={zona.setNodeRef}
      className={`rec-tel-libro-orden-celda${zona.isOver && !arrastrando ? " is-destino" : ""}${arrastrando ? " is-origen" : ""}`}
    >
      {/* El asa es solo para el puntero; con teclado, Subir y Bajar. */}
      <span
        ref={arrastre.setNodeRef}
        className={`rec-tel-libro-asa${anclada ? " is-anclada" : ""}`}
        {...arrastre.listeners}
        aria-hidden
        title={anclada ? "Va siempre primero" : "Se arrastra para ordenar"}
      >
        {anclada ? <Lock size={12} /> : <GripVertical size={14} />}
      </span>
      <button
        type="button"
        className="rec-tel-libro-flecha-btn"
        aria-label={`Subir ${columna.nombre}`}
        data-mover="-1"
        data-columna={columna.nombre}
        disabled={anclada || indice <= 1}
        onClick={() => onMover(indice, -1)}
      >
        <ChevronUp size={14} aria-hidden />
      </button>
      <button
        type="button"
        className="rec-tel-libro-flecha-btn"
        aria-label={`Bajar ${columna.nombre}`}
        data-mover="1"
        data-columna={columna.nombre}
        disabled={anclada || indice >= total - 1}
        onClick={() => onMover(indice, 1)}
      >
        <ChevronDown size={14} aria-hidden />
      </button>
    </span>
  );
}
