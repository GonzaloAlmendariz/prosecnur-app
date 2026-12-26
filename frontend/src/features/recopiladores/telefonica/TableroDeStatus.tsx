// Telefónica › Estados del barrido (ADR 0155 §4, vista `telefonica.origen.estados` del
// prototipo): los estados agrupados por clase en cinco columnas. Una tarjeta se arrastra a
// otra columna para cambiar su clase; con un clic se abren su clase en un desplegable (el
// camino con teclado) y su definición, que va a la hoja Información del libro. El número
// es el orden del status en la lista.
//
// Se guarda con el PUT de la configuración (el catálogo completo, en su orden y con las
// definiciones). Mientras viaja, la tarjeta se ve ya con el cambio y lo que se confirma entre
// tanto espera en la cola y sale en el PUT siguiente (modeloOrigen, `tableroDeStatus`). Si R
// lo rechaza, un cambio de clase vuelve y el error de la configuración dice por qué; cada
// definición rechazada queda en su tarjeta como texto sin guardar, que se reabre con un clic.
// La definición se guarda al salir del campo, con Enter o con Listo; Escape la descarta.
//
// Contrato de Superficie: C1 `material-campo/telefonica/status` (equal): las columnas son
// pares, comparten alto en todas las filas (C2) y el aire bajo la última tarjeta es de su
// columna, que es la zona donde se suelta (C3). El scroll es del panel de la sección (C4).

import { useEffect, useId, useMemo, useReducer, useRef, useState, type KeyboardEvent } from "react";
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
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";

import type { ClaseDeStatus, ConfigTelefonica, StatusDelBarrido } from "../../../api/materialTelefonica";
import { Panel } from "../../../components/Panel";
import { formatoConteo } from "../../../lib/formatoNumero";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import { DEFINICION_DE_STATUS_MAX } from "../../../api/materialTelefonica";
import { AsaDeArrastre } from "../../../components/AsaDeArrastre";
import { GripVertical, Plus } from "../../../vendor/lucide-react";
import {
  agruparPorClase,
  aplicarOperaciones,
  avisoDeDefinicion,
  claseDelDestino,
  CLASES_DE_STATUS,
  completarConEstandar,
  definirStatus,
  DESCRIPCION_DE_CLASE,
  idDeColumna,
  mismoCatalogo,
  moverDeClase,
  porCompletarConEstandar,
  ROTULO_DE_CLASE,
  TABLERO_INICIAL,
  tableroDeStatus,
  type DefinicionRechazada,
  type OperacionDeStatus,
  type StatusEnColumna,
} from "./modeloOrigen";
import "./origen.css";

type Props = {
  config: ConfigTelefonica;
  guardando: boolean;
  error: string;
  guardar: (cambio: { status: StatusDelBarrido[] }) => Promise<boolean>;
};

/** Lo que pasó al confirmar una definición: la tarjeta se cierra salvo con error. */
type ResultadoDeDefinicion = "encolada" | "igual" | { error: string };

const OPCIONES_DE_CLASE = CLASES_DE_STATUS.map((c) => ({ value: c, label: ROTULO_DE_CLASE[c] }));

// El puntero decide por la columna bajo el cursor; el teclado, por la más cercana a la tarjeta.
const colision: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args));

// Con teclado, cada flecha salta a la columna vecina (las columnas son destinos; el paso fijo de 25 px de
// dnd-kit pedía nueve pulsaciones por columna).
const SIGUIENTE = new Set<string>([KeyboardCode.Right, KeyboardCode.Down]);
const ANTERIOR = new Set<string>([KeyboardCode.Left, KeyboardCode.Up]);
const saltoDeColumna: KeyboardCoordinateGetter = (evento, { context }) => {
  const { active, collisionRect, droppableRects, over } = context;
  if (!active || !collisionRect) return undefined;
  const paso = SIGUIENTE.has(evento.code) ? 1 : ANTERIOR.has(evento.code) ? -1 : 0;
  if (!paso) return undefined;
  evento.preventDefault();
  const columnas = CLASES_DE_STATUS.map(idDeColumna);
  const desde = over ? columnas.indexOf(String(over.id)) : -1;
  const destino = columnas[Math.min(columnas.length - 1, Math.max(0, (desde < 0 ? 0 : desde) + paso))];
  const rect = droppableRects.get(destino);
  if (!rect) return undefined;
  return { x: rect.left + rect.width / 2 - collisionRect.width / 2, y: rect.top + Math.min(48, rect.height / 2) };
};

