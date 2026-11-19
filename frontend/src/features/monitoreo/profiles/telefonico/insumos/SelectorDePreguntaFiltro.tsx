// Selector de la pregunta de un criterio del filtro de efectiva (19 nov 2026).
//
// Reemplaza al `<select>` nativo que listaba 86 rutas de Kobo en orden alfabético ("Assistance/rep_servicios",
// "dim_canal", "EDP"…). Aquí las preguntas van en el orden del formulario y agrupadas bajo el nombre de su
// sección, con búsqueda por texto. Mismo patrón combobox de ARIA que `PreguntaCombobox` de Carga: el
// disparador abre un popover en portal con un campo `role="combobox"` que controla un `role="listbox"`.

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search } from "../../../../../vendor/lucide-react";
import { agruparPorSeccion, ubicarPregunta, type PreguntaDeFiltro } from "./preguntasPorSeccion";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import "./selectorDePreguntaFiltro.css";

export type SelectorDePreguntaFiltroProps = {
  opciones: readonly PreguntaDeFiltro[];
  valor: string;
  onElegir: (valor: string) => void;
  disabled?: boolean;
  /** Nombre accesible del disparador ("Pregunta de la condición 2"). */
  ariaLabel: string;
};

const ANCHO_MIN_POPOVER = 360;
const ALTO_POPOVER = 380;

