import { ModuleCommandBar, type ChromeAction } from "../../../components/ModuleCommandBar";
import type { ModuleCommandBarElement } from "../../../components/PageFrame";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { IconDashboard } from "../../../lib/icons";
import { Check, CircleAlert, Clock, RefreshCw, TriangleAlert, type LucideIcon } from "../../../vendor/lucide-react";
import type { EstadoDeGuardado } from "./estado/useTableroStore";
import { SeccionesDelTablero } from "./navegacion/SeccionesDelTablero";

const GUARDADO: Record<EstadoDeGuardado, { texto: string; icono: LucideIcon }> = {
  guardado: { texto: "Guardado", icono: Check },
  pendiente: { texto: "Cambios sin guardar", icono: Clock },
  guardando: { texto: "Guardando", icono: RefreshCw },
  conflicto: { texto: "El tablero cambió", icono: TriangleAlert },
  error: { texto: "No se pudo guardar", icono: CircleAlert },
};

export type BarraDelModuloProps = {
  /**
   * Título del tablero (`identidad.titulo`, el nombre del estudio que pone la plantilla), o `null` si todavía
   * no hay tablero. `""`: el estudio no declara su nombre; la barra lo dice con un texto de vacío propio.
   */
  titulo: string | null;
  estadoDeGuardado: EstadoDeGuardado;
  /** Diseño con un tablero que tiene páginas: ofrece la Vista previa. */
  conVistaPrevia: boolean;
  vistaPrevia: boolean;
  onVistaPrevia: (previa: boolean) => void;
  onGuardarDeNuevo: () => void;
};

/**
 * Barra del tablero nuevo, como en el prototipo aprobado: el documento a la izquierda
 * con su estado de guardado, las secciones al centro y las acciones de la sección a
 * la derecha. Es una función que devuelve la `ModuleCommandBar` (y no un componente
 * que la envuelve) porque `PageFrame` solo acepta esa banda en su `chrome`.
 */
export function barraDelModulo(props: BarraDelModuloProps): ModuleCommandBarElement {
  const estado = GUARDADO[props.estadoDeGuardado];
  const Icono = estado.icono;
  const acciones: ChromeAction[] = props.estadoDeGuardado === "error"
    ? [{ id: "guardar-de-nuevo", label: "Guardar de nuevo", icon: RefreshCw, rank: 1, kind: "secondary", onSelect: props.onGuardarDeNuevo }]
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
            ) : props.titulo.trim() ? (
              <span className="tablero-barra-titulo">{props.titulo}</span>
            ) : (
              <span className="tablero-barra-titulo is-vacio">Sin nombre del estudio</span>
            )}
            {props.titulo !== null ? (
              <span className="tablero-barra-guardado" data-estado={props.estadoDeGuardado} role="status" aria-live="polite">
                <Icono size={13} aria-hidden="true" />
                {estado.texto}
              </span>
            ) : null}
          </span>
        </div>
      )}
      secciones={<SeccionesDelTablero />}
      herramientas={props.conVistaPrevia ? (
        <PulsoSwitch
          className="tablero-barra-vista-previa"
          label="Vista previa"
          checked={props.vistaPrevia}
          onCheckedChange={props.onVistaPrevia}
        />
      ) : undefined}
      acciones={acciones}
    />
  );
}
