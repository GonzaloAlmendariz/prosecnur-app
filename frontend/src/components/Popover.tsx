/**
 * Popover genérico de la app: portal a document.body, posicionamiento fixed
 * con clamping al viewport, cierre por ESC/click-fuera, apertura por click o
 * hover (con los delays de hovercard del tema). Sin dependencias externas —
 * patrón de posicionamiento tomado de features/graficos/ArgField.
 *
 * Opcionalmente: estado controlado (`open` + `onOpenChange`), ubicación propia
 * (`posicionar`) en lugar del arriba/abajo del kit, y foco en el panel al abrir
 * que vuelve al disparador con Escape (`enfocarPanel`).
 */
import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./popover.css";

type PopoverSide = "top" | "bottom";
type PopoverAlign = "start" | "center" | "end";

const VIEWPORT_MARGIN = 10;
const GAP = 8;
/** Estilo del panel antes de su primera medida: fijo y en el origen, para no empujar el layout. */
const FUERA_DEL_FLUJO: CSSProperties = { position: "fixed", top: 0, left: 0 };

/** El diálogo o panel lateral del kit (Dialog.tsx) que contiene al disparador. */
const dialogoDe = (disparador: HTMLElement | null) => disparador?.closest<HTMLElement>(".pulso-overlay") ?? null;

/**
 * Ubicación propia del panel. Escribe `top`/`left` (y lo que necesite) en el panel; Popover no los vuelve a escribir.
 * Se llama al abrir, al cambiar de tamaño el panel o la ventana y al desplazarse. Devolver `false` cierra el panel
 * (p. ej. cuando el disparador salió de la pantalla).
 */
export type PosicionarPopover = (panel: HTMLElement, disparador: HTMLElement) => void | false;

