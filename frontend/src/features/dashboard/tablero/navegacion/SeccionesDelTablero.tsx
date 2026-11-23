import { SectionPillbar } from "../../../../components/SectionPillbar";
import { SECCION_DASHBOARD_ANTERIOR } from "../../../../lib/navegacion/catalogos/dashboard";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { hrefDeSeccion } from "./hrefDeSeccion";

/**
 * Las secciones del módulo en la barra: "Tablero anterior" y las cuatro del tablero
 * nuevo (decisión C1). Sale del manifiesto (`lib/modules.ts`), así que el orden y
 * los rótulos son los del registro. Ir a otra sección descarta lo que solo vale en
 * la de partida (Vista previa, filtro, foco, pestaña y panel: `hrefDeSeccion`), y
 * volver a Diseño abre la última página que se vio. Volver al tablero anterior
 * nombra su sección (`?seccion=dashboard`): la ruta limpia es la entrada del módulo y,
 * con el tablero nuevo armado, aterriza en Diseño (`aterrizaje.ts`).
 *
 * Es un componente aparte para que la barra del Dashboard actual también pueda
 * mostrarlo y desde ahí se llegue a las secciones nuevas.
 */
export function SeccionesDelTablero() {
  const { seccion, secciones, hrefDe } = useSeccion("dashboard");
  const ultimaPagina = useSeleccionStore((s) => s.ultimaPagina);
  return (
    <SectionPillbar
      modulo="dashboard"
      ariaLabel="Secciones del Dashboard"
      seccionActiva={seccion}
      items={secciones.map((s) => ({
        id: s.id,
        label: s.label,
        href: s.id === SECCION_DASHBOARD_ANTERIOR ? `${s.to}?seccion=${s.id}` : hrefDeSeccion(hrefDe("seccion", s.id), s.id, ultimaPagina),
      }))}
    />
  );
}
