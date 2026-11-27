import { SectionPillbar } from "../../../../components/SectionPillbar";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { hrefDeSeccion } from "./hrefDeSeccion";

/**
 * Las secciones del tablero en la barra. Sale del manifiesto (`lib/modules.ts`), así que el orden y los
 * rótulos son los del registro. Ir a otra sección descarta lo que solo vale en la de partida (Vista previa,
 * filtro, foco, pestaña y panel: `hrefDeSeccion`), y volver a Diseño abre la última página que se vio.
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
        href: hrefDeSeccion(hrefDe("seccion", s.id), s.id, ultimaPagina),
      }))}
    />
  );
}
