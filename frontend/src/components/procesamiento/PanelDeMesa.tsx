// Un contenedor de la mesa de una pestaña de Procesamiento (ADR 0142, plan de
// fidelidad de Validación, V0; `panel` del prototipo). Promovido desde
// `features/analitica/tablas/PanelDeZona.tsx`.
//
// El `Panel` del kit con la cabecera de 56 px (tesela con el ícono, título,
// conteo en píldora y acciones a la derecha), un cuerpo que es el único dueño
// del scroll y del alto libre (C3 y C4) y, si lo hay, un pie fijo en un tono más
// bajo con la acción principal a todo el ancho.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Panel } from "../Panel";
import { formatoConteo } from "../../lib/formatoNumero";
import "./mesa-procesamiento.css";

export function PanelDeMesa({
  zona,
  titulo,
  icono,
  conteo,
  acciones,
  pie,
  ocupado = false,
  grupo,
  etiquetaCuerpo,
  entra = "sube",
  children,
}: {
  /** El papel del contenedor en la mesa ("cola", "decision", "familias"); nombra la clase y el orden de entrada. */
  zona: string;
  /** El título: un nombre ("Cola", "Familias") o, en un detalle, el de lo elegido. */
  titulo: ReactNode;
  /** El ícono del contenedor, ya dibujado; sin ícono no hay tesela (la ficha de una regla no lleva). */
  icono?: ReactNode;
  /** Cuántos elementos lista, junto al título. */
  conteo?: number | string;
  /** Controles de la cabecera. */
  acciones?: ReactNode;
  /** Línea fija bajo el cuerpo. */
  pie?: ReactNode;
  /** Lo que se ve es de una lectura anterior y se está releyendo. */
  ocupado?: boolean;
  /** Grupo de geometría de las secciones del cuerpo, cuando las tiene. */
  grupo?: string;
  /** Nombre del cuerpo para el lector de pantalla; por defecto, el título si es texto. */
  etiquetaCuerpo?: string;
  /** Cómo entra el contenedor: "sube" (el de siempre) o "lado" (un detalle junto a su lista). */
  entra?: "sube" | "lado";
  children: ReactNode;
}) {
  const nombre = etiquetaCuerpo ?? (typeof titulo === "string" ? titulo : undefined);
  const cuerpo = useRef<HTMLDivElement>(null);
  const desborda = useDesborde(cuerpo);
  return (
    <Panel
      noPadding
      data-entra={entra}
      className={`pulso-panel-de-mesa pulso-panel-de-mesa--${zona}`}
      title={(
        <>
          {icono ? <span className="pulso-panel-de-mesa-tesela" aria-hidden="true">{icono}</span> : null}
          <span className="pulso-panel-de-mesa-titulo">{titulo}</span>
          {conteo !== undefined ? (
            <span className="pulso-panel-de-mesa-conteo">{typeof conteo === "number" ? formatoConteo(conteo) : conteo}</span>
          ) : null}
        </>
      )}
      actions={acciones}
    >
      {/* Una región con nombre; cuando su contenido desborda se desplaza con el teclado y es parada de tabulador.
          Sin desborde no hay nada que desplazar y el tabulador no se detiene en una caja muda (A10). */}
      <div
        ref={cuerpo}
        className="pulso-panel-de-mesa-cuerpo"
        role="region"
        aria-label={nombre}
        aria-busy={ocupado || undefined}
        tabIndex={desborda ? 0 : undefined}
        data-qa-geometry-capacity="owned"
        {...(grupo ? { "data-qa-geometry-group": grupo, "data-qa-geometry-contract": "intrinsic" } : {})}
      >
        {children}
      </div>
      {pie ? <div className="pulso-panel-de-mesa-pie">{pie}</div> : null}
    </Panel>
  );
}

const useEfectoDeMedida = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Si el contenido del cuerpo desborda su alto (`scrollHeight > clientHeight`) y el cuerpo es quien se desplaza. Se re-evalúa cuando cambia el tamaño
 * del cuerpo o de sus hijos (ResizeObserver) y cuando entran o salen hijos.
 */
function useDesborde(ref: { current: HTMLElement | null }): boolean {
  const [desborda, setDesborda] = useState(false);
  useEfectoDeMedida(() => {
    const el = ref.current;
    if (!el) return;
    // Solo cuenta si el cuerpo es quien se desplaza: un consumidor que lo deja en `overflow: visible` cede el scroll
    // a otro dueño y el cuerpo no tiene nada que hacer con el teclado.
    const medir = () => {
      const seDesplaza = /(auto|scroll)/.test(getComputedStyle(el).overflowY);
      setDesborda(seDesplaza && el.scrollHeight > el.clientHeight + 1);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    const vigilar = () => {
      observador.disconnect();
      observador.observe(el);
      for (const hijo of Array.from(el.children)) observador.observe(hijo);
    };
    vigilar();
    const mutaciones = typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver(() => {
          vigilar();
          medir();
        });
    mutaciones?.observe(el, { childList: true });
    return () => {
      observador.disconnect();
      mutaciones?.disconnect();
    };
  }, [ref]);
  return desborda;
}
