/**
 * "Más" en la barra de Presentar (diseño del gráfico en foco, sección 3, "Barra"): lo que no se usa en cada escena. Una
 * acción que no aplica se ve apagada y dice su causa debajo. El mismo menú sirve a "Ajustes" (el engranaje), con sus
 * grupos rotulados y elecciones de una entre varias (`radio`).
 *
 * Menú con el material del de una opción (`opcion/menu.css`): las flechas lo recorren, Intro o Espacio eligen, Esc y Tab lo
 * cierran. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (lo monta la capacidad en vivo de
 * la app; el visor no lo carga).
 */

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Check, type Undo2 } from "../../../../vendor/lucide-react";
import "./opcion/menu.css";

export type AccionDeMas = {
  clave: string;
  texto: string;
  Icono: typeof Undo2;
  /** Tecla que la hace. */
  tecla?: string;
  causa: string | null;
  pulsada?: boolean;
  /** Con `pulsada`, una elección de una entre varias de su grupo (`menuitemradio`). */
  radio?: boolean;
  hacer: () => void;
};

/** Un grupo del menú, con su rótulo si lo tiene. */
export type GrupoDeMas = { clave: string; rotulo?: string; acciones: readonly AccionDeMas[] };

export type MenuDeMasProps = {
  /** Las acciones de un solo grupo sin rótulo ("Más"). */
  acciones?: readonly AccionDeMas[];
  /** O varios grupos ("Ajustes"). */
  grupos?: readonly GrupoDeMas[];
  /** Nombre accesible del menú. */
  etiqueta?: string;
  /** Clase de lugar ("tb-sala-mas" por omisión: sobre el botón "Más"). */
  lugar?: string;
  /** Cierra el menú; `devolverFoco`, a su botón. */
  alCerrar: (devolverFoco: boolean) => void;
};

export function MenuDeMas({ acciones = [], grupos, etiqueta = "Más", lugar = "tb-sala-mas", alCerrar }: MenuDeMasProps) {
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
  const lista: readonly GrupoDeMas[] = grupos ?? [{ clave: "mas", acciones }];
  return (
    <div ref={menu} className={`tb-menu ${lugar}`} role="menu" aria-label={etiqueta} onKeyDown={tecla}>
      <div className="tb-menu-panel">
        {lista.map((g) => (
          <div key={g.clave} className="tb-menu-grupo" role="group" aria-label={g.rotulo}>
            {g.rotulo ? (
              <span className="tb-menu-rotulo" aria-hidden="true">
                {g.rotulo}
              </span>
            ) : null}
            {g.acciones.map((a) => (
              <button
                key={a.clave}
                type="button"
                role={a.pulsada === undefined ? "menuitem" : a.radio ? "menuitemradio" : "menuitemcheckbox"}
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
                {/* Lo elegido se marca con un visto; su nombre queda en la tinta de siempre (no se lee como apagado). */}
                {a.pulsada ? <Check size={15} aria-hidden="true" className="tb-sala-elegida" /> : null}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
