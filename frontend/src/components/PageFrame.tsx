import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from "react";

import type { ModuleCommandBar, ModuleCommandBarProps } from "./ModuleCommandBar";
import { useCambioDeVista } from "./useCambioDeVista";

/**
 * Un elemento que ES una `ModuleCommandBar`, no «cualquier nodo». Sin esto el
 * slot `chrome` aceptaría un fragmento con tres hijos y volveríamos al chrome de
 * varias filas por la puerta de atrás.
 */
export type ModuleCommandBarElement = ReactElement<
  ModuleCommandBarProps,
  typeof ModuleCommandBar
>;

const PAGE_MOTION_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

type PageFrameProps = {
  title: ReactNode;
  lead?: ReactNode;
  meta?: ReactNode;
  /**
   * Chrome del módulo: UNA fila. El tipo es lo que lo garantiza — solo acepta un
   * `<ModuleCommandBar>`, así que un fragmento con dos hijos o un `<div>`
   * envolviendo fallan en compilación, no en revisión.
   *
   * Es la corrección de la causa raíz del chrome de varias filas: `toolbar` es
   * una pila vertical (correcto para avisos), y los módulos le metían la banda
   * junto a tres alertas y un progreso de job. Cada hijo era una fila; Gráficos
   * llegó a cinco.
   */
  chrome?: ModuleCommandBarElement;
  /** Avisos, alertas y progreso de jobs. Pila vertical, debajo del chrome. */
  notices?: ReactNode;
  /** @deprecated Usa `chrome` + `notices`. Sobrevive para migrar por oleadas. */
  toolbar?: ReactNode;
  children: ReactNode;
  layout?: "document" | "workbench" | "canvas" | "data";
  scrollOwner?: "page" | "body" | "panels";
  bodyMode?: "scroll" | "fill";
  headerMode?: "visible" | "sr-only";
  className?: string;
  resetScrollKey?: unknown;
  density?: "normal" | "compact";
  /**
   * Readiness para el QA visual. Un string es la marca de lista; `false` se
   * escribe como `data-audit-ready="false"` (todavía carga) y gana sobre las
   * marcas de los hijos, porque el runtime lee la primera en orden de árbol.
   * Omitirlo deja que la decida una marca descendiente.
   */
  auditReady?: string | false;
};

export function PageFrame({
  title,
  lead,
  meta,
  chrome,
  notices,
  toolbar,
  children,
  layout = "document",
  scrollOwner,
  bodyMode = "scroll",
  headerMode = "visible",
  className,
  resetScrollKey,
  density = "normal",
  auditReady,
}: PageFrameProps) {
  const headerRef = useRef<HTMLElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  // Entrada breve del cuerpo al cambiar de sección o pestaña (useCambioDeVista; CSS en app/movimiento.css).
  const cambioDeVista = useCambioDeVista();
  const previousResetKeyRef = useRef(resetScrollKey);
  const resolvedScrollOwner = scrollOwner ?? (bodyMode === "fill" ? "panels" : "page");
  const classes = [
    "pulso-page-frame",
    `pulso-page-frame--${density}`,
    `pulso-page-frame--layout-${layout}`,
    `pulso-page-frame--scroll-${resolvedScrollOwner}`,
    className,
  ].filter(Boolean).join(" ");

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = 0;
    body.scrollLeft = 0;

    const previousResetKey = previousResetKeyRef.current;
    previousResetKeyRef.current = resetScrollKey;
    if (
      resetScrollKey === undefined ||
      Object.is(previousResetKey, resetScrollKey) ||
      prefersReducedMotion()
    ) {
      return;
    }

    const bodyAnimation = body.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(0.997)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 190, easing: PAGE_MOTION_EASE, fill: "backwards" },
    );

    const headerAnimation = headerRef.current?.animate(
      [
        { opacity: 0.74, transform: "translateY(-3px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 150, easing: PAGE_MOTION_EASE, fill: "backwards" },
    );

    const toolbarAnimation = toolbarRef.current?.animate(
      [
        { opacity: 0.82, transform: "translateY(-2px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 160, easing: PAGE_MOTION_EASE, fill: "backwards" },
    );

    return () => {
      bodyAnimation.cancel();
      headerAnimation?.cancel();
      toolbarAnimation?.cancel();
    };
  }, [resetScrollKey]);

  return (
    <section className={classes} data-audit-ready={auditReady === false ? "false" : auditReady || undefined}>
      {headerMode === "sr-only" ? (
        <header ref={headerRef} className="pulso-sr-only">
          <h1>{title}</h1>
        </header>
      ) : (
        <header ref={headerRef} className="pulso-page-frame-header">
          <div className="pulso-page-frame-heading">
            <h1 className="pulso-page-frame-title">{title}</h1>
            {lead && <p className="pulso-page-frame-lead">{lead}</p>}
          </div>
          {meta && <div className="pulso-page-frame-meta">{meta}</div>}
        </header>
      )}

      {chrome && (
        <div ref={toolbarRef} className="pulso-page-frame-chrome" data-chrome-rows="1">
          {chrome}
        </div>
      )}

      {notices && <div className="pulso-page-frame-notices">{notices}</div>}

      {/* Vía heredada. Solo se dibuja si la página aún no migró a `chrome`, para
          que ninguna quede con dos bandas durante la migración por oleadas. */}
      {toolbar && !chrome && (
        <div ref={toolbarRef} className="pulso-page-frame-toolbar" data-legacy-toolbar="">
          {toolbar}
        </div>
      )}

      <div
        ref={bodyRef}
        className={`pulso-page-frame-body pulso-page-frame-body--${bodyMode}`}
        data-cambio-vista={cambioDeVista ?? undefined}
      >
        {children}
      </div>
    </section>
  );
}
