import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MutableRefObject,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import "./kit-segmentado.css";

export type GlidingTabOrientation = "horizontal" | "vertical";
export type GlidingNavigationMode = "tabs" | "nav";

export type GlidingIndicatorGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type RectLike = Pick<DOMRect, "left" | "top" | "width" | "height">;

type RootMetrics = Pick<HTMLElement, "scrollLeft" | "scrollTop" | "clientLeft" | "clientTop">
  & Partial<Pick<HTMLElement, "offsetWidth" | "offsetHeight">>;

/** Escala visual de un eje: rect transformado sobre tamaño de layout; 1 si no se puede saber. */
function escalaDeEje(medido: number, layout: number | undefined): number {
  if (!layout || layout <= 0 || !(medido > 0)) return 1;
  const escala = medido / layout;
  return Math.abs(escala - 1) < 0.001 ? 1 : escala;
}

export function computeGlidingIndicatorGeometry(
  rootRect: RectLike,
  itemRect: RectLike,
  rootMetrics: RootMetrics,
): GlidingIndicatorGeometry {
  // Los rects llegan transformados: medidos mientras el chrome entra con un `scale(0.98)`, la píldora quedaba un 2 %
  // corta y corrida hacia el inicio, y como un transform no dispara el ResizeObserver nadie la volvía a medir (G9: a
  // 1024 la de "Gráficos" tapaba el final de "Analítica"). Se lleva todo a píxeles de layout del rail.
  const sx = escalaDeEje(rootRect.width, rootMetrics.offsetWidth);
  const sy = escalaDeEje(rootRect.height, rootMetrics.offsetHeight);
  return {
    x: (itemRect.left - rootRect.left) / sx + rootMetrics.scrollLeft - rootMetrics.clientLeft,
    y: (itemRect.top - rootRect.top) / sy + rootMetrics.scrollTop - rootMetrics.clientTop,
    width: itemRect.width / sx,
    height: itemRect.height / sy,
  };
}

/** Caja de layout de la pestaña activa: sus `offset*` y si su `offsetParent` es la lista. */
export type CajaDePestanaVertical = {
  offsetLeft: number;
  offsetTop: number;
  offsetWidth: number;
  offsetHeight: number;
  mismoContenedor: boolean;
};

export type MedicionVertical = { geometry: GlidingIndicatorGeometry; listo: boolean };

const TOLERANCIA_VERTICAL_PX = 1;

/**
 * Indicador de un rail vertical. La geometría sale de la caja de layout (`offset*` contra la lista), que no cambia con
 * el scroll interno del rail ni con un transform (la pestaña presionada, el chrome que entra escalado). El rect visible,
 * ya llevado a píxeles de layout de la lista, sólo confirma: `listo` exige tamaño real en las dos medidas, que la
 * pestaña cuelgue de la lista y que ambos centros coincidan a 1 px. El CSS del rail sólo deja la pestaña activa sin
 * fondo con `listo`; sin él la pestaña pinta el suyo, como si no hubiera indicador.
 */
export function medirIndicadorVertical(
  caja: CajaDePestanaVertical,
  rect: GlidingIndicatorGeometry,
): MedicionVertical {
  const geometry = {
    x: caja.offsetLeft,
    y: caja.offsetTop,
    width: caja.offsetWidth,
    height: caja.offsetHeight,
  };
  const conTamano = geometry.width > 0 && geometry.height > 0 && rect.width > 0 && rect.height > 0;
  // Centros y no esquinas: la pestaña presionada se escala desde su centro y sigue en su sitio.
  const centrado = Math.abs(rect.x + rect.width / 2 - (geometry.x + geometry.width / 2)) <= TOLERANCIA_VERTICAL_PX
    && Math.abs(rect.y + rect.height / 2 - (geometry.y + geometry.height / 2)) <= TOLERANCIA_VERTICAL_PX;
  // El tamaño visible puede diferir por ese escalado (un 3 %), no por otra caja.
  const proporcionado = Math.abs(rect.width - geometry.width) <= Math.max(TOLERANCIA_VERTICAL_PX, geometry.width * 0.06)
    && Math.abs(rect.height - geometry.height) <= Math.max(TOLERANCIA_VERTICAL_PX, geometry.height * 0.06);
  return { geometry, listo: caja.mismoContenedor && conTamano && centrado && proporcionado };
}

