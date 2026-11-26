/**
 * Selector de ancho de la Vista previa en la barra del módulo (auditoría del editor, E16; prototipo aprobado,
 * `app.js`, "Ancho de pantalla"): escritorio, tableta y teléfono, como íconos con su nombre accesible y su ayuda.
 * Ocupa el lugar de "Biblioteca", que en la Vista previa no aplica.
 *
 * En una barra angosta (`barra.css`, bajo 1080 px de barra) los tres íconos no caben junto a "Grabar escena": quedan
 * en un menú, con el ícono del ancho elegido en el botón. Se dibujan las dos formas y la hoja muestra una sola.
 */

import { useEffect, useRef, useState, type KeyboardEvent as EventoDeTeclado } from "react";
import { createPortal } from "react-dom";

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Tooltip } from "../../../../components/Tooltip";
import { Check, ChevronDown, Monitor, Smartphone, Tablet, type LucideIcon } from "../../../../vendor/lucide-react";
import { ANCHOS_DE_LA_VISTA_PREVIA, NOMBRE_DEL_ANCHO, useAnchoDeLaVistaPrevia, type AnchoDeLaVistaPrevia } from "./anchoDeLaVistaPrevia";
import "../editor/controles/controles.css";

const ICONO: Readonly<Record<AnchoDeLaVistaPrevia, LucideIcon>> = { escritorio: Monitor, tableta: Tablet, telefono: Smartphone };

const elegir = (a: AnchoDeLaVistaPrevia) => useAnchoDeLaVistaPrevia.getState().elegir(a);

export function SelectorDeAncho() {
  const ancho = useAnchoDeLaVistaPrevia((s) => s.ancho);
  return (
    <>
      <GlidingRadioGroup
        value={ancho}
        options={ANCHOS_DE_LA_VISTA_PREVIA}
        getOptionValue={(a) => a}
        getOptionProps={(a) => ({ "aria-label": NOMBRE_DEL_ANCHO[a], className: `tablero-barra-ancho-${a}` })}
        onValueChange={elegir}
        className="tablero-seg is-compacto tablero-barra-ancho"
        aria-label="Ancho de pantalla"
      >
        {(a) => {
          const Icono = ICONO[a];
          return (
            <Tooltip texto={NOMBRE_DEL_ANCHO[a]}>
              <span className="tablero-barra-ancho-icono">
                <Icono size={15} aria-hidden="true" />
              </span>
            </Tooltip>
          );
        }}
      </GlidingRadioGroup>
      <MenuDeAncho ancho={ancho} />
    </>
  );
}

/** El ancho en un menú: el botón muestra el elegido y la lista los tres, con el elegido marcado. */
export function MenuDeAncho({ ancho }: { ancho: AnchoDeLaVistaPrevia }) {
  const [lugar, setLugar] = useState<{ derecha: number; arriba: number } | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const lista = useRef<HTMLDivElement | null>(null);
  const Icono = ICONO[ancho];

  const cerrar = (devolver: boolean) => {
    setLugar(null);
    if (devolver) boton.current?.focus();
  };

  useEffect(() => {
    if (!lugar) return;
    lista.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const fuera = (e: PointerEvent) => {
      const destino = e.target;
      if (!(destino instanceof Node)) return;
      if (!lista.current?.contains(destino) && !boton.current?.contains(destino)) setLugar(null);
    };
    document.addEventListener("pointerdown", fuera, true);
    return () => document.removeEventListener("pointerdown", fuera, true);
  }, [lugar]);

  const abrir = () => {
    const r = boton.current?.getBoundingClientRect();
    if (!r) return;
    setLugar({ derecha: Math.max(8, window.innerWidth - r.right), arriba: r.bottom + 6 });
  };

  const alTeclear = (e: EventoDeTeclado<HTMLDivElement>) => {
    const items = Array.from(lista.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") cerrar(true);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    else if (e.key === "Home" || e.key === "End") items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    else if (e.key === "Tab") {
      cerrar(false);
      return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <>
      <PulsoButton
        ref={boton}
        variant="secondary"
        size="sm"
        className="tablero-barra-herramienta tablero-barra-ancho-menu"
        aria-label={`Ancho de pantalla: ${NOMBRE_DEL_ANCHO[ancho]}`}
        ayuda="Ancho de pantalla"
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        onClick={() => (lugar ? cerrar(false) : abrir())}
      >
        <Icono size={15} aria-hidden="true" />
        <ChevronDown size={12} aria-hidden="true" />
      </PulsoButton>
      {lugar
        ? createPortal(
            <div
              ref={lista}
              className="pulso-popover tablero-menu tablero-barra-ancho-lista"
              role="menu"
              aria-label="Ancho de pantalla"
              style={{ position: "fixed", right: lugar.derecha, top: lugar.arriba }}
              onKeyDown={alTeclear}
            >
              {ANCHOS_DE_LA_VISTA_PREVIA.map((a) => {
                const IconoDe = ICONO[a];
                return (
                  <button
                    key={a}
                    type="button"
                    role="menuitemradio"
                    aria-checked={a === ancho}
                    tabIndex={a === ancho ? 0 : -1}
                    className="tablero-menu-opcion"
                    onClick={() => {
                      elegir(a);
                      cerrar(true);
                    }}
                  >
                    <IconoDe size={15} aria-hidden="true" />
                    <span className="tablero-menu-texto">{NOMBRE_DEL_ANCHO[a]}</span>
                    {a === ancho ? <Check size={14} aria-hidden="true" className="tablero-barra-ancho-marca" /> : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