export function TableroDeStatus({ config, guardando, error, guardar }: Props) {
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: saltoDeColumna }),
  );
  const [estado, despachar] = useReducer(tableroDeStatus, TABLERO_INICIAL);
  const { abierto, enVuelo, cola, rechazos } = estado;
  const [arrastrado, setArrastrado] = useState<string | null>(null);
  // Lo que viaja y lo que espera se ve ya en su columna; al volver la respuesta manda la config.
  const catalogo = useMemo(() => aplicarOperaciones(config.status, [...(enVuelo ?? []), ...cola]), [config.status, enVuelo, cola]);
  const grupos = useMemo(() => agruparPorClase(catalogo), [catalogo]);
  const nombreDe = (codigo: string) => catalogo.find((s) => s.codigo === codigo)?.status ?? codigo;
  const abrir = (codigo: string | null) => despachar({ tipo: "abrir", codigo });
  const encolar = (operacion: OperacionDeStatus) => despachar({ tipo: "encolar", operacion });

  // Un solo PUT a la vez: lleva la revisión leída y un segundo pisaría al primero. La marca se pone antes de
  // llamar a `guardar`, sin esperar al render: un cambio que llega entre la respuesta y este efecto no abre
  // un segundo PUT con la misma revisión, espera en la cola. `enviar` lleva las operaciones exactas que
  // salieron. `guardar` responde cuando la config ya trae la revisión nueva (o la releída tras un rechazo),
  // así que el envío siguiente corre con el `guardar` y el catálogo de ese render.
  const enviando = useRef(false);
  // El error del último render: al volver un rechazo, el hook ya lo puso (antes de releer la configuración).
  const ultimoError = useRef(error);
  ultimoError.current = error;
  useEffect(() => {
    if (enviando.current || enVuelo || guardando || !cola.length) return;
    const operaciones = cola;
    const nuevo = aplicarOperaciones(config.status, operaciones);
    despachar({ tipo: "enviar", operaciones });
    if (mismoCatalogo(nuevo, config.status)) {
      despachar({ tipo: "guardado" });
      return;
    }
    enviando.current = true;
    const terminar = (ok: boolean) => {
      enviando.current = false;
      despachar(ok ? { tipo: "guardado" } : { tipo: "rechazado", causa: ultimoError.current });
    };
    guardar({ status: nuevo }).then(terminar, () => terminar(false));
  }, [enVuelo, guardando, cola, config.status, guardar]);

  const mover = (codigo: string, clase: ClaseDeStatus) => {
    if (moverDeClase(catalogo, codigo, clase)) encolar({ tipo: "clase", codigo, clase });
  };

  const definir = (codigo: string, texto: string): ResultadoDeDefinicion => {
    const cambio = definirStatus(catalogo, codigo, texto);
    if (!cambio) {
      // Confirmar lo que R ya tiene suelta el texto rechazado de ese status.
      despachar({ tipo: "descartar", codigo });
      return "igual";
    }
    if ("error" in cambio) return cambio;
    encolar({ tipo: "definicion", codigo, texto });
    return "encolada";
  };

  const sinDefinicion = catalogo.filter((s) => !s.definicion.trim()).length;
  const porCompletar = porCompletarConEstandar(catalogo, config.definiciones_estandar);
  const completar = () => {
    if (completarConEstandar(catalogo, config.definiciones_estandar)) encolar({ tipo: "estandar", estandar: config.definiciones_estandar });
  };

  const alSoltar = ({ active, over }: DragEndEvent) => {
    setArrastrado(null);
    if (!over) return;
    const clase = claseDelDestino(String(over.id), catalogo);
    if (clase) mover(String(active.id), clase);
  };

  const enArrastre = arrastrado ? catalogo.findIndex((s) => s.codigo === arrastrado) : -1;
  const claseDeColumna = (id: string | number | undefined) => (id === undefined ? null : claseDelDestino(String(id), catalogo));

  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-status-panel"
      data-entra="sube"
      data-qa-geometry-member
      aria-label="Estados del barrido"
      actions={porCompletar ? (
        <PulsoButton
          variant="secondary"
          size="sm"
          title={`Completa ${formatoConteo(porCompletar)} estados sin definición. Lo escrito no cambia.`}
          onClick={completar}
        >
          <Plus size={14} aria-hidden /> Agregar definiciones estándar
        </PulsoButton>
      ) : null}
    >
      <p className="rec-terr-nota">
        {config.status_propio
          ? "El catálogo propio del estudio, agrupado por cómo lo cuenta Monitoreo. Una tarjeta pasa a otra clase arrastrándola. Con un clic se editan su clase y su definición, que va a la hoja Información del libro."
          : "El catálogo por defecto, agrupado por cómo lo cuenta Monitoreo. La clase es una propuesta que se confirma con el cliente antes del campo. Una tarjeta pasa a otra clase arrastrándola. Con un clic se editan su clase y su definición, que va a la hoja Información del libro."}
      </p>
      {/* El conteo una vez: repetido en cada tarjeta no decía cuántos faltan. */}
      {sinDefinicion ? (
        <p className="rec-terr-nota rec-tel-st-faltan" role="status">
          {`${formatoConteo(sinDefinicion)} de ${formatoConteo(catalogo.length)} estados sin definición.`}
        </p>
      ) : null}
      <DndContext
        sensors={sensores}
        collisionDetection={colision}
        onDragStart={({ active }: DragStartEvent) => { abrir(null); setArrastrado(String(active.id)); }}
        onDragEnd={alSoltar}
        onDragCancel={() => setArrastrado(null)}
        accessibility={{
          screenReaderInstructions: { draggable: "Para cambiar la clase de un status: espacio para tomarlo, flechas para pasar de columna, espacio para soltarlo y Escape para cancelar." },
          announcements: {
            onDragStart: ({ active }) => `${nombreDe(String(active.id))} tomado.`,
            onDragOver: ({ active, over }) => { const c = claseDeColumna(over?.id); return c ? `${nombreDe(String(active.id))} sobre ${ROTULO_DE_CLASE[c]}.` : undefined; },
            onDragEnd: ({ active, over }) => { const c = claseDeColumna(over?.id); return c ? `${nombreDe(String(active.id))} pasa a ${ROTULO_DE_CLASE[c]}.` : `${nombreDe(String(active.id))} sin cambios.`; },
            onDragCancel: ({ active }) => `${nombreDe(String(active.id))} sin cambios.`,
          },
        }}
      >
        <div className="rec-tel-status" data-qa-geometry-group="material-campo/telefonica/status" data-qa-geometry-contract="equal" aria-busy={guardando}>
          {CLASES_DE_STATUS.map((clase) => (
            <ColumnaDeClase
              key={clase}
              clase={clase}
              status={grupos[clase]}
              abierto={abierto}
              rechazos={rechazos}
              error={error}
              onAbrir={abrir}
              onDescartar={(codigo) => despachar({ tipo: "descartar", codigo })}
              onClase={mover}
              onDefinir={definir}
            />
          ))}
        </div>
        {/* El fantasma va al body: el Panel entra con un transform y un `fixed` dentro de él se corre. */}
        {createPortal(
          <DragOverlay dropAnimation={null}>
            {enArrastre >= 0 ? (
              <div className="rec-tel-st-tarjeta is-fantasma">
                <GripVertical size={13} aria-hidden className="rec-tel-st-asa-icono" />
                <span className="rec-tel-st-nombre"><span className="rec-tel-st-num">{enArrastre + 1}</span>{catalogo[enArrastre].status}</span>
              </div>
            ) : null}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
      {/* Con el editor de una definición rechazada abierto, la causa va en él. */}
      {error && !(abierto && abierto in rechazos) ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Panel>
  );
}

type PropsColumna = {
  clase: ClaseDeStatus;
  status: StatusEnColumna[];
  abierto: string | null;
  rechazos: Readonly<Record<string, DefinicionRechazada>>;
  error: string;
  onDescartar: (codigo: string) => void;
  onAbrir: (codigo: string | null) => void;
  onClase: (codigo: string, clase: ClaseDeStatus) => void;
  onDefinir: (codigo: string, texto: string) => ResultadoDeDefinicion;
};

function ColumnaDeClase({ clase, status, abierto, rechazos, error, onAbrir, onDescartar, onClase, onDefinir }: PropsColumna) {
  const zona = useDroppable({ id: idDeColumna(clase) });
  const titulo = `rec-tel-st-${clase}`;
  return (
    <section
      ref={zona.setNodeRef}
      className={`rec-tel-st-columna${zona.isOver ? " is-destino" : ""}`}
      data-clase={clase}
      data-qa-geometry-member
      data-qa-geometry-capacity="owned"
      aria-labelledby={titulo}
    >
      <header className="rec-tel-st-cabeza">
        <h4 id={titulo}>{ROTULO_DE_CLASE[clase]}</h4>
        <span className="rec-tel-st-cuenta" aria-label={`${formatoConteo(status.length)} status`}>{formatoConteo(status.length)}</span>
      </header>
      <p className="rec-tel-st-descripcion">{DESCRIPCION_DE_CLASE[clase]}</p>
      {status.length ? (
        <ul className="rec-tel-st-lista" data-qa-geometry-group={`material-campo/telefonica/status-${clase}`} data-qa-geometry-contract="intrinsic">
          {status.map((s) => (
            <TarjetaDeStatus
              key={s.codigo}
              status={s}
              abierto={abierto === s.codigo}
              rechazado={rechazos[s.codigo]?.texto ?? null}
              causa={rechazos[s.codigo]?.causa || error}
              onAbrir={onAbrir}
              onDescartar={onDescartar}
              onClase={onClase}
              onDefinir={onDefinir}
            />
          ))}
        </ul>
      ) : (
        <p className="rec-tel-st-vacio">Sin estados. Se sueltan aquí</p>
      )}
    </section>
  );
}

type PropsTarjeta = {
  status: StatusEnColumna;
  abierto: boolean;
  /** El texto de una definición que R rechazó; la tarjeta lo muestra sin guardar y el editor se abre con él. */
  rechazado: string | null;
  causa: string;
  onAbrir: (codigo: string | null) => void;
  onDescartar: (codigo: string) => void;
  onClase: (codigo: string, clase: ClaseDeStatus) => void;
  onDefinir: (codigo: string, texto: string) => ResultadoDeDefinicion;
};

function TarjetaDeStatus({ status, abierto, rechazado, causa, onAbrir, onDescartar, onClase, onDefinir }: PropsTarjeta) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: status.codigo });
  const idDefinicion = useId();
  // Al cerrar el editor con Escape, Enter o Listo el campo desaparece y el foco cae al documento: vuelve a
  // la tarjeta. Si el cierre vino de abrir otra tarjeta o de un arrastre, el foco ya está en otro sitio.
  const cuerpo = useRef<HTMLButtonElement>(null);
  const estabaAbierta = useRef(abierto);
  useEffect(() => {
    const perdido = document.activeElement === null || document.activeElement === document.body;
    if (estabaAbierta.current && !abierto && perdido) cuerpo.current?.focus();
    estabaAbierta.current = abierto;
  }, [abierto]);
  return (
    <li ref={setNodeRef} data-qa-geometry-member className={`rec-tel-st-tarjeta${isDragging ? " is-arrastrando" : ""}${abierto ? " is-abierta" : ""}`}>
      <AsaDeArrastre
        ref={setActivatorNodeRef}
        aria-label={`Mover ${status.status} a otra clase`}
        title="Se arrastra a otra clase"
        {...attributes}
        {...listeners}
      />
      {abierto ? (
        <EdicionDeStatus
          status={status}
          rechazado={rechazado}
          causa={rechazado === null ? "" : causa}
          onCerrar={() => onAbrir(null)}
          onDescartar={() => onDescartar(status.codigo)}
          onClase={onClase}
          onDefinir={onDefinir}
        />
      ) : (
        <button
          ref={cuerpo}
          type="button"
          className="rec-tel-st-cuerpo"
          aria-label={`${status.orden}. ${status.status}, editar clase y definición`}
          aria-describedby={idDefinicion}
          onClick={() => onAbrir(status.codigo)}
        >
          <span className="rec-tel-st-nombre"><span className="rec-tel-st-num">{status.orden}</span>{status.status}</span>
          {rechazado !== null ? (
            <span id={idDefinicion} className="rec-tel-st-definicion is-sin-guardar">
              <span className="rec-tel-st-sin-guardar">Sin guardar</span> {rechazado}
            </span>
          ) : (
            <span id={idDefinicion} className={`rec-tel-st-definicion${status.definicion ? "" : " is-vacia pulso-sr-only"}`}>{status.definicion || "Sin definición"}</span>
          )}
        </button>
      )}
    </li>
  );
}

