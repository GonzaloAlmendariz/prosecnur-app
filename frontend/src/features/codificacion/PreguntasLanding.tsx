// Codificación, Preguntas (etapa P3a del rediseño de Procesamiento).
//
// Una lista de unidades a todo el ancho (un par enlazado o una pregunta suelta) y, a la derecha, el
// inspector de la unidad seleccionada. Este archivo solo compone: las piezas, el modelo y la hoja viven
// en `preguntas/`. Emparejar se hace arrastrando una suelta sobre otra o con "Emparejar con" del inspector.

import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useDestinoDelSoltado } from "./destinoDelSoltado";
import type { PreguntaAbierta } from "../../api/codificacion";
import { Alert } from "../../components/Alert";
import { PulsoButton } from "../../components/PulsoButton";
import { useAlternaAlCambiar } from "../../components/useAlternaAlCambiar";
import "../../components/cambio-de-seleccion.css";
import { ErrorBlock } from "../../components/States";
import { Switch } from "../../components/Switch";
import { decisionDePregunta } from "./decisionCodificacion";
import { GruposTrasDesemparejar } from "./GruposTrasDesemparejar";
import { PairingDialog } from "./PairingDialog";
import { RelationDialog } from "./RelationDialog";
import { anunciosDeArrastre, colisionDePreguntas, ESTILO_DE_LA_CAPA_DEL_FANTASMA, fantasmaJuntoAlCursor, instruccionesDeArrastre, rectDelDestinoValido } from "./preguntas/arrastre";
import { BarraPreguntas } from "./preguntas/BarraPreguntas";
import { CargaPreguntas } from "./preguntas/CargaPreguntas";
import { DecisionNoCodificar } from "./preguntas/DecisionNoCodificar";
import { FantasmaArrastre } from "./preguntas/FantasmaArrastre";
import { DetalleUnidad } from "./preguntas/DetalleUnidad";
import { ListaUnidades } from "./preguntas/ListaUnidades";
import { admiteIncluir, contarFiltros, filtroVigente, seccionesVisibles, selectorDeEmparejar, type Unidad } from "./preguntas/modeloUnidades";
import { MesaDePestana } from "../../components/procesamiento/MesaDePestana";
import { PanelDeMesa } from "../../components/procesamiento/PanelDeMesa";
import { List } from "../../vendor/lucide-react";
import { CabeceraDePreguntas } from "./preguntas/CabeceraDePreguntas";
import { useCargarAvances } from "./avanceStore";
import { SelectorDePareja } from "./preguntas/SelectorDePareja";
import { usePreguntasCodificacion } from "./preguntas/usePreguntasCodificacion";
import { useVistaPreguntas } from "./preguntas/vistaPreguntasStore";
import { useVentanaAngosta } from "./preguntas/useVentanaAngosta";
import { useSeleccionVisible } from "./preguntas/useSeleccionVisible";
import "./preguntas/preguntas.css";

export { defaultModoSoForQuickAdopt, modoSoOptionsForDisplay } from "./preguntas/modeloUnidades";

