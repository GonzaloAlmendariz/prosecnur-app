import type { ReactNode } from "react";

import { ModuleCommandBar, type ChromeAction } from "../../../components/ModuleCommandBar";
import type { ModuleCommandBarElement } from "../../../components/PageFrame";
import { PulsoButton } from "../../../components/PulsoButton";
import { IconDashboard } from "../../../lib/icons";
import { nombreDeAtajo } from "../../../lib/teclado";
import { Check, CircleAlert, LayoutGrid, PencilLine, Presentation, Redo2, RefreshCw, TriangleAlert, Undo2, type LucideIcon } from "../../../vendor/lucide-react";
import type { ClaveDelEstado, EstadoEnLaBarra } from "./navegacion/estadoDeGuardado";
import { SeccionesDelTablero } from "./navegacion/SeccionesDelTablero";
import { TituloDelTablero } from "./navegacion/TituloDelTablero";
import "./navegacion/barra.css";

const ICONO_DEL_ESTADO: Readonly<Record<ClaveDelEstado, LucideIcon>> = {
  guardado: Check,
  "sin-guardar": PencilLine,
  conflicto: TriangleAlert,
  error: CircleAlert,
};

export type BarraDelModuloProps = {
  /**
   * Título del tablero (`identidad.titulo`, el nombre del estudio que pone la plantilla), o `null` si todavía
   * no hay tablero. `""`: sin título; la barra dice "Tablero sin título" y deja escribirlo.
   */
  titulo: string | null;
  /** El único estado de guardado (`navegacion/estadoDeGuardado.ts`): el mismo que la ficha del proyecto. */
  estado: EstadoEnLaBarra;
  /** El título se escribe en sitio (Diseño con páginas). */
  tituloEditable: boolean;
  /** Deshacer y rehacer a la vista (Diseño, Datos y Recorridos, que editan el documento). */
  conHistorial: boolean;
  onReintentar: () => void;
  onTitulo: (titulo: string) => void;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  onDeshacer: () => void;
  onRehacer: () => void;
  /** Herramientas de la sección, a la izquierda del filete (Biblioteca o el ancho, y Grabar escena, en Diseño). */
  herramientas?: ReactNode;
  /**
   * El modo de la sección, en el extremo derecho (K1 y K3 de la auditoría del editor): "Vista previa" y "Presentar"
   * en Diseño, "Armar, Leer, Presentar" en Recorridos, "Publicar" en Publicación. "Presentar" queda en el mismo
   * sitio al pasar de Diseño a Recorridos.
   */
  modo?: ReactNode;
  /**
   * La identidad propia de una sección que no es el tablero (integración sin fusión, 2026-12-17): en Recorridos la
   * barra dice "Recorridos" con su ícono, en vez del título del tablero. Con `alAbrir`, el nombre lleva a su portada.
   */
  identidad?: { titulo: string; alAbrir?: () => void; ayuda?: string };
};

/**
 * Barra del tablero, una sola para todas las secciones (prototipo aprobado, capturas `22-v15-maq-lienzo-*` y
 * `22-v18-lec-hab-armado-pdm`; auditoría del editor, T7): el documento a la izquierda con su título editable, su
 * estado de guardado, deshacer y rehacer; las secciones al centro, con la píldora del kit (`SectionPillbar`), como en
 * los demás módulos; y a la derecha lo de la sección: sus herramientas, un filete y su modo. Es una función que
 * devuelve la `ModuleCommandBar` (y no un componente que la envuelve) porque `PageFrame` solo acepta esa banda en su
 * `chrome`.
 */
export function barraDelModulo(props: BarraDelModuloProps): ModuleCommandBarElement {
  const Icono = ICONO_DEL_ESTADO[props.estado.clave];
  const acciones: ChromeAction[] = props.estado.clave === "error"
    ? [{ id: "guardar-de-nuevo", label: "Reintentar", icon: RefreshCw, rank: 1, kind: "secondary", onSelect: props.onReintentar }]
    : [];
  const conAmbos = Boolean(props.herramientas) && Boolean(props.modo);
  return (
    <ModuleCommandBar
      modulo="dashboard"
      ariaLabel="Tablero"
      className="tablero-barra"
      contexto={(
        <div className="tablero-barra-documento">
          <span className="tablero-barra-icono" aria-hidden="true" data-seccion={props.identidad ? "propia" : undefined}>
            {props.identidad ? <Presentation size={18} /> : <IconDashboard size={18} />}
          </span>
          <span className="tablero-barra-textos">
            {props.identidad ? (
              props.identidad.alAbrir ? (
                <button
                  type="button"
                  className="tablero-barra-titulo is-editable tablero-barra-identidad"
                  aria-label={props.identidad.ayuda ? `${props.identidad.titulo}: ${props.identidad.ayuda}` : props.identidad.titulo}
                  title={props.identidad.ayuda}
                  onClick={props.identidad.alAbrir}
                >
                  <span className="tablero-barra-titulo-texto">{props.identidad.titulo}</span>
                  <LayoutGrid size={12} aria-hidden="true" className="tablero-barra-titulo-lapiz" />
                </button>
              ) : (
                <span className="tablero-barra-titulo">{props.identidad.titulo}</span>
              )
            ) : props.titulo === null ? (
              <span className="tablero-barra-titulo">Nuevo tablero</span>
            ) : (
              <TituloDelTablero titulo={props.titulo} editable={props.tituloEditable} alGuardar={props.onTitulo} />
            )}
            {props.titulo !== null ? (
              <span className="tablero-barra-guardado" data-estado={props.estado.clave} role="status" aria-live="polite">
                <Icono size={13} aria-hidden="true" />
                {props.estado.texto}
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
      herramientas={props.herramientas || props.modo ? (
        <span className="tablero-barra-herramientas">
          {props.herramientas}
          {conAmbos ? <span className="tablero-barra-separador" aria-hidden="true" /> : null}
          {props.modo ? <span className="tablero-barra-modo-de-seccion">{props.modo}</span> : null}
        </span>
      ) : undefined}
      acciones={acciones}
    />
  );
}
