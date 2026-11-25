/**
 * Lo que solo la app pone en la sala de Presentar (`SalaEnVivo.tsx`), porque solo ella tiene motor y documento: el menú
 * de una opción del gráfico, la tarjeta de diferencias abierta en vivo, la pregunta antes de declarar un filtro y el nombre
 * de "Guardar como escena". La app los inyecta desde `EscenarioConVivo.tsx`; el tablero publicado monta la misma sala sin
 * ellos y no los carga (revisión de contratos, K7).
 *
 * Sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, type KeyboardEvent } from "react";
import { ZONA_DE_FOCO } from "../escenas/disposicion";
import { ANCHO_DE_LA_TARJETA, CLAVE_DE_LA_TARJETA, type LateralDeEscena } from "../escenas/lateral";
import { ZONA } from "../escenas/reparto";
import { TarjetaDeDiferencias } from "../escenas/TarjetaDeDiferencias";
import { unirRects, type Rect } from "./opcion/colocacion";
import { MenuDeOpcion } from "./opcion/MenuDeOpcion";
import type { PropsDeDeclarar, PropsDelMenuDeLaOpcion, TarjetaEnLaSala } from "./SalaEnVivo";

/** El nombre de la acción que guarda lo que se ve como una escena del guion. */
export const GUARDAR_COMO_ESCENA = "Guardar como escena";

/** Un valor dentro de un selector de atributo entre comillas dobles. */
const escaparAtributo = (v: string) => v.replace(/["\\]/g, "\\$&");

const rectDe = (e: Element): Rect => {
  const r = e.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

/**
 * El menú de una opción, junto a ella (sus formas en el gráfico: rótulo, barra y cifra; segmento y leyenda), dentro del
 * escenario. Se mide al dibujar, con la escena quieta.
 */
export function MenuDeLaOpcion({ menu, origen, alElegir, alCerrar }: PropsDelMenuDeLaOpcion) {
  if (!origen || !origen.elemento.isConnected) return null;
  const contenedor = origen.elemento.closest(".tb-pres-lamina");
  const marco = origen.elemento.closest(".tb-esc-marco");
  if (!contenedor || !marco) return null;
  const slot = origen.elemento.closest(".tb-esc-bloque");
  const ancla = origen.elemento.closest<HTMLElement>("[data-ancla]");
  const formas = [origen.elemento, ...(ancla && slot ? [...slot.querySelectorAll(`[data-ancla="${escaparAtributo(ancla.dataset.ancla ?? "")}"]`)] : [])];
  const unida = unirRects(formas.map(rectDe));
  if (!unida) return null;
  return <MenuDeOpcion modelo={menu} ancla={unida} limite={rectDe(marco)} contenedor={rectDe(contenedor)} punto={origen.punto} alElegir={alElegir} alCerrar={alCerrar} />;
}

/** La tarjeta de diferencias abierta en vivo, como columna lateral de la escena. */
export function lateralDeLaTarjeta({ tarjeta, enFoco, alFicha, alCerrar }: TarjetaEnLaSala): LateralDeEscena {
  return {
    clave: CLAVE_DE_LA_TARJETA,
    ancho: ANCHO_DE_LA_TARJETA,
    nodo: <TarjetaDeDiferencias tarjeta={tarjeta.tarjeta} carga={tarjeta.carga} fichas={tarjeta.fichas} opcion={tarjeta.opcion} alto={enFoco ? ZONA_DE_FOCO.h : ZONA.h} enFoco={enFoco} alFicha={alFicha} alCerrar={alCerrar} />,
  };
}

/**
 * La pregunta antes de guardar una escena con un filtro que el tablero todavía no declara. Recibe el foco al abrirse y, al
 * cerrarse, lo devuelve a quien la abrió. Tab da la vuelta entre sus dos botones.
 */
export function PreguntaDeDeclarar({ texto, alAceptar, alCancelar }: PropsDeDeclarar) {
  const confirmar = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmar.current?.focus();
    return () => {
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, []);
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const botones = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const i = botones.findIndex((b) => b === document.activeElement);
    const j = e.shiftKey ? (i <= 0 ? botones.length - 1 : i - 1) : i >= botones.length - 1 ? 0 : i + 1;
    e.preventDefault();
    botones[j]?.focus();
  };
  return (
    <div className="tb-vivo-declarar" role="alertdialog" aria-label={GUARDAR_COMO_ESCENA} aria-describedby="tb-vivo-declarar-txt" onKeyDown={alTeclear}>
      <p id="tb-vivo-declarar-txt">{texto}</p>
      <div className="tb-vivo-declarar-acciones">
        <button type="button" className="tb-vivo-b is-primario" ref={confirmar} onClick={alAceptar}>
          Declarar y guardar
        </button>
        <button type="button" className="tb-vivo-b" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
