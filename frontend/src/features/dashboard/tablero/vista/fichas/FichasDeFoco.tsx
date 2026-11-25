/**
 * Fila de fichas de condición del marco de un gráfico en foco (diseño, secciones 3 y 6; prototipo, `fichas.js` y `5-foco.css`).
 * Cada ficha es estado y mando: abre su lista o se conmuta. Apagada, dice su causa al pulsarla.
 *
 * Comparando, junto a "Comparar por" van la forma y los grupos del gráfico comparado (`FichasDeComparado.tsx`, "Ver como"),
 * y al final de la fila el reparto entre gráfico y tabla (Gráfico, Ambos, Tabla).
 *
 * Si los valores no caben, "Otro filtro" y "Al lado" quedan en su icono, con su nombre al pasar el puntero o enfocarlas; si
 * ni así caben, también la forma y los grupos. Sin
 * `alPulsar` (la capa que sale) solo se ven. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (lo
 * monta la capacidad en vivo de la app; el visor no lo carga).
 */

import { Fragment, useLayoutEffect, useRef } from "react";
import { ArrowLeftRight, ChevronDown, Columns2, Filter, Plus, Sigma } from "../../../../../vendor/lucide-react";
import { FichasDeComparado, RepartoDeComparado, useClaveEnFoco } from "./FichasDeComparado";
import type { FichaDeFoco, IconoDeFicha } from "./modeloDeFichas";
import "./fichas.css";

const ICONOS: Readonly<Record<IconoDeFicha, typeof Filter>> = { comparar: ArrowLeftRight, filtro: Filter, mas: Plus, lado: Columns2, total: Sigma };

export type FichasDeFocoProps = {
  fichas: readonly FichaDeFoco[];
  /** La ficha cuya lista está abierta. */
  abierta: string | null;
  alPulsar?: (clave: string, elemento: HTMLElement) => void;
};

export function FichasDeFoco({ fichas, abierta, alPulsar }: FichasDeFocoProps) {
  const fila = useRef<HTMLDivElement | null>(null);
  const claveComparada = useClaveEnFoco();
  const firma = `${fichas.map((f) => `${f.clave}=${f.valor ?? f.rotulo}`).join("|")}|${claveComparada ?? ""}`;
  useLayoutEffect(() => {
    const el = fila.current;
    if (!el) return undefined;
    // La fila no se desborda: primero ceden "Otro filtro" y "Al lado"; si no basta, también la forma y los grupos.
    const desborda = () => el.scrollWidth > el.clientWidth + 1 || [...el.querySelectorAll<HTMLElement>('.tb-esc-cond[data-ficha^="filtro:"] > .tb-esc-cond-txt')].some((t) => t.scrollWidth > t.clientWidth + 1);
    const medir = () => {
      el.removeAttribute("data-justa");
      if (!desborda()) return;
      el.setAttribute("data-justa", "");
      if (desborda()) el.setAttribute("data-justa", "mucho");
    };
    medir();
    const marco = el.closest(".tb-esc-marco");
    if (!marco || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(marco);
    return () => ro.disconnect();
  }, [firma]);
  return (
    <div ref={fila} className="tb-esc-conds" role="group" aria-label="Condiciones">
      {fichas.map((f, i) => {
        const Icono = ICONOS[f.icono];
        const apagada = f.causa !== null && !f.llena;
        const texto = f.valor ?? f.rotulo;
        return (
          <Fragment key={f.clave}>
          <button
            type="button"
            className="tb-esc-cond"
            data-ficha={f.clave}
            data-llena={f.llena ? "" : undefined}
            data-empuja={f.derecha && !fichas[i - 1]?.derecha ? "" : undefined}
            aria-label={texto}
            aria-disabled={apagada || undefined}
            aria-pressed={f.lista || !f.hecho ? undefined : f.llena}
            aria-haspopup={f.lista ? "menu" : undefined}
            aria-expanded={f.lista ? abierta === f.clave : undefined}
            title={f.causa ?? (f.valor ? f.valor : undefined)}
            onClick={alPulsar ? (e) => alPulsar(f.clave, e.currentTarget) : undefined}
          >
            <Icono aria-hidden="true" />
            <span className="tb-esc-cond-txt" data-reserva={f.reserva}>
              {texto}
            </span>
            {f.hecho ? <i className="tb-esc-cond-sw" aria-hidden="true" /> : f.lista ? <ChevronDown aria-hidden="true" className="is-fin" /> : null}
          </button>
          {f.clave === "comparar" && f.llena ? <FichasDeComparado clave={claveComparada} /> : null}
          </Fragment>
        );
      })}
      <RepartoDeComparado clave={claveComparada} />
    </div>
  );
}
