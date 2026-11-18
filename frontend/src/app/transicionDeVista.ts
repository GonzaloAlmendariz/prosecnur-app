import { flushSync } from "react-dom";

/**
 * Continuidad espacial en los dos cambios de vista menos frecuentes de la app
 * (contrato de movimiento F6, principio 1: se anima por frecuencia):
 *
 * - "abre-modulo": la tarjeta del Home se abre hasta ser la página del módulo;
 * - "vuelve-home": la página se recoge en su tarjeta al volver al Home;
 * - "cambia-modulo": la píldora activa del dock se desliza al módulo nuevo.
 *
 * Usa la View Transitions API del navegador. Sin soporte, con movimiento
 * reducido o con otra transición en curso, el cambio corre directo y todo queda
 * como antes. La navegación nunca se pierde por culpa de la animación.
 *
 * Las reglas visuales viven en `transiciones-de-vista.css`, que lee el tipo en
 * `html[data-transicion-vista]`.
 */
export type TipoDeTransicionDeVista = "abre-modulo" | "vuelve-home" | "cambia-modulo";

export interface OpcionesDeTransicionDeVista {
  /** Corre antes de capturar el estado viejo, con el tipo ya puesto: sirve para nombrar elementos de ese estado. */
  antes?: () => void;
  /** Corre con el DOM nuevo ya escrito y antes de capturarlo. */
  despues?: () => void;
}

/** Lo mínimo de `ViewTransition` que se usa aquí. */
interface TransicionEnCurso {
  finished: Promise<void>;
}

type IniciarTransicion = (actualizar: () => void) => TransicionEnCurso;

let enCurso = false;
const nombradosAMano = new Set<HTMLElement>();

/**
 * Da `view-transition-name` a un elemento solo durante la transición en curso.
 * Se limpia al terminar, junto con el tipo del documento.
 */
export function nombrarParaTransicion(elemento: HTMLElement | null | undefined, nombre: string): void {
  if (!elemento) return;
  elemento.style.setProperty("view-transition-name", nombre);
  nombradosAMano.add(elemento);
}

function limpiar(): void {
  delete document.documentElement.dataset.transicionVista;
  for (const elemento of nombradosAMano) {
    elemento.style.removeProperty("view-transition-name");
  }
  nombradosAMano.clear();
  enCurso = false;
}

function iniciadorDisponible(): IniciarTransicion | null {
  if (typeof document === "undefined") return null;
  const doc = document as Document & { startViewTransition?: unknown };
  if (typeof doc.startViewTransition !== "function") return null;
  const reducido = typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducido) return null;
  const iniciar = doc.startViewTransition as (this: Document, actualizar: () => void) => TransicionEnCurso;
  return (actualizar) => iniciar.call(document, actualizar);
}

/** Cambia el tipo mientras la transición sigue viva (p. ej. para separar el estado viejo del nuevo). */
export function cambiarTipoDeTransicion(tipo: string): void {
  if (!enCurso) return;
  document.documentElement.dataset.transicionVista = tipo;
}

export function conTransicionDeVista(
  tipo: TipoDeTransicionDeVista,
  cambio: () => void,
  opciones: OpcionesDeTransicionDeVista = {},
): void {
  const iniciar = enCurso ? null : iniciadorDisponible();
  if (!iniciar) {
    cambio();
    return;
  }

  enCurso = true;
  let cambioHecho = false;
  try {
    document.documentElement.dataset.transicionVista = tipo;
    opciones.antes?.();
    const transicion = iniciar(() => {
      flushSync(cambio);
      cambioHecho = true;
      opciones.despues?.();
    });
    // `finished` también rechaza si la transición se salta (p. ej. dos nombres
    // repetidos); el DOM ya cambió igual, así que solo se limpia.
    transicion.finished.catch(() => undefined).finally(limpiar);
  } catch {
    limpiar();
    if (!cambioHecho) cambio();
  }
}

/** Un clic que el navegador debe atender por su cuenta: pestaña nueva, ventana, descarga. */
export function esClicConModificador(evento: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return evento.defaultPrevented
    || evento.button !== 0
    // Cmd en macOS y Ctrl en Windows abren el enlace en otra pestaña: se tratan juntos.
    || evento.metaKey || evento.ctrlKey
    || evento.shiftKey
    || evento.altKey;
}
