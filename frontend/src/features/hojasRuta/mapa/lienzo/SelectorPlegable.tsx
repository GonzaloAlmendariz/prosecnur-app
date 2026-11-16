import { Layers } from "../../../../vendor/lucide-react";
import "./selectorPlegable.css";

/**
 * Selector plegable de capas del lienzo (checklist-panel-distrito-por-capa-2026-11-15, ítem 10): en reposo muestra
 * sólo la capa activa; al pasar el puntero (o con el foco de teclado) se despliega con un rebote corto y deja elegir
 * otra sin cerrarse mientras el puntero siga encima. Al salir vuelve a plegarse. Todo en CSS (`:hover`,
 * `:has(:focus-visible)`): no hay estado que se quede abierto por error. Lo usan la vista de distrito, la ciudad del
 * atlas y las secciones con capa (Territorio, Manzanas, Selección).
 */
export function SelectorPlegable<T extends string>({ opciones, activa, onCambio, etiqueta, ...resto }: {
  opciones: readonly (readonly [T, string])[];
  activa: T;
  onCambio: (id: T) => void;
  etiqueta: string;
  "data-capa-dentro"?: string;
}) {
  return (
    <div className="hr-lienzo-capas hr-capas-plegable" role="group" aria-label={etiqueta} {...resto}>
      <Layers className="hr-capas-icono" size={14} aria-hidden="true" />
      {opciones.map(([id, label]) => (
        <span key={id} className="hr-capas-celda" data-activa={activa === id || undefined}>
          <button type="button" aria-pressed={activa === id} onClick={() => onCambio(id)}><span>{label}</span></button>
        </span>
      ))}
    </div>
  );
}
