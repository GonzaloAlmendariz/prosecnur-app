import { useCallback, useRef } from "react";

/**
 * Alto real de la barra de herramientas y de la barra de reproducción del
 * panel del mapa, y dónde empieza el panel con la página sin desplazar, como
 * variables CSS del panel (`--mon-rgps-barra-alto`, `--mon-rgps-repro-alto`,
 * `--mon-rgps-panel-arriba`). En ventanas bajas el alto del mapa se calcula con
 * ellas: la barra de herramientas parte en dos filas a 1024 px y, con una
 * constante, la barra de reproducción quedaba bajo el borde de la ventana.
 *
 * Devuelve una ref de callback para el panel. El `ResizeObserver` mira el
 * panel (la barra de reproducción que aparece lo agranda) y cada barra que
 * encuentra: con el mapa calculado así, el panel conserva su alto cuando la
 * barra de herramientas parte en dos filas y sólo la barra lo delata.
 */
export function useAltosDelPanel(): (panel: HTMLElement | null) => void {
  const limpiar = useRef<(() => void) | null>(null);
  return useCallback((panel: HTMLElement | null) => {
    limpiar.current?.();
    limpiar.current = null;
    if (!panel) return;
    const fijar = (nombre: string, alto: number) => {
      const valor = `${Math.round(alto)}px`;
      if (panel.style.getPropertyValue(nombre) !== valor) panel.style.setProperty(nombre, valor);
    };
    let observador: ResizeObserver | null = null;
    const medir = () => {
      const barra = panel.querySelector<HTMLElement>(":scope > .mon-rgps-barra");
      const repro = panel.querySelector<HTMLElement>(":scope > .mon-rgps-repro");
      // Dónde empieza el panel con la página sin desplazar: la cabecera de la app y la del módulo, también medidas.
      const contenedor = contenedorConScroll(panel);
      fijar("--mon-rgps-panel-arriba", panel.getBoundingClientRect().top + (contenedor?.scrollTop ?? 0));
      fijar("--mon-rgps-barra-alto", barra?.offsetHeight ?? 0);
      fijar("--mon-rgps-repro-alto", repro?.offsetHeight ?? 0);
      for (const barraVista of [barra, repro]) if (barraVista) observador?.observe(barraVista);
    };
    if (typeof ResizeObserver === "undefined") {
      medir();
      return;
    }
    observador = new ResizeObserver(medir);
    observador.observe(panel);
    medir();
    const propio = observador;
    limpiar.current = () => propio.disconnect();
  }, []);
}

/** El primer ancestro que desplaza en vertical (el área de la pestaña); `null` si desplaza la ventana. */
function contenedorConScroll(nodo: HTMLElement): HTMLElement | null {
  for (let actual = nodo.parentElement; actual; actual = actual.parentElement) {
    const { overflowY } = getComputedStyle(actual);
    if ((overflowY === "auto" || overflowY === "scroll") && actual.scrollHeight > actual.clientHeight) return actual;
  }
  return null;
}