export function PreguntasLanding({ baseActual }: { baseActual?: ReactNode } = {}) {
  const mesa = usePreguntasCodificacion();
  // El avance de cada pregunta, leído de sus respuestas: el mismo que ven Codificar y Aplicar.
  useCargarAvances(mesa.preguntas);
  const { filtro: filtroElegido, consulta, seleccion, elegirFiltro, buscar, seleccionar } = useVistaPreguntas();
  const [levantadaId, setLevantadaId] = useState<string | null>(null);

  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const destinoDelSoltado = useDestinoDelSoltado();

  const { unidades } = mesa;
  const conteos = useMemo(() => contarFiltros(unidades), [unidades]);
  // Una base sin ninguna unidad con texto se muestra en "Todas" en vez de abrir en un vacío.
  const filtro = filtroVigente(filtroElegido, conteos);
  const secciones = useMemo(() => seccionesVisibles(unidades, filtro, consulta), [unidades, filtro, consulta]);
  const seleccionada = useMemo(() => unidades.find((u) => u.id === seleccion) ?? null, [unidades, seleccion]);
  const levantada = useMemo(() => unidades.find((u) => u.id === levantadaId) ?? null, [unidades, levantadaId]);
  const angosta = useVentanaAngosta();
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const cargadas = mesa.preguntas !== null;
  useSeleccionVisible({ cargadas, filtro, consulta, unidades, secciones, seleccion, seleccionar });

  // Al cambiar el filtro (no al teclear en el buscador) la lista funde su cuerpo sin remontarse: el contenedor que se
  // desplaza es el mismo y vuelve arriba, como cuando se remontaba.
  const cambioDeFiltro = useAlternaAlCambiar(filtro);
  const cuerpoDeLista = useRef<HTMLDivElement>(null);
  const filtroPrevio = useRef(filtro);
  useLayoutEffect(() => {
    if (filtroPrevio.current === filtro) return;
    filtroPrevio.current = filtro;
    const desplazable = cuerpoDeLista.current?.querySelector<HTMLElement>(".pulso-preg-unidades");
    if (desplazable) desplazable.scrollTop = 0;
  }, [filtro]);

  const cabecera = <CabeceraDePreguntas unidades={unidades} cargadas={mesa.preguntas !== null} baseActual={baseActual} />;

  if (mesa.errorDeCarga) {
    return (
      <MesaDePestana grupo="codificacion/preguntas" columnas={2} cabecera={cabecera}>
        <div className="pulso-preg-ancho">
          <PanelDeMesa zona="lista" titulo="Preguntas del formulario" icono={<List size={15} />}>
            <ErrorBlock label="No se pudieron cargar las preguntas" detail={mesa.errorDeCarga} queda="Las decisiones guardadas siguen como estaban" />
          </PanelDeMesa>
        </div>
      </MesaDePestana>
    );
  }
  if (!mesa.preguntas) {
    return (
      <MesaDePestana grupo="codificacion/preguntas" columnas={2} cabecera={cabecera}>
        <div className="pulso-preg-ancho">
          <CargaPreguntas />
        </div>
      </MesaDePestana>
    );
  }
  const visibles = secciones.reduce((suma, seccion) => suma + seccion.unidades.length, 0);

  function alLevantar(evento: DragStartEvent) {
    setLevantadaId(String(evento.active.id));
  }

  function alSoltar(evento: DragEndEvent) {
    setLevantadaId(null);
    // El diálogo que abre el soltado espera a que llegue el fantasma: si no, tapaba el aterrizaje (destinoDelSoltado.ts).
    const [origen, destino] = [String(evento.active.id), evento.over ? String(evento.over.id) : null];
    destinoDelSoltado.recordar(rectDelDestinoValido(unidades, levantada, evento.over), destino ? () => mesa.soltar(origen, destino) : undefined);
  }

  /** Con ventana angosta, elegir una fila (clic o Intro, no las flechas) abre su detalle en el lateral. */
  function alElegirFila(evento: MouseEvent<HTMLDivElement>) {
    if (angosta && (evento.target as HTMLElement).closest("[data-fila-boton]")) setDetalleAbierto(true);
  }

  /** Sin arrastrar: una cerrada elige su columna de texto; cualquier otra, la pregunta con la que va. */
  function emparejar(unidad: Unidad) {
    if (selectorDeEmparejar(unidad) === "columna") mesa.abrirEmparejar(unidad.principal);
    else mesa.abrirBuscarPareja(unidad.principal);
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={colisionDePreguntas}
      accessibility={{ announcements: anunciosDeArrastre, screenReaderInstructions: instruccionesDeArrastre }}
      onDragStart={alLevantar}
      onDragEnd={alSoltar}
      onDragCancel={() => { destinoDelSoltado.recordar(null); setLevantadaId(null); }}
    >
      <div className="pulso-preg" data-audit-ready="codificacion-organizar" data-angosta={angosta ? "" : undefined} data-arrastrando={levantada ? "" : undefined}>
        {mesa.errorDeAccion ? (
          <div role="alert">
            <Alert
              kind="error"
              acciones={<PulsoButton variant="ghost" size="sm" onClick={mesa.descartarError}>Cerrar</PulsoButton>}
            >
              {mesa.errorDeAccion}
            </Alert>
          </div>
        ) : null}

        <GruposTrasDesemparejar pendiente={mesa.gruposPendientes} onListo={mesa.resolverGrupos} />

        <MesaDePestana grupo="codificacion/preguntas" columnas={2} cabecera={cabecera}>
          <PanelDeMesa
            zona="lista"
            titulo="Preguntas del formulario"
            icono={<List size={15} />}
            conteo={visibles}
            etiquetaCuerpo="Preguntas del formulario"
          >
            <BarraPreguntas filtro={filtro} conteos={conteos} consulta={consulta} onFiltro={elegirFiltro} onBuscar={buscar} />
            {/* Al cambiar de filtro el cuerpo de la lista hace un fundido corto (H30), sin remontarse. */}
            <div ref={cuerpoDeLista} className="pulso-preg-fundido" data-cambio={cambioDeFiltro ?? undefined} data-clic-delegado="observa el clic del botón de cada fila para abrir el detalle en pantallas angostas" onClick={alElegirFila}>
              <ListaUnidades
                secciones={secciones}
                hayUnidades={unidades.length > 0}
                buscando={consulta.trim() !== ""}
                seleccion={seleccion}
                ocupada={mesa.ocupada}
                recienUnida={mesa.recienUnida}
                levantada={levantada}
                onSeleccionar={seleccionar}
                onEmparejar={emparejar}
                onVerTodas={() => {
                  elegirFiltro("todas");
                  buscar("");
                }}
              />
            </div>
          </PanelDeMesa>

          <DetalleUnidad
            angosta={angosta}
            abierto={detalleAbierto}
            onCerrar={() => setDetalleAbierto(false)}
            unidad={seleccionada}
            ocupada={seleccionada !== null && mesa.ocupada === seleccionada.id}
            incluir={
              seleccionada && admiteIncluir(seleccionada) ? (
                <IncluirEnCodificacion
                  p={seleccionada.principal}
                  busy={mesa.ocupada === seleccionada.id}
                  onIncluir={mesa.incluir}
                  onNoCategorizar={mesa.noCategorizar}
                />
              ) : null
            }
            onEmparejar={emparejar}
            onCambiar={(unidad) => mesa.abrirEmparejar(unidad.principal)}
            onDesemparejar={mesa.desemparejar}
            onElegirModo={mesa.elegirModo}
            onElegirOtros={mesa.elegirOpcionOtros}
            // Registra la decisión sobre una pregunta que puede no estar incluida (el motor lo admite); se
            // revierte con "Volver a pendiente" de IncluirEnCodificacion.
            onNoCodificar={(unidad, motivo) => mesa.noCategorizar(unidad.principal.parent, motivo)}
          />
        </MesaDePestana>

        <div aria-live="polite" aria-atomic="true" className="pulso-sr-only">{mesa.anuncio}</div>

        {mesa.emparejando ? (
          <PairingDialog
            pregunta={mesa.emparejando}
            onConfirm={mesa.confirmarEmparejamiento}
            onCancel={() => mesa.abrirEmparejar(null)}
          />
        ) : null}

        {mesa.relacion ? (
          <RelationDialog
            source={mesa.relacion.source}
            target={mesa.relacion.target}
            onConfirm={mesa.confirmarRelacion}
            onCancel={mesa.cerrarRelacion}
          />
        ) : null}

        {mesa.buscandoPareja ? (
          <SelectorDePareja
            origen={mesa.buscandoPareja}
            candidatas={mesa.candidatos}
            onCancelar={() => mesa.abrirBuscarPareja(null)}
            onElegir={mesa.elegirPareja}
          />
        ) : null}
      </div>

      {/* El fantasma se porta a document.body: un ancestro con transform (la animación de entrada de la
          ruta) haría de bloque contenedor de su position: fixed y lo separaría del cursor. El portal
          conserva el contexto del arrastre. */}
      {createPortal(
        <DragOverlay dropAnimation={destinoDelSoltado.animacion} modifiers={[fantasmaJuntoAlCursor]} style={ESTILO_DE_LA_CAPA_DEL_FANTASMA}>
          {levantada ? <FantasmaArrastre pregunta={levantada.principal} /> : null}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}

/**
 * "Incluir en codificación" queda puesto en la pregunta: interruptor, no casilla, y el rótulo no cambia
 * con el estado. Una pareja entra siempre, así que su interruptor va encendido y fijo. Debajo va la
 * decisión de no codificarla (ADR 0078), que no es lo mismo: queda registrada con su motivo y no borra
 * la intención, mientras que apagar el interruptor la saca de la codificación sin dejar rastro.
 */
export function IncluirEnCodificacion({ p, busy, onIncluir, onNoCategorizar }: {
  p: PreguntaAbierta;
  busy: boolean;
  onIncluir: (parent: string, marcada: boolean) => void;
  onNoCategorizar: (parent: string, motivo: string, revertir?: boolean) => void;
}) {
  const fija = p.marcada_auto;
  const incluida = fija || p.marcada;
  const decision = decisionDePregunta(p);
  const noSeCodifica = (
    <DecisionNoCodificar
      key={p.parent}
      decision={decision}
      motivo={p.no_categorizar?.motivo}
      busy={busy}
      onRegistrar={(motivo) => onNoCategorizar(p.parent, motivo)}
      onRevertir={() => onNoCategorizar(p.parent, "", true)}
    />
  );
  // Con la decisión de no codificarla ya registrada, el interruptor encendido la contradiría: no se muestra.
  if (decision === "no_categorizar") return <div className="pulso-preg-incluir">{noSeCodifica}</div>;
  return (
    <div className="pulso-preg-incluir">
      <label className="pulso-preg-incluir-fila" data-incluida={incluida ? "" : undefined}>
        <Switch
          className="pulso-codificacion-switch"
          checked={incluida}
          disabled={busy || fija}
          onToggle={() => onIncluir(p.parent, !p.marcada)}
          ariaLabel={`Incluir ${p.parent} en el flujo de codificación`}
        />
        Incluir en codificación
      </label>
      {fija ? <p className="pulso-preg-insp-ayuda">Se incluye mientras esté emparejada.</p> : null}
      {incluida ? noSeCodifica : null}
    </div>
  );
}
