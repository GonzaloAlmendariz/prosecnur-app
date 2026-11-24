/**
 * "Más" en la barra de Presentar (diseño del gráfico en foco, sección 3, "Barra"): lo que no se usa en cada escena. Una
 * acción que no aplica se ve apagada y dice su causa debajo.
 *
 * Menú con el material del de una opción (`opcion/menu.css`): las flechas lo recorren, Intro o Espacio eligen, Esc y Tab lo
 * cierran. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (lo monta la capacidad en vivo de
 * la app; el visor no lo carga).
 */

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import type { Undo2 } from "../../../../vendor/lucide-react";
import "./opcion/menu.css";

export type AccionDeMas = {
  clave: string;
  texto: string;
  Icono: typeof Undo2;
  /** Tecla que la hace. */
  tecla?: string;
  causa: string | null;
  pulsada?: boolean;
  hacer: () => void;
};

export type MenuDeMasProps = {
  acciones: readonly AccionDeMas[];
  /** Cierra el menú; `devolverFoco`, a su botón. */
  alCerrar: (devolverFoco: boolean) => void;
};

export function MenuDeMas({ acciones, alCerrar }: MenuDeMasProps) {
  const menu = useRef<HTMLDivElement | null>(null);
  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? [])];
  useLayoutEffect(() => {
    menu.current?.querySelector<HTMLElement>("[data-nav]")?.focus({ preventScroll: true });
  }, []);
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const l = items();
    const i = l.findIndex((n) => n === document.activeElement);
    const ir = (j: number) => l[((j % l.length) + l.length) % l.length]?.focus({ preventScroll: true });
    let atendida = true;
    if (e.key === "ArrowDown") ir(i + 1);
    else if (e.key === "ArrowUp") ir(i - 1);
    else if (e.key === "Home") ir(0);
    else if (e.key === "End") ir(-1);
    else if (e.key === "Escape") alCerrar(true);
    else {
      atendida = false;
      if (e.key === "Tab") alCerrar(false);
    }
    if (atendida) e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div ref={menu} className="tb-menu tb-sala-mas" role="menu" aria-label="Más" onKeyDown={tecla}>
      <div className="tb-menu-panel">
        <div className="tb-menu-grupo">
          {acciones.map((a) => (
            <button
              key={a.clave}
              type="button"
              role={a.pulsada === undefined ? "menuitem" : "menuitemcheckbox"}
              aria-checked={a.pulsada}
              className="tb-menu-item"
              aria-disabled={a.causa !== null || undefined}
              data-nav=""
              tabIndex={-1}
              onClick={() => {
                if (a.causa !== null) return;
                alCerrar(false);
                a.hacer();
              }}
            >
              <a.Icono size={15} aria-hidden="true" className="tb-menu-ico" />
              <span className="tb-menu-txt">
                {a.texto}
                {a.causa ? <span className="tb-sala-causa">{a.causa}</span> : null}
              </span>
              {a.tecla ? <kbd className="tb-sala-tecla">{a.tecla}</kbd> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
