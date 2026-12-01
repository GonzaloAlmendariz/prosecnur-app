// La barra de una campaña abierta (ADR 0155 §1, prototipo aprobado `vCampana`): la misma para aulas,
// territorial, telefónica y supervisión.
//
// Es la barra de módulo de la app (`ModuleCommandBar`), no un chrome propio:
// - a la izquierda, las migas (volver a Campañas, tipo, nombre y menú) y el chip de origen con su cifra;
// - al centro, las secciones (`SectionPillbar`, navegación de ruta con `aria-current`), que arma el shell;
// - a la derecha, el estado de lo que se entrega a Monitoreo y "Actualizar".
//
// Es una fila. Solo si no cabe (las secciones tendrían que desplazarse o la barra se saldría de su caja)
// las secciones bajan a una segunda fila a todo el ancho, como `ajustaBarra` en el prototipo. La medida
// se toma siempre sobre la barra en una fila y el cambio se aplica al cuadro siguiente: así no oscila ni
// dispara el aviso de bucle del ResizeObserver.

import { useCallback, useLayoutEffect, useRef, type ReactNode } from "react";

import { ModuleCommandBar, type ChromeStatusChip } from "../../../components/ModuleCommandBar";
import { RefreshCw } from "../../../vendor/lucide-react";
import { useDensidadDelChrome } from "../useDensidadDelChrome";
import { ChipDeEntrada, type ChipDeEntradaProps } from "./ChipDeEntrada";
import { necesitaDosFilas, type MedidaDeCaja } from "./filasDeLaBarra";
import "./barraDeCampana.css";

export type BarraDeCampanaProps = {
  /** Volver a la lista, tipo, nombre y menú de la campaña (`CabeceraDeCampana`, la arma MaterialCampoShell). */
  cabecera?: ReactNode;
  /** De dónde entra la campaña y su cifra. Sin origen conocido, no se pinta. */
  origen?: ChipDeEntradaProps | null;
  /**
   * Las secciones del tipo de campaña: un `<SectionPillbar modulo="material-campo">` con su dirección
   * canónica. Lo arma cada shell porque cada tipo marca de forma distinta lo que falta (pendientes,
   * lista, rótulos por variante).
   */
  secciones: ReactNode;
  /** Lo que Monitoreo lee de esta campaña. Vacío: la barra no reserva su sitio. */
  estado?: readonly ChromeStatusChip[];
  onActualizar: () => void;
  actualizando?: boolean;
  /** Nombre de la barra (toolbar) para el lector de pantalla. */
  ariaLabel: string;
};

function medida(el: Element | null): MedidaDeCaja | null {
  return el ? { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth } : null;
}

/** Decide las filas de la barra midiendo su versión de una fila. Devuelve si quedó en dos. */
function ajustarFilas(nodo: HTMLElement): boolean {
  const barra = nodo.querySelector(".pulso-module-command-bar");
  if (!barra) return false;
  nodo.removeAttribute("data-filas");
  const dos = necesitaDosFilas({
    barra: { scrollWidth: barra.scrollWidth, clientWidth: barra.clientWidth },
    secciones: medida(barra.querySelector(".pulso-phase-pillbar")),
    contexto: medida(barra.querySelector('[data-zone="contexto"]')),
    acciones: medida(barra.querySelector('[data-zone="acciones"]')),
  });
  nodo.setAttribute("data-filas", dos ? "2" : "1");
  return dos;
}

export function BarraDeCampana({
  cabecera = null,
  origen = null,
  secciones,
  estado = [],
  onActualizar,
  actualizando = false,
  ariaLabel,
}: BarraDeCampanaProps) {
  const densidad = useDensidadDelChrome();
  const ref = useRef<HTMLDivElement | null>(null);
  const cuadro = useRef(0);

  const pedirAjuste = useCallback(() => {
    if (cuadro.current || typeof requestAnimationFrame === "undefined") return;
    cuadro.current = requestAnimationFrame(() => {
      cuadro.current = 0;
      if (ref.current) ajustarFilas(ref.current);
    });
  }, []);

  // Al cambiar el ancho (ventana, panel lateral) se vuelve a medir.
  useLayoutEffect(() => {
    const nodo = ref.current;
    if (!nodo) return undefined;
    ajustarFilas(nodo);
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(pedirAjuste);
    observador?.observe(nodo);
    return () => {
      observador?.disconnect();
      if (cuadro.current) cancelAnimationFrame(cuadro.current);
      cuadro.current = 0;
    };
  }, [pedirAjuste]);

  // Y al cambiar el contenido: llega la cifra del origen, cambia el estado o una sección suma pendientes.
  useLayoutEffect(() => { pedirAjuste(); });

  return (
    <div ref={ref} className="rec-barra-campana">
      <ModuleCommandBar
        densidad={densidad}
        modulo="material-campo"
        contexto={(
          <>
            {cabecera}
            {origen ? <ChipDeEntrada {...origen} /> : null}
          </>
        )}
        secciones={secciones}
        acciones={[{
          id: "refresh",
          label: "Actualizar",
          icon: RefreshCw,
          onSelect: onActualizar,
          kind: "ghost",
          rank: 2,
          busy: actualizando,
        }]}
        slotDeEstado
        estado={estado}
        ariaLabel={ariaLabel}
      />
    </div>
  );
}
