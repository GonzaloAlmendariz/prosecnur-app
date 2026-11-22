import type { ReactNode } from "react";

import { ModuleCommandBar, type ChromeAction } from "../../../components/ModuleCommandBar";
import type { ModuleCommandBarElement } from "../../../components/PageFrame";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { IconDashboard } from "../../../lib/icons";
import { nombreDeAtajo } from "../../../lib/teclado";
import { Check, CircleAlert, Clock, PanelLeft, Redo2, RefreshCw, TriangleAlert, Undo2, type LucideIcon } from "../../../vendor/lucide-react";
import type { EstadoDeGuardado } from "./estado/useTableroStore";
import { SeccionesDelTablero } from "./navegacion/SeccionesDelTablero";
import { TituloDelTablero } from "./navegacion/TituloDelTablero";

/**
 * Estado del tablero en la sesión del proyecto (QA de E2, M3). No dice "guardado": eso lo dice el chip del
 * proyecto sobre el archivo .pulso, y las dos cosas pueden diferir (un cambio aplicado al tablero sigue sin
 * guardarse en el archivo hasta que se guarda el proyecto).
 */
export const ESTADO_DEL_TABLERO: Record<EstadoDeGuardado, { texto: string; icono: LucideIcon }> = {
  guardado: { texto: "Cambios aplicados", icono: Check },
  pendiente: { texto: "Cambios sin aplicar", icono: Clock },
  guardando: { texto: "Aplicando cambios", icono: RefreshCw },
  conflicto: { texto: "El tablero cambió", icono: TriangleAlert },
  error: { texto: "No se pudieron aplicar los cambios", icono: CircleAlert },
};

export type BarraDelModuloProps = {
  /**
   * Título del tablero (`identidad.titulo`, el nombre del estudio que pone la plantilla), o `null` si todavía
   * no hay tablero. `""`: sin título; la barra dice "Tablero sin título" y deja escribirlo.
   */
  titulo: string | null;
  estadoDeGuardado: EstadoDeGuardado;
  /** Diseño con un tablero que tiene páginas: ofrece la biblioteca y la Vista previa. */
  enDiseno: boolean;
  /** Deshacer y rehacer a la vista (Diseño y Datos, que editan el documento). */
  conHistorial: boolean;
  vistaPrevia: boolean;
  onVistaPrevia: (previa: boolean) => void;
  onGuardarDeNuevo: () => void;
  onTitulo: (titulo: string) => void;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  onDeshacer: () => void;
  onRehacer: () => void;
  bibliotecaAbierta: boolean;
  onBiblioteca: () => void;
  /** Herramientas de otra sección que Diseño (Presentar, en Recorridos). */
  herramientasPropias?: ReactNode;
  /** En Diseño, antes de la Vista previa: "Grabar paso" (Recorridos, E7). */
  herramientasDeDiseno?: ReactNode;
};

/**
 * Barra del tablero nuevo, como en el prototipo aprobado (capturas `22-v15-maq-lienzo-*` y
 * `22-v18-lec-hab-armado-pdm`): el documento a la izquierda con su título editable, su estado de guardado,
 * deshacer y rehacer; las secciones al centro, con la píldora del kit (`SectionPillbar`), como en los demás
 * módulos; y a la derecha las herramientas con un mismo acabado: Biblioteca y Grabar paso como botones
 * secundarios y, tras un filete, el interruptor de Vista previa. Es una función
 * que devuelve la `ModuleCommandBar` (y no un componente que la envuelve) porque `PageFrame` solo acepta esa
 * banda en su `chrome`.
 */
export function barraDelModulo(props: BarraDelModuloProps): ModuleCommandBarElement {
  const estado = ESTADO_DEL_TABLERO[props.estadoDeGuardado];
  const Icono = estado.icono;
  const editando = props.enDiseno && !props.vistaPrevia;
  const acciones: ChromeAction[] = props.estadoDeGuardado === "error"
    ? [{ id: "guardar-de-nuevo", label: "Aplicar de nuevo", icon: RefreshCw, rank: 1, kind: "secondary", onSelect: props.onGuardarDeNuevo }]
    : [];
  return (
    <ModuleCommandBar
      modulo="dashboard"
      ariaLabel="Tablero"
      className="tablero-barra"
      contexto={(
        <div className="tablero-barra-documento">
          <span className="tablero-barra-icono" aria-hidden="true">
            <IconDashboard size={18} />
          </span>
          <span className="tablero-barra-textos">
            {props.titulo === null ? (
              <span className="tablero-barra-titulo">Nuevo tablero</span>
            ) : (
              <TituloDelTablero titulo={props.titulo} editable={props.enDiseno} alGuardar={props.onTitulo} />
            )}
            {props.titulo !== null ? (
              <span className="tablero-barra-guardado" data-estado={props.estadoDeGuardado} role="status" aria-live="polite">
                <Icono size={13} aria-hidden="true" />
                {estado.texto}
              </span>
            ) : null}
          </span>
          {props.conHistorial ? (
            <span className="tablero-barra-historial" role="group" aria-label="Historial">
              <PulsoButton
                variant="icon"
                size="sm"
                aria-label="Deshacer"
                ayuda="Deshacer"
                atajo={nombreDeAtajo("Z")}
                disabled={!props.puedeDeshacer}
                onClick={props.onDeshacer}
              >
                <Undo2 size={16} aria-hidden="true" />
              </PulsoButton>
              <PulsoButton
                variant="icon"
                size="sm"
                aria-label="Rehacer"
                ayuda="Rehacer"
                atajo={nombreDeAtajo("⇧Z")}
                disabled={!props.puedeRehacer}
                onClick={props.onRehacer}
              >
                <Redo2 size={16} aria-hidden="true" />
              </PulsoButton>
            </span>
          ) : null}
        </div>
      )}
      secciones={<SeccionesDelTablero />}
      herramientas={props.enDiseno ? (
        <span className="tablero-barra-herramientas">
          {editando ? (
            <PulsoButton
              variant="secondary"
              size="sm"
              className="tablero-barra-herramienta tablero-barra-biblioteca"
              aria-label="Biblioteca"
              ayuda={props.bibliotecaAbierta ? "Cerrar la biblioteca" : "Abrir la biblioteca"}
              aria-pressed={props.bibliotecaAbierta}
              onClick={props.onBiblioteca}
            >
              <PanelLeft size={15} aria-hidden="true" />
              <span className="tablero-barra-rotulo">Biblioteca</span>
            </PulsoButton>
          ) : null}
          {props.herramientasDeDiseno}
          <span className="tablero-barra-separador" aria-hidden="true" />
          <PulsoSwitch
            size="sm"
            className="tablero-barra-vista-previa"
            label="Vista previa"
            checked={props.vistaPrevia}
            onCheckedChange={props.onVistaPrevia}
          />
        </span>
      ) : props.herramientasPropias ? (
        <span className="tablero-barra-herramientas">{props.herramientasPropias}</span>
      ) : undefined}
      acciones={acciones}
    />
  );
}