export function Popover({
  trigger,
  children,
  openOn = "click",
  side = "bottom",
  align = "center",
  maxWidth = 320,
  className,
  ariaLabel,
  hoverOpenDelay = 120,
  hoverCloseDelay = 160,
  cerrarAlCambiar,
  open: abiertoPedido,
  onOpenChange,
  posicionar,
  enfocarPanel = false,
}: {
  /** Elemento que dispara el popover. Si es un elemento válido se clona con los handlers. */
  trigger: ReactElement;
  children: ReactNode;
  openOn?: "click" | "hover";
  side?: PopoverSide;
  align?: PopoverAlign;
  maxWidth?: number;
  className?: string;
  ariaLabel?: string;
  /** Retardo de apertura en hover (ms). Tooltips de concepto usan ~400 (A.4). */
  hoverOpenDelay?: number;
  /** Retardo de cierre al salir del trigger (ms). 0 = desaparece de inmediato. */
  hoverCloseDelay?: number;
  /**
   * Cierra el panel cuando este valor cambia (p. ej. la base activa después de
   * elegir otra): el que abrió el menú ya obtuvo lo que pidió.
   */
  cerrarAlCambiar?: string | number | null;
  /** Estado controlado: el panel se abre y se cierra con este valor; los gestos solo llaman a `onOpenChange`. */
  open?: boolean;
  /** Se llama cada vez que un gesto (clic, hover, Escape, clic fuera, `cerrarAlCambiar`) pide abrir o cerrar. */
  onOpenChange?: (open: boolean) => void;
  /** Ubicación propia en lugar de `side`/`align`/`maxWidth` (ver `PosicionarPopover`). */
  posicionar?: PosicionarPopover;
  /** Mueve el foco al panel al abrir y lo devuelve al disparador cuando se cierra con Escape. */
  enfocarPanel?: boolean;
}) {
  const controlado = abiertoPedido !== undefined;
  // `open` es "montado": sigue en true durante la salida animada (`closing`).
  const [open, setOpen] = useState(false);
  // Salida animada: el panel queda montado ~110ms con data-state="closing"
  // (la animación de salida es más rápida que la de entrada, ver popover.css).
  const [closing, setClosing] = useState(false);
  // Fuera del flujo desde el primer cuadro: el panel nunca ocupa lugar en el marco del módulo, ni antes de medirse.
  const [style, setStyle] = useState<CSSProperties>(FUERA_DEL_FLUJO);
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);

  const clearHoverTimer = () => {
    if (hoverTimer.current != null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };

  const clearCloseTimer = () => {
    if (closeTimer.current != null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const stateRef = useRef({ open: false, closing: false });
  stateRef.current = { open, closing };

  const openNow = useCallback(() => {
    clearCloseTimer();
    setClosing(false);
    setOpen(true);
  }, []);

  const requestClose = useCallback(() => {
    if (!stateRef.current.open || stateRef.current.closing) return;
    setClosing(true);
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
      setClosing(false);
    }, 110);
  }, []);

  // Un gesto pide abrir o cerrar: sin control, el Popover lo hace; controlado, solo avisa y espera el nuevo `open`.
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const controladoRef = useRef(controlado);
  controladoRef.current = controlado;
  const pedir = useCallback(
    (abrir: boolean) => {
      onOpenChangeRef.current?.(abrir);
      if (controladoRef.current) return;
      if (abrir) openNow();
      else requestClose();
    },
    [openNow, requestClose],
  );

  useLayoutEffect(() => {
    if (!controlado) return;
    if (abiertoPedido) openNow();
    else requestClose();
  }, [controlado, abiertoPedido, openNow, requestClose]);

  const cerrarPrevio = useRef(cerrarAlCambiar);
  useEffect(() => {
    if (cerrarPrevio.current === cerrarAlCambiar) return;
    cerrarPrevio.current = cerrarAlCambiar;
    if (stateRef.current.open && !stateRef.current.closing) pedir(false);
  }, [cerrarAlCambiar, pedir]);

  const posicionarRef = useRef(posicionar);
  posicionarRef.current = posicionar;
  const conUbicacionPropia = posicionar !== undefined;

  const reposition = useCallback(() => {
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    const propia = posicionarRef.current;
    if (propia) {
      if (propia(panel, anchor) === false) pedir(false);
      return;
    }
    // La primera medición llegaba antes que el estilo: sin `position: fixed` ni
    // `maxWidth`, el panel es un bloque del frame y mide su ancho entero (~1400
    // px). Centrado sobre el trigger con ese ancho, el clamp lo tiraba al borde
    // izquierdo y nada volvía a medirlo: el glosario de aulas salía al otro lado
    // de la pantalla (Gonzalo, 2026-10-02). Se fija el marco antes de medir.
    panel.style.position = "fixed";
    panel.style.maxWidth = `${maxWidth}px`;
    // Y el disparador se mide DESPUÉS, con el panel ya fuera del flujo (A10). Medido antes, el panel ocupaba lugar
    // en el marco del módulo, la mesa se acortaba, el botón subía y la lista quedaba fijada unos 130 px por encima
    // de su botón cuando este volvía a su sitio (Frecuentes de Validación, 1366x768).
    const a = anchor.getBoundingClientRect();
    // El tamaño SIN transformar: la entrada anima desde scale(0.97) y el rect
    // medido en ese instante sale un 3 % corto, así que un panel alto se
    // clampeaba mal y se salía del borde inferior (aulas, 2026-09-24).
    const p = { width: panel.offsetWidth, height: panel.offsetHeight };
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let top = side === "bottom" ? a.bottom + GAP : a.top - p.height - GAP;
    // Si no cabe en el lado pedido, voltea.
    if (side === "bottom" && top + p.height > vh - VIEWPORT_MARGIN && a.top - p.height - GAP >= VIEWPORT_MARGIN) {
      top = a.top - p.height - GAP;
    } else if (side === "top" && top < VIEWPORT_MARGIN && a.bottom + GAP + p.height <= vh - VIEWPORT_MARGIN) {
      top = a.bottom + GAP;
    }
    top = Math.min(Math.max(top, VIEWPORT_MARGIN), Math.max(vh - p.height - VIEWPORT_MARGIN, VIEWPORT_MARGIN));

    let left = align === "start" ? a.left : align === "end" ? a.right - p.width : a.left + a.width / 2 - p.width / 2;
    left = Math.min(Math.max(left, VIEWPORT_MARGIN), Math.max(vw - p.width - VIEWPORT_MARGIN, VIEWPORT_MARGIN));

    // Origin-aware: el popover escala desde el lado donde vive su trigger.
    const abreAbajo = top >= a.bottom;
    const originY = abreAbajo ? "top" : "bottom";
    const originX = align === "start" ? "left" : align === "end" ? "right" : "center";

    setStyle({
      position: "fixed",
      top: Math.round(top),
      left: Math.round(left),
      maxWidth,
      transformOrigin: `${originY} ${originX}`,
    });
  }, [align, maxWidth, side, pedir]);

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    // Una segunda medida en el cuadro siguiente: si el layout del marco aún se acomoda tras montar el panel (una
    // fuente, una mesa que se re-mide), la lista sigue a su botón.
    const cuadro = window.requestAnimationFrame(() => reposition());
    return () => window.cancelAnimationFrame(cuadro);
  }, [open, reposition, children]);

  // Con ubicación propia, el panel se vuelve a ubicar cuando su contenido cambia de tamaño (un ejemplo que se arma
  // paso a paso crece sin que el Popover se vuelva a renderizar).
  useEffect(() => {
    if (!open || !conUbicacionPropia || typeof ResizeObserver === "undefined") return;
    const panel = panelRef.current;
    if (!panel) return;
    const obs = new ResizeObserver(() => reposition());
    obs.observe(panel);
    return () => obs.disconnect();
  }, [open, conUbicacionPropia, reposition]);

  useEffect(() => {
    if (!open || !enfocarPanel) return;
    panelRef.current?.focus();
  }, [open, enfocarPanel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || stateRef.current.closing) return;
      // Dentro de un diálogo, este Escape es del panel: el diálogo lee la tecla después y respeta `defaultPrevented`.
      if (dialogoDe(triggerRef.current)) ev.preventDefault();
      if (enfocarPanel) {
        // Solo el Escape que nace dentro del panel o en su disparador es de este Popover; el foco vuelve al disparador.
        const t = ev.target as Node | null;
        const propio = !!t && (panelRef.current?.contains(t) || triggerRef.current?.contains(t));
        if (!propio) return;
        ev.preventDefault();
        triggerRef.current?.focus();
      }
      pedir(false);
    };
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node;
      // La lista de un PulsoSelect del panel cuelga de `document.body`: elegir en ella, o cerrarla con un clic, no es
      // salir del panel.
      if (document.querySelector(".pulso-select-content[data-state='open']")) return;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      pedir(false);
    };
    const onScrollOrResize = () => reposition();
    // En captura si vive en un diálogo: el diálogo escucha en captura sobre el documento y llegaba primero.
    const enCaptura = dialogoDe(triggerRef.current) !== null;
    window.addEventListener("keydown", onKey, enCaptura);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("keydown", onKey, enCaptura);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, reposition, pedir, enfocarPanel]);

  useEffect(
    () => () => {
      clearHoverTimer();
      clearCloseTimer();
    },
    [],
  );

  if (!isValidElement(trigger)) return trigger;

  const triggerProps: Record<string, unknown> = {
    ref: (node: HTMLElement | null) => {
      triggerRef.current = node;
      const original = (trigger as { ref?: unknown }).ref;
      if (typeof original === "function") original(node);
    },
    "aria-expanded": open,
    "aria-haspopup": "dialog",
  };
  if (openOn === "click") {
    triggerProps.onClick = (ev: MouseEvent) => {
      (trigger.props as { onClick?: (ev: MouseEvent) => void }).onClick?.(ev);
      pedir(!(open && !closing));
    };
  } else {
    triggerProps.onMouseEnter = () => {
      clearHoverTimer();
      hoverTimer.current = window.setTimeout(() => pedir(true), hoverOpenDelay);
    };
    triggerProps.onMouseLeave = () => {
      clearHoverTimer();
      // Salida sin retardo (A.4): al alejar el mouse del elemento la burbuja
      // desaparece de inmediato; con retardo > 0 se conserva la gracia clásica.
      if (hoverCloseDelay <= 0) pedir(false);
      else hoverTimer.current = window.setTimeout(() => pedir(false), hoverCloseDelay);
    };
    triggerProps.onFocus = () => pedir(true);
    triggerProps.onBlur = () => pedir(false);
  }

  // El portal aterriza dentro del frame del módulo cuando existe, para que
  // los tokens scoped (ej. --cmv2-*) resuelvan dentro del popover; cae a body
  // si no hay frame. position: fixed sigue anclado al viewport en ambos casos.
  // `typeof document` y no `document` directo: este componente se renderiza en
  // tests con `renderToStaticMarkup`, donde no hay DOM, y tocarlo en render
  // reventaba el árbol completo. Sin documento no hay portal que montar, y como
  // el panel solo se dibuja abierto, el marcado en servidor no pierde nada.
  // Dentro de un diálogo del kit el panel va en el diálogo: fuera de él, un modal no le deja recibir clics ni foco.
  const portalTarget =
    typeof document === "undefined"
      ? null
      : dialogoDe(triggerRef.current) ?? (triggerRef.current?.closest(".pulso-page-frame") as HTMLElement | null) ?? document.body;

  return (
    <>
      {cloneElement(trigger, triggerProps)}
      {open &&
        portalTarget &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={ariaLabel}
            tabIndex={enfocarPanel ? -1 : undefined}
            className={`pulso-popover${className ? ` ${className}` : ""}`}
            data-state={closing ? "closing" : "open"}
            style={style}
            onMouseEnter={
              openOn === "hover"
                ? () => {
                    clearHoverTimer();
                    pedir(true);
                  }
                : undefined
            }
            onMouseLeave={
              openOn === "hover"
                ? () => {
                    clearHoverTimer();
                    hoverTimer.current = window.setTimeout(() => pedir(false), 160);
                  }
                : undefined
            }
          >
            {children}
          </div>,
          portalTarget,
        )}
    </>
  );
}
