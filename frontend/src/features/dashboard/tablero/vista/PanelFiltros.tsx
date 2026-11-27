/**
 * Filtros del lector en un panel lateral (Vista previa y tablero publicado). Reemplaza a la barra de arriba de la página
 * (`BarraFiltros`) en esos dos sitios: para cambiar un filtro desde un gráfico de más abajo ya no hay que subir.
 *
 * Cerrado, es una franja angosta a la izquierda, quieta al desplazar la página (sticky dentro del tablero), con el embudo,
 * "Filtros" y, con filtros activos, una cifra con cuántos son. Los valores no van en la franja (en 72 px un nombre largo
 * se partía a mitad de palabra): están en el nombre accesible, en el título y en el panel. La franja entera es el botón
 * que abre el panel (`aria-expanded`).
 *
 * Abierto, el panel cubre la franja y se despliega encima de los gráficos, sin empujar la página: cada filtro con sus
 * opciones a la vista (`ControlDelFiltro`, la misma lógica de la barra) y "Comparar por" debajo de un filete. Se cierra al
 * elegir, con un clic fuera o con Escape; al elegir y con Escape el foco vuelve a la franja. Con movimiento reducido
 * aparece de una vez (`panelFiltros.css`).
 *
 * El filtro activo y la comparación los guarda quien monta, en la dirección. Sin store: el único estado es si está abierto.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Filter, X } from "../../../../vendor/lucide-react";
import type { FiltroActivo } from "../modelo/contratoVista";
import { ControlDelFiltro, filtrosElegibles, rotuloDelFiltro, rotulosDeLaBarra, siguienteFiltro, type FiltroDeLaBarra } from "./BarraFiltros";
import { altoDelPanel, filtrosALaVista } from "./filtrosALaVista";
import "./barraFiltros.css";
import "./panelFiltros.css";

export type PanelFiltrosProps = {
  filtros: FiltroDeLaBarra[];
  activo: FiltroActivo;
  cruzarDos: boolean;
  alCambiar: (f: FiltroActivo) => void;
  minimo?: number;
  proteccion?: "aviso" | "estricta";
  /** Ficha de lo fijado con un clic (`FichaDelResaltado`): flota junto a la franja y la acompaña al desplazar. */
  resaltado?: ReactNode;
  /** "Comparar por" del lector (`CompararPor.tsx`), dentro del panel, después de los filtros. */
  comparar?: ReactNode;
};

/** El fondo de lo que se ve: el del primer ancestro que desplaza o, si no hay, el de la ventana. */
function fondoVisible(el: HTMLElement): number {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) return Math.min(window.innerHeight, p.getBoundingClientRect().bottom);
  }
  return window.innerHeight;
}

