/**
 * Pantalla completa del tablero o de un bloque con la Fullscreen API (plan, etapa
 * E5). No abre un diálogo propio: el navegador muestra el nodo a toda la pantalla
 * y Esc lo devuelve. Donde la API no existe (un iframe sin permiso, por ejemplo)
 * el botón no se muestra.
 *
 * Sin dependencias de la app: el visor publicado lo usa igual.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Maximize2, Minimize2 } from "../../../../../vendor/lucide-react";

/** ¿El documento permite pantalla completa? */
export function pantallaCompletaDisponible(doc: Document = document): boolean {
  return Boolean(doc.fullscreenEnabled && typeof doc.documentElement.requestFullscreen === "function");
}

/** El nodo que va a pantalla completa: una referencia, o lo que se encuentra desde el botón. */
export type ObjetivoDePantalla = RefObject<HTMLElement> | ((boton: HTMLElement) => HTMLElement | null);

function resolver(objetivo: ObjetivoDePantalla, boton: HTMLElement | null): HTMLElement | null {
  if (typeof objetivo === "function") return boton ? objetivo(boton) : null;
  return objetivo.current;
}

/** Estado y acción de la pantalla completa sobre un nodo. */
export function usePantallaCompleta(
  objetivo: ObjetivoDePantalla,
  boton: RefObject<HTMLElement>,
): { activa: boolean; disponible: boolean; alternar: () => void } {
  const [activa, setActiva] = useState(false);
  const disponible = typeof document !== "undefined" && pantallaCompletaDisponible();
  useEffect(() => {
    const cambio = () => {
      const el = resolver(objetivo, boton.current);
      setActiva(document.fullscreenElement !== null && document.fullscreenElement === el);
    };
    document.addEventListener("fullscreenchange", cambio);
    return () => document.removeEventListener("fullscreenchange", cambio);
  }, [objetivo, boton]);
  const alternar = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    const el = resolver(objetivo, boton.current);
    if (el) void el.requestFullscreen().catch(() => {});
  }, [objetivo, boton]);
  return { activa, disponible, alternar };
}

export type BotonPantallaCompletaProps = {
  objetivo: ObjetivoDePantalla;
  /** Con rótulo visible (cabecera) o solo ícono (acciones de un bloque). */
  conRotulo?: boolean;
  className?: string;
};

export function BotonPantallaCompleta({ objetivo, conRotulo = false, className }: BotonPantallaCompletaProps) {
  const boton = useRef<HTMLButtonElement>(null);
  const { activa, disponible, alternar } = usePantallaCompleta(objetivo, boton);
  if (!disponible) return null;
  const rotulo = activa ? "Salir de pantalla completa" : "Pantalla completa";
  const Icono = activa ? Minimize2 : Maximize2;
  return (
    <button
      ref={boton}
      type="button"
      className={className ?? "tb-lector-boton"}
      onClick={alternar}
      aria-pressed={activa}
      aria-label={conRotulo ? undefined : rotulo}
      title={conRotulo ? undefined : rotulo}
      data-exportar="no"
    >
      <Icono size={14} aria-hidden="true" />
      {conRotulo ? <span>{rotulo}</span> : null}
    </button>
  );
}