type PropsEdicion = {
  status: StatusEnColumna;
  rechazado: string | null;
  causa: string;
  onCerrar: () => void;
  onDescartar: () => void;
  onClase: (codigo: string, clase: ClaseDeStatus) => void;
  onDefinir: (codigo: string, texto: string) => ResultadoDeDefinicion;
};

function EdicionDeStatus({ status, rechazado, causa, onCerrar, onDescartar, onClase, onDefinir }: PropsEdicion) {
  const [borrador, setBorrador] = useState(rechazado ?? status.definicion);
  // Escape cierra sin guardar: el blur que llega al desmontar el campo no debe guardar lo descartado.
  const descartado = useRef(false);
  const idAviso = useId();
  const idCausa = useId();
  const aviso = avisoDeDefinicion(borrador);
  const largo = borrador.trim().length;

  const confirmar = (cerrar: boolean) => {
    if (descartado.current || aviso) return;
    const r = onDefinir(status.codigo, borrador);
    if (cerrar && typeof r === "string") onCerrar();
  };

  const alTeclear = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      descartado.current = true;
      onDescartar();
      onCerrar();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      confirmar(true);
    }
  };

  return (
    <div className="rec-tel-st-edicion">
      <span className="rec-tel-st-nombre"><span className="rec-tel-st-num">{status.orden}</span>{status.status}</span>
      <PulsoTextarea
        size="sm"
        lineas={2}
        lineasMaximas={5}
        className="rec-tel-st-campo"
        aria-label={`Definición de ${status.status}`}
        aria-describedby={rechazado !== null ? `${idAviso} ${idCausa}` : idAviso}
        placeholder="Sin definición"
        invalid={Boolean(aviso)}
        value={borrador}
        autoFocus
        onChange={(e) => setBorrador(e.target.value)}
        onKeyDown={alTeclear}
        onBlur={() => confirmar(false)}
      />
      <span id={idAviso} className={`rec-tel-st-contador${aviso ? " is-excedido" : ""}`}>
        {aviso ?? `${formatoConteo(largo)} de ${DEFINICION_DE_STATUS_MAX}`}
      </span>
      {/* El aviso visible cambia con cada tecla; el lector de pantalla oye solo el cruce del límite. */}
      <span className="pulso-sr-only" aria-live="polite">
        {aviso ? `La definición pasa de ${DEFINICION_DE_STATUS_MAX} caracteres.` : ""}
      </span>
      {rechazado !== null ? <p id={idCausa} className="rec-tel-st-causa" role="alert">{causa ? `No se guardó. ${causa}` : "No se guardó."}</p> : null}
      <PulsoSelect
        size="sm"
        ariaLabel={`Clase de ${status.status}`}
        value={status.clase}
        options={OPCIONES_DE_CLASE}
        onValueChange={(v) => onClase(status.codigo, v as ClaseDeStatus)}
      />
      <PulsoButton variant="primary" size="sm" disabled={Boolean(aviso)} onClick={() => confirmar(true)}>Listo</PulsoButton>
    </div>
  );
}