export function PanelFiltros({ filtros: declarados, activo, cruzarDos, alCambiar, minimo = 5, proteccion = "aviso", resaltado, comparar }: PanelFiltrosProps) {
  const filtros = useMemo(() => filtrosElegibles(declarados, proteccion), [declarados, proteccion]);
  const rotulos = useMemo(() => rotulosDeLaBarra(filtros), [filtros]);
  const aLaVista = filtrosALaVista(filtros, activo, rotulos);
  const enUnaLinea = aLaVista.map((f) => `${f.rotulo}: ${f.valor}`).join("; ");
  const lleno = cruzarDos && activo.length >= 2;
  const [abierto, setAbierto] = useState(false);
  const [alto, setAlto] = useState<number | null>(null);
  const riel = useRef<HTMLDivElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const idHoja = useId();

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) disparador.current?.focus();
  }, []);

  // Al abrir: el alto que le cabe hasta el fondo de lo visible y el foco en la opción elegida del primer filtro.
  useLayoutEffect(() => {
    if (!abierto) return undefined;
    const medir = () => {
      const el = hoja.current;
      if (el) setAlto(altoDelPanel(el.getBoundingClientRect().top, fondoVisible(el)));
    };
    medir();
    const primera = hoja.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]:not(:disabled)') ?? hoja.current?.querySelector<HTMLElement>("button:not(:disabled)");
    primera?.focus({ preventScroll: true });
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [abierto]);

  // Escape cierra y devuelve el foco; un clic fuera de la franja y del panel cierra sin mover el foco.
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") cerrar(true);
    };
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && !hoja.current?.contains(t) && !riel.current?.contains(t)) cerrar(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto, cerrar]);

  // Elegir una opción (de un filtro o de "Comparar por") cierra el panel; las flechas cambian sin cerrarlo. Se escucha en
  // la hoja, después del clic de la opción, que es la que filtra.
  useEffect(() => {
    const el = hoja.current;
    if (!el) return undefined;
    const alClic = (e: globalThis.MouseEvent) => {
      const opcion = (e.target as Element | null)?.closest<HTMLButtonElement>('[role="radio"]');
      if (opcion && !opcion.disabled) cerrar(true);
    };
    el.addEventListener("click", alClic);
    return () => el.removeEventListener("click", alClic);
  }, [cerrar, filtros.length]);

  // Sin filtros declarados no hay franja: solo la ficha de lo fijado, si la hay.
  if (!filtros.length) {
    return resaltado ? (
      <div className="tb-panel-filtros" data-sin-riel="">
        <div className="tb-panel-filtros-resaltado">{resaltado}</div>
      </div>
    ) : null;
  }

  return (
    <div className="tb-panel-filtros" data-abierto={abierto || undefined} data-exportar="no">
      <div className="tb-panel-filtros-riel" ref={riel}>
        <button
          ref={disparador}
          type="button"
          className="tb-panel-filtros-disparador"
          aria-expanded={abierto}
          aria-controls={idHoja}
          onClick={() => (abierto ? cerrar(false) : setAbierto(true))}
        >
          <Filter size={16} aria-hidden="true" />
          <span className="tb-panel-filtros-nombre">Filtros</span>
          {aLaVista.length ? (
            <>
              <span className="tb-panel-filtros-cuenta" aria-hidden="true" title={enUnaLinea}>
                {aLaVista.length}
              </span>
              <span className="tb-solo-lector">{`, ${enUnaLinea}`}</span>
            </>
          ) : null}
        </button>
      </div>
      <div
        ref={hoja}
        id={idHoja}
        className="tb-panel-filtros-hoja"
        role="group"
        aria-label="Filtros"
        style={alto ? ({ "--tb-panel-alto": `${alto}px` } as CSSProperties) : undefined}
      >
        <div className="tb-panel-filtros-cab">
          <Filter size={16} aria-hidden="true" />
          <span>Filtros</span>
          <button type="button" className="tb-panel-filtros-cerrar" aria-label="Cerrar filtros" onClick={() => cerrar(true)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="tb-filtros tb-panel-filtros-cuerpo" data-ampliada="" data-qa-geometry-group="filtros-panel" data-qa-geometry-contract="intrinsic">
          {filtros.map((f) => {
            const elegido = activo.find((a) => a.variable === f.variable)?.codigo ?? null;
            return (
              <div key={f.variable} className="tb-filtros-slot">
                <ControlDelFiltro
                  filtro={f}
                  minimo={minimo}
                  rotulo={rotulos.get(f.variable) ?? rotuloDelFiltro(f)}
                  elegido={elegido}
                  bloqueado={lleno && elegido === null}
                  elegir={(codigo) => alCambiar(siguienteFiltro(activo, f.variable, codigo, cruzarDos))}
                />
              </div>
            );
          })}
          {comparar ? <div className="tb-filtros-comparar">{comparar}</div> : null}
        </div>
        {activo.length ? (
          <button
            type="button"
            className="tb-filtros-quitar tb-panel-filtros-quitar"
            onClick={() => {
              alCambiar([]);
              cerrar(true);
            }}
          >
            <X size={13} aria-hidden="true" />
            Quitar filtros
          </button>
        ) : null}
      </div>
      {resaltado ? <div className="tb-panel-filtros-resaltado">{resaltado}</div> : null}
    </div>
  );
}
