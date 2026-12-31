// Panel ancho sobre visor e inspector para los filtros de respuestas, que no caben en una tarjeta de 400 px (F6.1, parte
// 2). Los bloques de las multiapiladas se editan en el panel del gráfico, con la lámina a la vista. Acabado W2-A (2026-11-08):
// cabecera CabeceraPanel con la X del kit; «Listo» y la X no conviven, así que queda la X. Escape y la X cierran por la
// misma vía y el foco vuelve al control que lo abrió.

import { useCallback, useEffect, useId, useRef } from "react";
import { CabeceraPanel } from "../../../components/CabeceraPanel";
import { usePlanStore } from "../store";
import { FiltrarRespuestas } from "./filtros/FiltrarRespuestas";
import { useLaminasUi } from "./laminasStore";
import "./editorAmplio.css";

export function EditorAmplio() {
  const editor = useLaminasUi((s) => s.editorAmplio);
  const setEditor = useLaminasUi((s) => s.setEditorAmplio);
  const slide = usePlanStore((s) => (editor ? s.plan.slides.find((x) => x.id === editor.slideId) : undefined));
  const ref = useRef<HTMLElement>(null);
  const disparadorRef = useRef<HTMLElement | null>(null);
  const tituloId = useId();
  const abierto = !!editor;

  // Al abrir se recuerda quién lo abrió (el control de la tarjeta) y el foco entra al panel.
  useEffect(() => {
    if (!abierto) return;
    const activo = document.activeElement;
    disparadorRef.current = activo instanceof HTMLElement && activo !== document.body && !ref.current?.contains(activo) ? activo : null;
    ref.current?.focus();
  }, [abierto]);

  const cerrar = useCallback(() => {
    setEditor(null);
    const destino = disparadorRef.current;
    disparadorRef.current = null;
    if (destino?.isConnected) requestAnimationFrame(() => destino.focus({ preventScroll: true }));
  }, [setEditor]);

  if (!editor || !slide) return null;

  return (
    <section
      ref={ref}
      className="pulso-f6-editor-amplio"
      role="dialog"
      aria-labelledby={tituloId}
      tabIndex={-1}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}
    >
      <CabeceraPanel
        className="pulso-f6-editor-amplio-cabecera"
        titulo="Filtrar respuestas"
        tituloId={tituloId}
        onCerrar={cerrar}
        etiquetaCerrar="Cerrar filtro de respuestas"
      />
      <div className="pulso-f6-editor-amplio-cuerpo">
        <FiltrarRespuestas key={`${slide.id}:${editor.slot}`} slide={slide} slot={editor.slot} />
      </div>
    </section>
  );
}