export type GlidingTabListProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  as?: "div" | "nav";
  activeKey: string | number | null | undefined;
  mode?: GlidingNavigationMode;
  orientation?: GlidingTabOrientation;
  itemSelector?: string;
  indicatorClassName?: string;
  onRovingKeyChange?: (serializedKey: string) => void;
  /**
   * Opt-in. Cuando el layout del rail cambia sin que cambie la selección (entra
   * una píldora, crece una insignia), el indicador salta a su sitio en el mismo
   * cuadro, sin transición. Sin esto se re-mide en el siguiente `requestAnimationFrame`
   * y se desliza 180 ms desde la posición vieja: con el hilo ocupado, la vista
   * se marcaba lista con el indicador todavía sobre otra píldora.
   * La transición al cambiar de selección no cambia.
   */
  snapOnLayoutChange?: boolean;
  /** Primer hijo de la lista, antes del indicador: la capa de vidrio de la prueba (`data-glass-host`). */
  capa?: ReactNode;
  children: ReactNode;
};

/** Clases del indicador. Un salto de layout (`instant`) va sin transición. */
export function glidingIndicatorClassName({
  visible,
  canAnimate,
  instant = false,
  indicatorClassName,
}: {
  visible: boolean;
  canAnimate: boolean;
  instant?: boolean;
  indicatorClassName?: string;
}): string {
  return [
    "pulso-gliding-tab-indicator",
    visible ? "is-visible" : "",
    canAnimate && !instant ? "is-motion-ready" : "",
    indicatorClassName,
  ].filter(Boolean).join(" ");
}

type IndicatorStyle = CSSProperties & {
  "--pulso-glide-x": string;
  "--pulso-glide-y": string;
  "--pulso-glide-width": string;
  "--pulso-glide-height": string;
  "--pulso-gliding-indicator-radius": string;
};

const DEFAULT_ITEM_SELECTOR = "[data-gliding-key]";
const ZERO_GEOMETRY: GlidingIndicatorGeometry = { x: 0, y: 0, width: 0, height: 0 };
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type GlidingItemLike = {
  dataset: { glidingKey?: string };
  hidden: boolean;
};

export type GlidingRovingItemLike = GlidingItemLike & {
  disabled?: boolean;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  tagName?: string;
};

export function findActiveGlidingItem<T extends GlidingItemLike>(
  items: Iterable<T>,
  activeKey: string | number | null | undefined,
): T | null {
  if (activeKey === null || activeKey === undefined) return null;
  const serializedKey = String(activeKey);
  return Array.from(items).find(
    (item) => item.dataset.glidingKey === serializedKey && !item.hidden,
  ) ?? null;
}

function isDisabledGlidingItem(item: GlidingRovingItemLike): boolean {
  return Boolean(item.disabled)
    || item.hasAttribute("disabled")
    || item.getAttribute("aria-disabled") === "true";
}

function isRovingGlidingItem(
  item: GlidingRovingItemLike,
  mode: GlidingNavigationMode,
): boolean {
  const role = item.getAttribute("role");
  const tagName = item.tagName?.toLowerCase();
  return Boolean(item.dataset.glidingKey)
    && !item.hidden
    && !isDisabledGlidingItem(item)
    && (mode === "nav"
      ? role === "link" || tagName === "a"
      : role === "tab" || role === "button" || tagName === "button");
}

export function glidingNavigationDelta(
  key: string,
  orientation: GlidingTabOrientation,
): -1 | 0 | 1 | "first" | "last" {
  if (key === "Home") return "first";
  if (key === "End") return "last";
  if (orientation === "vertical") {
    if (key === "ArrowDown") return 1;
    if (key === "ArrowUp") return -1;
    return 0;
  }
  if (key === "ArrowRight") return 1;
  if (key === "ArrowLeft") return -1;
  return 0;
}