export function SelectorDePreguntaFiltro({ opciones, valor, onElegir, disabled = false, ariaLabel }: SelectorDePreguntaFiltroProps) {
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [cursor, setCursor] = useState(0);
  const [estilo, setEstilo] = useState<CSSProperties | null>(null);
  const disparador = useRef<HTMLButtonElement | null>(null);
  const popover = useRef<HTMLDivElement | null>(null);
  const campo = useRef<HTMLInputElement | null>(null);
  const lista = useRef<HTMLUListElement | null>(null);
  const id = useId();
  const listaId = `${id}-lista`;

  const bloques = useMemo(() => agruparPorSeccion(opciones, consulta), [opciones, consulta]);
  const planas = useMemo(() => bloques.flatMap((bloque) => bloque.preguntas), [bloques]);
  const elegida = useMemo(() => {
    if (!valor) return null;
    const opcion = opciones.find((o) => o.value === valor);
    return ubicarPregunta(opcion ?? { value: valor, label: valor });
  }, [opciones, valor]);

  const colocar = useCallback(() => {
    const el = disparador.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const ancho = Math.min(Math.max(ANCHO_MIN_POPOVER, r.width), window.innerWidth - 16);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - ancho - 8);
    const abajo = window.innerHeight - r.bottom - 8;
    const arriba = r.top - 8;
    const haciaArriba = abajo < ALTO_POPOVER && arriba > abajo;
    const alto = Math.min(ALTO_POPOVER, haciaArriba ? arriba : abajo);
    setEstilo(
      haciaArriba
        ? { left, width: ancho, bottom: window.innerHeight - r.top + 4, maxHeight: alto }
        : { left, width: ancho, top: r.bottom + 4, maxHeight: alto },
    );
  }, []);

  const abrir = () => {
    setConsulta("");
    const i = valor ? agruparPorSeccion(opciones).flatMap((b) => b.preguntas).findIndex((p) => p.value === valor) : -1;
    setCursor(Math.max(0, i));
    setAbierto(true);
  };

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    setEstilo(null);
    if (devolverFoco) disparador.current?.focus();
  }, []);

  const elegir = (value: string) => {
    onElegir(value);
    cerrar(true);
  };

  useLayoutEffect(() => {
    if (abierto) colocar();
  }, [abierto, colocar]);

  const posicionado = estilo !== null;
  useEffect(() => {
    if (abierto && posicionado) campo.current?.focus();
  }, [abierto, posicionado]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!popover.current?.contains(t) && !disparador.current?.contains(t)) cerrar(false);
    };
    const alDesplazar = (e: Event) => {
      if (e.target instanceof Node && popover.current?.contains(e.target)) return;
      cerrar(false);
    };
    const alRedimensionar = () => cerrar(false);
    document.addEventListener("mousedown", fuera);
    window.addEventListener("scroll", alDesplazar, true);
    window.addEventListener("resize", alRedimensionar);
    return () => {
      document.removeEventListener("mousedown", fuera);
      window.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alRedimensionar);
    };
  }, [abierto, cerrar]);

  useEffect(() => {
    if (!abierto) return;
    lista.current?.querySelector<HTMLElement>(`[data-indice="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [abierto, cursor, posicionado]);

  const alTeclear = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = planas.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (n === 0) return;
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setCursor((c) => (c + paso + n) % n);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      if (n > 0) setCursor(e.key === "Home" ? 0 : n - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const p = planas[cursor];
      if (p) elegir(p.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cerrar(true);
    } else if (e.key === "Tab") {
      cerrar(false);
    }
  };

  let indice = -1;

  return (
    <>
      <button
        ref={disparador}
        type="button"
        className={`mon-filtro-preg-disparador${valor ? "" : " is-vacio"}`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-label={`${ariaLabel}: ${elegida ? elegida.value : "sin elegir"}`}
        title={elegida ? elegida.value : undefined}
        disabled={disabled}
        onClick={() => (abierto ? cerrar(false) : abrir())}
      >
        {elegida ? (
          <span className="mon-filtro-preg-elegida">
            {elegida.seccion ? <span className="mon-filtro-preg-seccion">{elegida.seccion}</span> : null}
            <span className="mon-filtro-preg-nombre">{elegida.etiqueta || elegida.nombre}</span>
          </span>
        ) : (
          <span className="mon-filtro-preg-placeholder">Elegir pregunta</span>
        )}
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {abierto && estilo && createPortal(
        <div ref={popover} className="mon-filtro-preg-popover" style={estilo}>
          <label className="mon-filtro-preg-busqueda">
            <Search size={14} aria-hidden="true" />
            <input
              ref={campo}
              role="combobox"
              aria-expanded="true"
              aria-controls={listaId}
              aria-autocomplete="list"
              aria-activedescendant={planas[cursor] ? `${id}-op-${cursor}` : undefined}
              aria-label="Buscar la pregunta por su nombre, su texto o su sección"
              placeholder="Buscar pregunta o sección"
              value={consulta}
              onChange={(e) => {
                setConsulta(e.target.value);
                setCursor(0);
              }}
              onKeyDown={alTeclear}
            />
          </label>
          {planas.length === 0 ? (
            <EstadoVacio icono={<Search size={14} />} titulo={`Ninguna pregunta contiene "${consulta.trim()}"`} />
          ) : (
            <ul ref={lista} id={listaId} className="mon-filtro-preg-lista" role="listbox" aria-label="Preguntas del formulario">
              {bloques.map((bloque, numero) => (
                <li key={`${bloque.seccion}-${numero}`} role="presentation" className="mon-filtro-preg-bloque">
                  <span className="mon-filtro-preg-bloque-titulo" aria-hidden="true">
                    {bloque.seccion || "Sin sección"}
                  </span>
                  <ul role="group" aria-label={bloque.seccion || "Sin sección"}>
                    {bloque.preguntas.map((pregunta) => {
                      indice += 1;
                      const i = indice;
                      return (
                        <li
                          key={pregunta.value}
                          id={`${id}-op-${i}`}
                          data-indice={i}
                          role="option"
                          aria-selected={pregunta.value === valor}
                          className={`mon-filtro-preg-opcion${i === cursor ? " is-activa" : ""}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setCursor(i)}
                          onClick={() => elegir(pregunta.value)}
                        >
                          <span className="mon-filtro-preg-opcion-nombre">{pregunta.etiqueta || pregunta.nombre}</span>
                          {pregunta.etiqueta ? <span className="mon-filtro-preg-opcion-codigo">{pregunta.nombre}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
