/**
 * Menú contextual del lienzo (prototipo, `abrirMenu` y `abrirMenuPagina`): se abre
 * junto al puntero (clic derecho) o bajo el botón que lo pidió, con el material del
 * popover del kit (`pulso-popover`). Lo comparten el menú del bloque y el de la página.
 *
 * Teclado: el foco entra en la primera opción; flechas, Inicio y Fin recorren; Esc
 * cierra y devuelve el foco a quien abrió; Tab cierra. Un clic fuera cierra. Una
 * opción apagada sigue en el recorrido del teclado, con su causa a la vista.
 * Una opción puede abrir un submenú en el mismo lugar, con "Volver" arriba.
 *
 * Sin `?panel=` en la dirección: el menú se abre con un clic y se cierra al recargar,
 * como los demás menús de la app.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as EventoDeTeclado } from "react";
import { createPortal } from "react-dom";

import { ChevronLeft, ChevronRight, type LucideIcon } from "../../../../vendor/lucide-react";

export type OpcionDeMenu = {
  id: string;
  texto: string;
  icono?: LucideIcon;
  /** Tecla que hace lo mismo, ya escrita para el sistema ("⌘D" o "Ctrl+D", "Supr"). */
  atajo?: string;
  peligro?: boolean;
  /** Apagada sin texto propio: la causa la dice el rótulo de su grupo. */
  deshabilitada?: boolean;
  /** Apagada por esta causa, que se lee bajo su nombre. */
  causa?: string;
  /** Abre un submenú en lugar de ejecutar algo. */
  submenu?: { titulo: string; grupos: GrupoDeMenu[] };
  alElegir?: () => void;
};

export type GrupoDeMenu = { id: string; rotulo?: string; opciones: OpcionDeMenu[] };

export type MenuFlotanteProps = {
  /** Dónde se abre: el punto del clic derecho o el rectángulo del botón que lo abrió. */
  lugar: { x: number; y: number } | DOMRect;
  ariaLabel: string;
  grupos: GrupoDeMenu[];
  /** `devolverFoco`: Esc o una opción elegida; un clic fuera o Tab no lo devuelven. */
  alCerrar: (devolverFoco: boolean) => void;
};

const MARGEN = 8;

const apagada = (o: OpcionDeMenu) => o.deshabilitada === true || o.causa !== undefined;

function esRect(l: MenuFlotanteProps["lugar"]): l is DOMRect {
  return "width" in l;
}

export function MenuFlotante({ lugar, ariaLabel, grupos, alCerrar }: MenuFlotanteProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const [sub, setSub] = useState<OpcionDeMenu["submenu"] | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const visibles = sub ? sub.grupos : grupos;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const ancho = window.innerWidth;
    const alto = window.innerHeight;
    let x: number;
    let y: number;
    if (esRect(lugar)) {
      // Bajo el botón, por su borde derecho; si por ahí se sale de la ventana, por el izquierdo.
      x = Math.min(ancho - w - MARGEN, lugar.right - w >= MARGEN ? lugar.right - w : lugar.left);
      y = lugar.bottom + 6 + h > alto ? lugar.top - h - 6 : lugar.bottom + 6;
    } else {
      x = Math.min(ancho - w - MARGEN, lugar.x);
      y = Math.min(alto - h - MARGEN, lugar.y);
    }
    setPos({ x: Math.max(MARGEN, x), y: Math.max(MARGEN, y) });
  }, [lugar, sub]);

  // El foco entra en la primera opción al abrir y al cambiar de submenú. Espera a que el menú tenga su lugar: antes
  // está oculto (`visibility`) y el navegador no enfoca lo que no se ve.
  const colocado = pos !== null;
  useEffect(() => {
    if (colocado) ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [sub, colocado]);

  useEffect(() => {
    const alBajar = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      alCerrar(false);
    };
    document.addEventListener("pointerdown", alBajar, true);
    return () => document.removeEventListener("pointerdown", alBajar, true);
  }, [alCerrar]);

  const alTeclear = (e: EventoDeTeclado<HTMLDivElement>) => {
    const opciones = [...(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const i = opciones.indexOf(document.activeElement as HTMLButtonElement);
    const ir = (n: number) => opciones[(n + opciones.length) % opciones.length]?.focus();
    if (e.key === "ArrowDown") ir(i + 1);
    else if (e.key === "ArrowUp") ir(i - 1);
    else if (e.key === "Home") ir(0);
    else if (e.key === "End") ir(opciones.length - 1);
    else if (e.key === "Escape") {
      if (sub) setSub(null);
      else alCerrar(true);
    } else if (e.key === "Tab") {
      alCerrar(false);
      return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const elegir = (o: OpcionDeMenu) => {
    if (apagada(o)) return;
    if (o.submenu) {
      setSub(o.submenu);
      return;
    }
    alCerrar(true);
    o.alElegir?.();
  };

  return createPortal(
    <div
      ref={ref}
      className="pulso-popover tablero-menu"
      role="menu"
      aria-label={sub ? sub.titulo : ariaLabel}
      onKeyDown={alTeclear}
      onContextMenu={(e) => e.preventDefault()}
      style={{ position: "fixed", left: 0, top: 0, transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined, visibility: pos ? "visible" : "hidden" }}
    >
      {sub ? (
        <div className="tablero-menu-grupo" role="group">
          <button type="button" role="menuitem" className="tablero-menu-opcion" onClick={() => setSub(null)}>
            <ChevronLeft size={15} aria-hidden="true" />
            <span className="tablero-menu-texto">{sub.titulo}</span>
          </button>
        </div>
      ) : null}
      {visibles.map((g) => (
        <div key={g.id} className="tablero-menu-grupo" role="group" aria-label={g.rotulo}>
          {g.rotulo ? <span className="tablero-menu-rotulo" aria-hidden="true">{g.rotulo}</span> : null}
          {g.opciones.map((o) => {
            const Icono = o.icono;
            const idCausa = o.causa ? `${id}-${g.id}-${o.id}` : undefined;
            return (
              <button
                key={o.id}
                type="button"
                role="menuitem"
                className={`tablero-menu-opcion${o.peligro ? " is-peligro" : ""}`}
                aria-disabled={apagada(o) || undefined}
                aria-describedby={idCausa}
                aria-haspopup={o.submenu ? "menu" : undefined}
                onClick={() => elegir(o)}
              >
                {Icono ? <Icono size={15} aria-hidden="true" /> : <span className="tablero-menu-sin-icono" aria-hidden="true" />}
                <span className="tablero-menu-texto">
                  {o.texto}
                  {o.causa ? <small id={idCausa} className="tablero-menu-causa" aria-hidden="true">{o.causa}</small> : null}
                </span>
                {o.atajo ? <kbd className="tablero-menu-atajo">{o.atajo}</kbd> : null}
                {o.submenu ? <ChevronRight size={14} aria-hidden="true" className="tablero-menu-flecha" /> : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>,
    document.body,
  );
}
