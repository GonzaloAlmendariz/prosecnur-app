/**
 * **Modales propios con la conducta del diálogo del kit** (movimiento W13).
 *
 * El `Dialog` del kit nace del control que lo abrió y, al cerrar, sale con animación. Los modales que no lo usan
 * (diálogos nativos, portales a mano) comparten aquí las dos mitades de esa conducta:
 *
 * - **Entrada**: `useModalPropio` escribe el origen con `seguirOrigenDeApertura` (el mismo del kit) y el CSS de
 *   `salida-de-modal.css` escala desde ese punto.
 * - **Salida**: quien los monta suele desmontarlos de golpe (`abierto && <X/>`), así que al desmontarse dejan un
 *   "fantasma" inerte, copia del último estado, que hace la animación de salida y se retira solo. Quien sí controla su
 *   propio montaje (un panel por dirección) usa `useSalidaRetenida`, el mismo patrón de `FichaDelEstudioHost`.
 *
 * Solo `transform` y `opacity`; con movimiento reducido no hay fantasma ni retención.
 */
import { useCallback, useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { instalarOrigenDeApertura, seguirOrigenDeApertura } from "./origenDeApertura";
import "./salida-de-modal.css";

// El origen se recuerda desde la última interacción: la escucha ya debe estar puesta cuando alguien abre el modal.
instalarOrigenDeApertura();

/** Tope de la salida: el kit sale en menos de 220 ms; pasado este plazo se retira aunque no corra la animación. */
export const SALIDA_MODAL_RESPALDO_MS = 400;

/**
 * `fondo`: el modal es un velo que contiene al panel (el velo se copia entero).
 * `dialogo`: el modal es un `<dialog>` nativo en la capa superior; el fantasma es un velo nuevo con una copia del
 * panel, porque una copia del `<dialog>` no pasaría a la capa superior.
 */
export type FormaDeFantasma = "fondo" | "dialogo";

function sinMovimiento(vista: Window | null): boolean {
  return Boolean(vista?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/** Las copias no conservan lo tecleado: se pasa a atributo para que la salida se vea igual que el cierre. */
function copiarCampos(origen: HTMLElement, copia: HTMLElement) {
  const de = origen.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
  const a = copia.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
  de.forEach((campo, indice) => {
    const gemelo = a[indice];
    if (!gemelo) return;
    if (campo instanceof HTMLTextAreaElement) {
      gemelo.textContent = campo.value;
    } else if (campo instanceof HTMLInputElement) {
      if (campo.type === "checkbox" || campo.type === "radio") {
        if (campo.checked) gemelo.setAttribute("checked", "");
        else gemelo.removeAttribute("checked");
      } else {
        gemelo.setAttribute("value", campo.value);
      }
    }
  });
}

/**
 * Deja la copia sin identidad (ni id, ni rol, ni dirección de panel) y sin interacción. La raíz NO es inerte: un nodo
 * inerte no recibe el puntero y el clic caería en el control de debajo; así el velo absorbe los clics de la salida.
 * Lo inerte son sus hijos directos: ni el foco programático ni el tabulador entran, y un clic sobre ellos cae en el velo.
 */
function volverInerte(copia: HTMLElement) {
  const nodos = [copia, ...Array.from(copia.querySelectorAll<HTMLElement>("*"))];
  for (const nodo of nodos) {
    nodo.removeAttribute("id");
    nodo.removeAttribute("role");
    nodo.removeAttribute("aria-labelledby");
    nodo.removeAttribute("aria-label");
    nodo.removeAttribute("data-pulso-panel");
    nodo.removeAttribute("data-qa-geometry-group");
    nodo.removeAttribute("autofocus");
  }
  copia.removeAttribute("tabindex");
  copia.removeAttribute("inert");
  copia.setAttribute("aria-hidden", "true");
  copia.setAttribute("data-saliendo", "");
  for (const hijo of Array.from(copia.children)) hijo.setAttribute("inert", "");
}

/**
 * Crea el fantasma de salida de `raiz` junto a ella (o al `body`, para un `<dialog>`) y programa su retiro. Devuelve
 * `null` si no hay animación que mostrar (movimiento reducido, sin ventana, sin la hoja de estilos).
 */
export function crearFantasmaDeSalida(raiz: HTMLElement, forma: FormaDeFantasma): HTMLElement | null {
  const doc = raiz.ownerDocument;
  const vista = doc.defaultView;
  if (!vista || sinMovimiento(vista)) return null;

  let fantasma: HTMLElement;
  if (forma === "fondo") {
    const padre = raiz.parentNode;
    if (!padre) return null;
    fantasma = raiz.cloneNode(true) as HTMLElement;
    copiarCampos(raiz, fantasma);
    volverInerte(fantasma);
    padre.insertBefore(fantasma, raiz.nextSibling);
  } else {
    const panel = doc.createElement("div");
    panel.className = raiz.className;
    panel.setAttribute("data-modal-propio", "panel");
    const estilo = raiz.getAttribute("style");
    if (estilo) panel.setAttribute("style", estilo);
    panel.append(...Array.from(raiz.childNodes).map((hijo) => hijo.cloneNode(true)));
    copiarCampos(raiz, panel);
    fantasma = doc.createElement("div");
    fantasma.className = "pulso-modal-propio-fantasma";
    fantasma.setAttribute("data-modal-propio", "fondo");
    fantasma.append(panel);
    volverInerte(fantasma);
    doc.body.append(fantasma);
  }

  // Sin animación computada (movimiento reducido, hoja sin cargar) no hay salida que mostrar: el fantasma sobra.
  const nombre = vista.getComputedStyle(fantasma).animationName;
  if (!nombre || nombre === "none") {
    fantasma.remove();
    return null;
  }

  const retirar = () => fantasma.remove();
  fantasma.addEventListener("animationend", (evento) => {
    if (evento.target === fantasma) retirar();
  });
  vista.setTimeout(retirar, SALIDA_MODAL_RESPALDO_MS);
  return fantasma;
}

/**
 * Deja el fantasma de `raiz` y lo retira al instante si `raiz` sigue en el documento tras el desmontaje (es el
 * simulacro de StrictMode en desarrollo, que desmonta y vuelve a montar sin que nadie haya cerrado nada).
 */
export function dejarFantasmaDeSalida(raiz: HTMLElement, forma: FormaDeFantasma) {
  const fantasma = crearFantasmaDeSalida(raiz, forma);
  if (!fantasma) return;
  queueMicrotask(() => {
    if (raiz.isConnected) fantasma.remove();
  });
}

export type OpcionesModalPropio = {
  /** Cómo es el modal: ver `FormaDeFantasma`. Por defecto `fondo`. */
  forma?: FormaDeFantasma;
  /**
   * Un `<dialog>` nativo no mide nada hasta `showModal()`: quien lo abre llama `seguirOrigen()` justo después, en vez
   * de dejar que el montaje lo haga. También devuelve el foco por su cuenta, así que aquí no se repite.
   */
  nativo?: boolean;
};

export type ModalPropio<R extends HTMLElement, P extends HTMLElement> = {
  /** El nodo que se copia al salir: el velo (`fondo`) o el `<dialog>` (`dialogo`). */
  raiz: MutableRefObject<R | null>;
  /** El panel que escala desde el origen. Si no se asigna, es la propia raíz. */
  panel: MutableRefObject<P | null>;
  /** Escribe el origen de apertura en el panel y lo mantiene mientras cambie de tamaño. */
  seguirOrigen: () => void;
};

/**
 * Entrada desde el control que abrió el modal, foco de vuelta a ese control al cerrarse y fantasma de salida.
 * El foco de entrada y la tecla Escape siguen siendo del propio modal.
 */
export function useModalPropio<R extends HTMLElement = HTMLElement, P extends HTMLElement = HTMLElement>(
  opciones: OpcionesModalPropio = {},
): ModalPropio<R, P> {
  const { forma = "fondo", nativo = false } = opciones;
  const raiz = useRef<R | null>(null);
  const panel = useRef<P | null>(null);
  const seguir = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    const nodo = raiz.current;
    const previo = nodo?.ownerDocument.activeElement;
    const disparador = previo instanceof HTMLElement && previo !== previo.ownerDocument.body ? previo : null;
    let parar: () => void = () => undefined;
    seguir.current = () => {
      parar();
      const objetivo: HTMLElement | null = panel.current ?? raiz.current;
      parar = objetivo ? seguirOrigenDeApertura(objetivo) : () => undefined;
    };
    if (!nativo) seguir.current();
    return () => {
      parar();
      if (!nodo) return;
      if (!nativo && disparador && disparador.isConnected && !nodo.contains(disparador)) disparador.focus();
      dejarFantasmaDeSalida(nodo, forma);
    };
  }, [forma, nativo]);

  return { raiz, panel, seguirOrigen: () => seguir.current() };
}

/**
 * Atributo `inert` para un nodo de React que sale. React 19 lo trata como booleano: `inert=""` (lo que pedía
 * React 18) ya no lo pone, así que va `true`.
 */
export const ATRIBUTOS_INERTES: { inert?: boolean } = { inert: true };

/** `onAnimationEnd` que corta la retención solo cuando termina la animación del propio nodo, no la de un hijo. */
export function alTerminarLaSalida(terminar: () => void) {
  return (evento: { target: EventTarget; currentTarget: EventTarget }) => {
    if (evento.target === evento.currentTarget) terminar();
  };
}

/**
 * Retiene el montaje mientras dura la salida de un modal que controla su propio `abierto` (patrón de
 * `FichaDelEstudioHost`): `montado` es verdadero abierto o saliendo; `saliendo` pide la animación de salida. Con
 * movimiento reducido no retiene. `terminar` corta la retención (se llama desde `alTerminarLaSalida` en el nodo que
 * sale); el temporizador queda como respaldo por si la animación no llega a correr.
 */
export function useSalidaRetenida(abierto: boolean): { montado: boolean; saliendo: boolean; terminar: () => void } {
  const [saliendo, setSaliendo] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(abierto);
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    const sinAnimar = typeof window === "undefined" || sinMovimiento(window);
    setSaliendo(!abierto && !sinAnimar);
  }
  useLayoutEffect(() => {
    if (!saliendo) return undefined;
    const id = window.setTimeout(() => setSaliendo(false), SALIDA_MODAL_RESPALDO_MS);
    return () => window.clearTimeout(id);
  }, [saliendo]);
  const terminar = useCallback(() => setSaliendo(false), []);
  return { montado: abierto || saliendo, saliendo: !abierto && saliendo, terminar };
}

/**
 * Pone `inert` en los hijos directos del nodo mientras `saliendo`: el nodo (el velo) sigue recibiendo el puntero y
 * absorbe el clic, pero nada de lo que contiene recibe foco ni clic.
 */
export function useHijosInertesAlSalir(nodo: RefObject<HTMLElement | null>, saliendo: boolean) {
  useLayoutEffect(() => {
    const raiz = nodo.current;
    if (!raiz) return;
    for (const hijo of Array.from(raiz.children)) hijo.toggleAttribute("inert", saliendo);
  }, [nodo, saliendo]);
}
