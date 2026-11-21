import { SectionPillbar } from "../../../../components/SectionPillbar";
import { SECCION_DASHBOARD_ANTERIOR } from "../../../../lib/navegacion/catalogos/dashboard";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";

/**
 * Las secciones del módulo en la barra: "Tablero anterior" y las cuatro del tablero
 * nuevo (decisión C1). Sale del manifiesto (`lib/modules.ts`), así que el orden y
 * los rótulos son los del registro. Ir a otra sección conserva la Vista previa y el
 * filtro (params de alcance) y descarta pestaña y panel; volver al tablero anterior
 * abre su ruta limpia.
 *
 * Es un componente aparte para que la barra del Dashboard actual también pueda
 * mostrarlo y desde ahí se llegue a las secciones nuevas.
 */
export function SeccionesDelTablero() {
  const { seccion, secciones, hrefDe } = useSeccion("dashboard");
  return (
    <SectionPillbar
      modulo="dashboard"
      ariaLabel="Secciones del Dashboard"
      seccionActiva={seccion}
      items={secciones.map((s) => ({
        id: s.id,
        label: s.label,
        href: s.id === SECCION_DASHBOARD_ANTERIOR ? s.to : hrefDe("seccion", s.id),
      }))}
    />
  );
}