export function findNextRovingGlidingItem<T extends GlidingRovingItemLike>(
  items: Iterable<T>,
  activeItem: T | null,
  delta: -1 | 0 | 1 | "first" | "last",
  mode: GlidingNavigationMode = "tabs",
): T | null {
  if (delta === 0) return null;
  const enabledItems = Array.from(items).filter((item) => isRovingGlidingItem(item, mode));
  if (!enabledItems.length) return null;
  if (delta === "first") return enabledItems[0];
  if (delta === "last") return enabledItems[enabledItems.length - 1];

  const activeIndex = activeItem ? enabledItems.indexOf(activeItem) : -1;
  const startIndex = activeIndex >= 0 ? activeIndex : delta > 0 ? -1 : 0;
  return enabledItems[(startIndex + delta + enabledItems.length) % enabledItems.length];
}

function setForwardedRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref) {
    (ref as MutableRefObject<T | null>).current = value;
  }
}

function geometryEquals(a: GlidingIndicatorGeometry, b: GlidingIndicatorGeometry) {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export const GlidingTabList = forwardRef<HTMLElement, GlidingTabListProps>(
  function GlidingTabList(
    {
      as: Element = "div",
      activeKey,
      mode,
      orientation = "horizontal",
      itemSelector = DEFAULT_ITEM_SELECTOR,
      indicatorClassName,
      onRovingKeyChange,
      snapOnLayoutChange = false,
      capa,
      className,
      children,
      onKeyDown,
      ...rootProps
    },
    forwardedRef,
  ) {
    const rootRef = useRef<HTMLElement | null>(null);
    const hasMeasuredRef = useRef(false);
    const motionReadyRef = useRef(false);
    const rovingFocusKeyRef = useRef<string | null>(null);
    const [geometry, setGeometry] = useState(ZERO_GEOMETRY);
    const [indicatorRadius, setIndicatorRadius] = useState("0px");
    const [visible, setVisible] = useState(false);
    const [canAnimate, setCanAnimate] = useState(false);
    const [instant, setInstant] = useState(false);
    const [indicadorListo, setIndicadorListo] = useState(false);
    const indicadorListoRef = useRef(false);
    const geometryRef = useRef<GlidingIndicatorGeometry | null>(null);
    const vertical = orientation === "vertical";
    const snapOnLayoutChangeRef = useRef(snapOnLayoutChange);
    snapOnLayoutChangeRef.current = snapOnLayoutChange;
    const rovingMode: GlidingNavigationMode | null =
      mode ?? (rootProps.role === "tablist" ? "tabs" : null);

    const assignRootRef = (node: HTMLElement | null) => {
      rootRef.current = node;
      setForwardedRef(forwardedRef, node);
    };

    useBrowserLayoutEffect(() => {
      const root = rootRef.current;
      if (!root) return;

      let measureFrame = 0;
      let enableMotionFrame = 0;

      const findActiveItem = () => {
        let items: NodeListOf<HTMLElement>;
        try {
          items = root.querySelectorAll<HTMLElement>(itemSelector);
        } catch {
          return null;
        }
        return findActiveGlidingItem(items, activeKey);
      };

      const marcarMedido = () => {
        if (hasMeasuredRef.current) return;
        hasMeasuredRef.current = true;
        enableMotionFrame = window.requestAnimationFrame(() => {
          motionReadyRef.current = true;
          setCanAnimate(true);
        });
      };

      const fijarListo = (listo: boolean) => {
        indicadorListoRef.current = listo;
        setIndicadorListo(listo);
      };

      // Rail vertical: caja de layout más confirmación visible, y el seguro `data-indicador-listo` en el mismo render
      // que la geometría. Un cambio de layout (rail compacto, insignia) mueve el indicador en seco; sólo el cambio de
      // selección desliza, y sólo por transform (el CSS del rail no anima tamaño).
      const measureVertical = (fromLayout: boolean) => {
        const activeItem = findActiveItem();
        if (!activeItem) {
          fijarListo(false);
          setVisible(false);
          return;
        }
        const { geometry: nextGeometry, listo } = medirIndicadorVertical(
          {
            offsetLeft: activeItem.offsetLeft,
            offsetTop: activeItem.offsetTop,
            offsetWidth: activeItem.offsetWidth,
            offsetHeight: activeItem.offsetHeight,
            mismoContenedor: activeItem.offsetParent === root,
          },
          computeGlidingIndicatorGeometry(root.getBoundingClientRect(), activeItem.getBoundingClientRect(), root),
        );
        const estabaListo = indicadorListoRef.current;
        if (fromLayout && estabaListo === listo && geometryRef.current && geometryEquals(geometryRef.current, nextGeometry)) {
          return;
        }
        // Al quedar listo por primera vez (montaje, rail que aparece) el indicador aparece ya en su sitio.
        // Sin medición válida no se toca `instant`: todo queda como antes del seguro.
        if (listo) setInstant(fromLayout || !estabaListo);
        geometryRef.current = nextGeometry;
        const nextRadius = getComputedStyle(activeItem).borderRadius || "0px";
        setGeometry((current) => geometryEquals(current, nextGeometry) ? current : nextGeometry);
        setIndicatorRadius((current) => current === nextRadius ? current : nextRadius);
        fijarListo(listo);
        setVisible(listo);
        marcarMedido();
      };

      const measure = (fromLayout = false) => {
        measureFrame = 0;
        if (vertical) {
          measureVertical(fromLayout);
          return;
        }
        const activeItem = findActiveItem();
        if (!activeItem) {
          setVisible(false);
          return;
        }

        const nextGeometry = computeGlidingIndicatorGeometry(
          root.getBoundingClientRect(),
          activeItem.getBoundingClientRect(),
          root,
        );
        if (snapOnLayoutChangeRef.current) {
          // El aviso inicial del observador, o una insignia que cambia de cifra
          // sin mover nada, no cuentan como salto: si no, cortarían la
          // transición de la selección que acaba de empezar.
          if (fromLayout && geometryRef.current && geometryEquals(geometryRef.current, nextGeometry)) return;
          setInstant(fromLayout);
        }
        geometryRef.current = nextGeometry;
        const nextRadius = getComputedStyle(activeItem).borderRadius || "0px";
        setGeometry((current) => geometryEquals(current, nextGeometry) ? current : nextGeometry);
        setIndicatorRadius((current) => current === nextRadius ? current : nextRadius);
        // Visible SOLO con tamaño real. Antes se marcaba visible en cuanto había
        // un item activo, aunque la medición diera 0×0 —pasa cuando el rail se
        // mide sin layout todavía, o durante una transición de colapsado—. La
        // clase quedaba mintiendo: el CSS confía en ella para volver el item
        // transparente y dejar que el indicador pinte el relleno, así que con un
        // indicador de 0×0 el contenido blanco del item activo caía sobre fondo
        // blanco. Es el item invisible que se reportó en el sidebar de
        // Codificación, medido: indicador `is-visible` con w=0 h=0 y el item en
        // 42×42 con fondo transparente y color blanco.
        setVisible(nextGeometry.width > 0 && nextGeometry.height > 0);
        marcarMedido();
      };

      const scheduleMeasure = () => {
        if (measureFrame) window.cancelAnimationFrame(measureFrame);
        measureFrame = 0;
        // Con `snapOnLayoutChange`, los observadores miden en el acto y React
        // pinta en el mismo cuadro (los observadores corren antes de pintar).
        // El rail vertical también: un cuadro con la pestaña en su caja nueva y
        // el indicador en la vieja es justo lo que el seguro quiere evitar.
        if (snapOnLayoutChangeRef.current || vertical) {
          flushSync(() => measure(true));
          return;
        }
        measureFrame = window.requestAnimationFrame(() => measure());
      };

      const resizeObserver = typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(scheduleMeasure);

      const observeSizedElements = () => {
        if (!resizeObserver) return;
        resizeObserver.disconnect();
        resizeObserver.observe(root);
        // También el contenedor: cuando se acorta (1024) los ítems se recolocan sin cambiar su propio tamaño, y un
        // rail de ancho fijo o centrado tampoco cambia el suyo.
        if (root.parentElement) resizeObserver.observe(root.parentElement);
        try {
          root.querySelectorAll<HTMLElement>(itemSelector).forEach((item) => resizeObserver.observe(item));
        } catch {
          // An invalid consumer selector simply leaves the indicator hidden.
        }
      };

      const mutationObserver = typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            observeSizedElements();
            scheduleMeasure();
          });

      observeSizedElements();
      mutationObserver?.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["data-gliding-key", "hidden", "disabled"],
      });
      window.addEventListener("resize", scheduleMeasure);
      measure();

      return () => {
        if (measureFrame) window.cancelAnimationFrame(measureFrame);
        if (enableMotionFrame && !motionReadyRef.current) {
          window.cancelAnimationFrame(enableMotionFrame);
          hasMeasuredRef.current = false;
        }
        resizeObserver?.disconnect();
        mutationObserver?.disconnect();
        window.removeEventListener("resize", scheduleMeasure);
      };
    // `orientation` no cambia durante la vida de una lista: no entra en las dependencias.
    }, [activeKey, itemSelector]);

    const findRovingItems = () => {
      const root = rootRef.current;
      if (!root || !rovingMode) return [];
      try {
        return Array.from(root.querySelectorAll<HTMLElement>(itemSelector));
      } catch {
        return [];
      }
    };

    useEffect(() => {
      rovingFocusKeyRef.current = null;
    }, [activeKey]);

    useBrowserLayoutEffect(() => {
      const items = findRovingItems();
      const activeItem = findActiveGlidingItem(items, activeKey);
      const rovingFocusItem = findActiveGlidingItem(items, rovingFocusKeyRef.current);
      const fallbackItem = findNextRovingGlidingItem(items, null, "first", rovingMode ?? "tabs");
      const tabbableItem = rovingFocusItem && isRovingGlidingItem(rovingFocusItem, rovingMode ?? "tabs")
        ? rovingFocusItem
        : activeItem && isRovingGlidingItem(activeItem, rovingMode ?? "tabs")
          ? activeItem
          : fallbackItem;
      for (const item of items) {
        item.tabIndex = item === tabbableItem ? 0 : -1;
      }
    });

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || !rovingMode) return;

      const delta = glidingNavigationDelta(event.key, orientation);
      if (delta === 0) return;

      const root = rootRef.current;
      const items = findRovingItems();
      if (!root || !items.length) return;

      const activeElement = document.activeElement;
      const focusedItem = activeElement instanceof HTMLElement && root.contains(activeElement)
        ? items.find((item) => item === activeElement) ?? null
        : null;
      const activeItem = focusedItem ?? findActiveGlidingItem(items, activeKey);
      const nextItem = findNextRovingGlidingItem(items, activeItem, delta, rovingMode);
      if (!nextItem) return;

      event.preventDefault();
      for (const item of items) {
        item.tabIndex = item === nextItem ? 0 : -1;
      }
      const nextKey = nextItem.dataset.glidingKey;
      rovingFocusKeyRef.current = nextKey ?? null;
      nextItem.focus({ preventScroll: true });
      if (nextKey) onRovingKeyChange?.(nextKey);
    };

    const indicatorStyle: IndicatorStyle = {
      "--pulso-glide-x": `${geometry.x}px`,
      "--pulso-glide-y": `${geometry.y}px`,
      "--pulso-glide-width": `${geometry.width}px`,
      "--pulso-glide-height": `${geometry.height}px`,
      "--pulso-gliding-indicator-radius": indicatorRadius,
    };
    const indicatorClasses = glidingIndicatorClassName({ visible, canAnimate, instant, indicatorClassName });

    return (
      <Element
        {...rootProps}
        ref={assignRootRef}
        className={["pulso-gliding-tab-list", className].filter(Boolean).join(" ")}
        data-gliding-mode={mode}
        data-gliding-orientation={orientation}
        data-indicador-listo={vertical && indicadorListo ? "" : undefined}
        aria-orientation={rootProps.role === "tablist" ? orientation : undefined}
        onKeyDown={handleKeyDown}
      >
        {capa}
        <span
          className={indicatorClasses}
          style={indicatorStyle}
          aria-hidden="true"
        />
        {children}
      </Element>
    );
  },
);

GlidingTabList.displayName = "GlidingTabList";
