/**
 * Hoja de una pestaña de Datos o de Publicación: una sola superficie (el `Panel`
 * del kit) con secciones planas dentro, separadas por un filete, como las del
 * inspector de Diseño. Cada sección lleva un ícono del trazo y el tamaño del
 * editor, su título, una cuenta opcional y, a la derecha, sus acciones.
 *
 * `ColumnasDeHoja` pone dos secciones lado a lado con un filete vertical; en
 * escritorio compacto pasan a una columna.
 */

import { useEffect, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Panel } from "../../../../../components/Panel";
import type { LucideIcon } from "../../../../../vendor/lucide-react";
import "./controles.css";

/** Ancho bajo el cual las columnas de la hoja pasan a una sola (el mismo de `controles.css`). */
const ANCHO_DE_UNA_COLUMNA = "(max-width: 1100px)";

function useUnaColumna(): boolean {
  const [una, setUna] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(ANCHO_DE_UNA_COLUMNA).matches : false));
  useEffect(() => {
    const m = window.matchMedia?.(ANCHO_DE_UNA_COLUMNA);
    if (!m) return undefined;
    const cambio = () => setUna(m.matches);
    cambio();
    m.addEventListener("change", cambio);
    return () => m.removeEventListener("change", cambio);
  }, []);
  return una;
}

/** `grupo` declara las secciones de la hoja como una colección de altura propia (Contrato de Superficie, C1). */
export function Hoja({ children, className, grupo, ...rest }: { children: ReactNode; className?: string; grupo?: string } & Omit<ComponentPropsWithoutRef<"section">, "title" | "className" | "children">) {
  return (
    <Panel noPadding className={`tablero-hoja${className ? ` ${className}` : ""}`} {...(grupo ? { "data-qa-geometry-group": grupo, "data-qa-geometry-contract": "intrinsic" } : {})} {...rest}>
      {children}
    </Panel>
  );
}

export type SeccionDeHojaProps = {
  titulo: string;
  icono?: LucideIcon;
  /** Cuenta junto al título ("3 de 22"). */
  cuenta?: ReactNode;
  /** Controles de la sección, a la derecha del título. */
  acciones?: ReactNode;
  /**
   * Grupo geométrico del contenido de la sección (Contrato de Superficie, C1). Se declara en el cuerpo, no en la
   * sección: así la cabecera no cuenta como un miembro con capacidad sin usar.
   */
  grupo?: string;
  contrato?: "equal" | "intrinsic";
  children: ReactNode;
  className?: string;
} & Omit<ComponentPropsWithoutRef<"section">, "title" | "className" | "children">;

export function SeccionDeHoja({ titulo, icono: Icono, cuenta, acciones, grupo, contrato = "intrinsic", children, className, ...rest }: SeccionDeHojaProps) {
  return (
    <section className={`tablero-hoja-sec${className ? ` ${className}` : ""}`} {...rest}>
      <header className="tablero-hoja-cab">
        {Icono ? <Icono className="tablero-hoja-icono" size={15} strokeWidth={1.75} aria-hidden="true" /> : null}
        <h3 className="tablero-hoja-tit">{titulo}</h3>
        {cuenta !== undefined && cuenta !== null ? <span className="tablero-hoja-cuenta">{cuenta}</span> : null}
        {acciones ? <span className="tablero-hoja-acciones">{acciones}</span> : null}
      </header>
      <div className="tablero-hoja-cuerpo" {...(grupo ? { "data-qa-geometry-group": grupo, "data-qa-geometry-contract": contrato } : {})}>
        {children}
      </div>
    </section>
  );
}

/**
 * Dos columnas de una misma hoja. Con `grupo` se declaran como un par de marco igual (C2): comparten alto porque
 * el filete que las separa recorre la hoja, y el vacío bajo la más corta es capacidad de la hoja (C3), así que cada
 * columna debe llevar `data-qa-geometry-capacity="owned"`. En una sola columna el contrato pasa a altura propia.
 */
export function ColumnasDeHoja({ children, proporcion = "pares", grupo, ...rest }: { children: ReactNode; proporcion?: "pares" | "ancha"; grupo?: string } & Omit<ComponentPropsWithoutRef<"div">, "className" | "children">) {
  // En una sola columna (escritorio compacto) dejan de ser un par: cada sección mide lo que pide su contenido.
  const unaColumna = useUnaColumna();
  return (
    <div className="tablero-hoja-cols" data-proporcion={proporcion} {...(grupo ? { "data-qa-geometry-group": grupo, "data-qa-geometry-contract": unaColumna ? "intrinsic" : "equal" } : {})} {...rest}>
      {children}
    </div>
  );
}
