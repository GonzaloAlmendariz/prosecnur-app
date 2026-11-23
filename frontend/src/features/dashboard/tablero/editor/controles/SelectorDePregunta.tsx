/**
 * Desplegable de preguntas del editor del tablero.
 *
 * El desplegable del kit (`PulsoSelect`) no agrupa ni busca, y una pregunta
 * larga le partía el disparador en dos renglones con puntos suspensivos. Aquí
 * el disparador es el del kit (`pulso-select-trigger`) con el rótulo corto de
 * la pregunta en una línea y el enunciado completo en `title`; la lista abre
 * con el material del desplegable del kit (`pulso-select-content`), agrupa por
 * sección del cuestionario, muestra el tipo de cada pregunta y el enunciado
 * entero, y ofrece buscador cuando hay ocho opciones o más.
 *
 * Patrón combobox de ARIA, como `validacion/reglas/campos/BuscadorDePregunta`:
 * flechas, Inicio y Fin recorren; Enter elige; Escape cierra y devuelve el foco
 * al disparador; escribir sobre el disparador abre la lista con esa letra. Una
 * opción con `causa` sale apagada, con su causa a la vista, y no se elige.
 *
 * Dentro de un `PulsoField` toma el id del rótulo y su `aria-describedby`.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { usePulsoFieldControl } from "../../../../../components/PulsoField";
import { PulsoInput } from "../../../../../components/PulsoInput";
import { Check, ChevronDown, Search } from "../../../../../vendor/lucide-react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { IconoDeTipo } from "./IconoDeTipo";
import { filasDeLista, filtrarOpciones, OPCIONES_CON_BUSCADOR, siguienteElegible, type OpcionDePregunta } from "./modeloSelector";
import "./controles.css";

const ANCHO_MINIMO = 340;
const ANCHO_MAXIMO = 440;
const ALTO_MAXIMO = 420;
const MARGEN = 12;

export type SelectorDePreguntaProps = {
  /** Valor elegido; `undefined` muestra `placeholder`. */
  valor: string | undefined;
  opciones: readonly OpcionDePregunta[];
  alElegir: (valor: string) => void;
  placeholder?: string;
  /** Nombre accesible si no vive dentro de un `PulsoField`. */
  ariaLabel?: string;
  disabled?: boolean;
  /** Texto de la lista cuando no hay opciones que ofrecer. */
  vacio?: string;
  /**
   * Con texto, el disparador es un botón chico con ese rótulo ("Elegir", "Cambiar", "Añadir") y no un campo: el
   * valor elegido lo muestra quien lo monta (las casillas de roles del inspector).
   */
  boton?: string;
};

export function SelectorDePregunta({ valor, opciones, alElegir, placeholder = "Elegir una pregunta", ariaLabel, disabled = false, vacio = "No hay preguntas que ofrecer", boton }: SelectorDePreguntaProps) {
  const field = usePulsoFieldControl();
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [cursor, setCursor] = useState(0);
  const [lugar, setLugar] = useState<{ caja: CSSProperties; alto: number } | null>(null);
  const disparador = useRef<HTMLButtonElement | null>(null);
  const caja = useRef<HTMLDivElement | null>(null);
  const campo = useRef<HTMLInputElement | null>(null);
  const lista = useRef<HTMLUListElement | null>(null);
  const id = useId();
  const idLista = `${id}-lista`;
  const idOpcion = (i: number) => `${id}-op-${i}`;

  const conBuscador = opciones.length >= OPCIONES_CON_BUSCADOR;
  const visibles = useMemo(() => filtrarOpciones(opciones, consulta), [opciones, consulta]);
  const filas = useMemo(() => filasDeLista(visibles), [visibles]);
  const elegida = opciones.find((o) => o.valor === valor);

  const colocar = useCallback(() => {
    const d = disparador.current;
    if (!d) return;
    const r = d.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ancho = Math.min(ANCHO_MAXIMO, vw - 2 * MARGEN, Math.max(ANCHO_MINIMO, r.width));
    // Alineada al borde derecho del disparador si a la izquierda no cabe: el inspector vive pegado al borde.
    const izquierda = Math.max(MARGEN, Math.min(r.left, vw - MARGEN - ancho, Math.max(MARGEN, r.right - ancho)));
    const abajo = vh - r.bottom - MARGEN - 4;
    // Hacia arriba no pasa del borde superior de la zona que desplaza la página: encima quedan la cabecera y la barra
    // de secciones del módulo, que la lista no debe tapar.
    const techo = d.closest<HTMLElement>(".pulso-page-frame-body")?.getBoundingClientRect().top ?? 0;
    const arriba = r.top - Math.max(MARGEN, techo) - 4;
    const haciaArriba = abajo < 220 && arriba > abajo;
    const alto = Math.max(140, Math.min(ALTO_MAXIMO, haciaArriba ? arriba : abajo));
    setLugar({
      caja: haciaArriba
        ? { position: "fixed", left: izquierda, width: ancho, bottom: vh - r.top + 4, maxHeight: alto, transformOrigin: "bottom center" }
        : { position: "fixed", left: izquierda, width: ancho, top: r.bottom + 4, maxHeight: alto, transformOrigin: "top center" },
      alto,
    });
  }, []);

  const abrir = (inicial = "") => {
    if (disabled) return;
    setConsulta(conBuscador ? inicial : "");
    const i = inicial && conBuscador ? 0 : opciones.findIndex((o) => o.valor === valor);
    setCursor(i >= 0 ? i : siguienteElegible(opciones, -1, 1));
    setAbierto(true);
  };

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    setLugar(null);
    if (devolverFoco) disparador.current?.focus();
  }, []);

  const elegir = (o: OpcionDePregunta | undefined) => {
    if (!o || o.causa) return;
    cerrar(true);
    if (o.valor !== valor) alElegir(o.valor);
  };

  useLayoutEffect(() => {
    if (abierto) colocar();
  }, [abierto, colocar]);

  const colocado = lugar !== null;
  useEffect(() => {
    if (!abierto || !colocado) return;
    (campo.current ?? lista.current)?.focus();
  }, [abierto, colocado]);

  useEffect(() => {
    if (!abierto) return undefined;
    const dentro = (n: EventTarget | null) => n instanceof Node && (caja.current?.contains(n) || disparador.current?.contains(n));
    const fuera = (e: PointerEvent) => {
      if (!dentro(e.target)) cerrar(false);
    };
    // En captura: Escape cierra la lista antes de que lo lea el lienzo o un diálogo.
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      cerrar(true);
    };
    // La lista es fija: si el panel se desplaza por fuera de ella, se cierra en vez de quedar suelta.
    const alDesplazar = (e: Event) => {
      if (!(e.target instanceof Node && caja.current?.contains(e.target))) cerrar(false);
    };
    document.addEventListener("pointerdown", fuera, true);
    window.addEventListener("keydown", escape, true);
    window.addEventListener("resize", colocar);
    window.addEventListener("scroll", alDesplazar, true);
    return () => {
      document.removeEventListener("pointerdown", fuera, true);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", colocar);
      window.removeEventListener("scroll", alDesplazar, true);
    };
  }, [abierto, cerrar, colocar]);

  useEffect(() => {
    if (!abierto) return;
    lista.current?.querySelector<HTMLElement>(`[data-indice="${cursor}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [abierto, cursor, colocado]);

  const alTeclearEnLaLista = (e: KeyboardEvent<HTMLElement>) => {
    const n = visibles.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (n) setCursor((c) => siguienteElegible(visibles, c, e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      if (n) setCursor(e.key === "Home" ? siguienteElegible(visibles, -1, 1) : siguienteElegible(visibles, n, -1));
    } else if (e.key === "Enter" || (e.key === " " && !conBuscador)) {
      e.preventDefault();
      elegir(visibles[cursor]);
    } else if (e.key === "Tab") {
      cerrar(false);
    }
  };

  const alTeclearEnElDisparador = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (abierto) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      abrir();
    } else if (conBuscador && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
      e.preventDefault();
      abrir(e.key);
    }
  };

  const destino = typeof document === "undefined" ? null : ((disparador.current?.closest(".pulso-page-frame") as HTMLElement | null) ?? document.body);

  return (
    <>
      {boton ? (
        <PulsoButton
          ref={disparador}
          variant="secondary"
          size="sm"
          className="tablero-selpreg-boton"
          aria-haspopup="listbox"
          aria-expanded={abierto}
          aria-controls={abierto ? idLista : undefined}
          aria-label={ariaLabel ? `${boton}: ${ariaLabel}` : boton}
          disabled={disabled}
          onClick={() => (abierto ? cerrar(false) : abrir())}
          onKeyDown={alTeclearEnElDisparador}
        >
          {boton}
        </PulsoButton>
      ) : (
      <button
        ref={disparador}
        type="button"
        id={field?.controlId}
        className="pulso-select-trigger pulso-select-trigger--sm tablero-selpreg-disparador"
        data-state={abierto ? "open" : "closed"}
        data-placeholder={elegida ? undefined : ""}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        aria-label={ariaLabel}
        aria-describedby={field?.describedBy}
        title={elegida?.enunciado ?? elegida?.rotulo}
        disabled={disabled}
        onClick={() => (abierto ? cerrar(false) : abrir())}
        onKeyDown={alTeclearEnElDisparador}
      >
        <span className="tablero-selpreg-valor">{elegida ? elegida.rotulo : placeholder}</span>
        <span className="pulso-select-icon" aria-hidden="true">
          <ChevronDown size={14} />
        </span>
      </button>
      )}
      {abierto && destino
        ? createPortal(
            <div
              ref={caja}
              className="pulso-select-content tablero-selpreg"
              style={lugar?.caja ?? { position: "fixed", left: 0, top: 0, visibility: "hidden" }}
              onKeyDown={alTeclearEnLaLista}
            >
              {conBuscador ? (
                <label className="tablero-selpreg-buscar">
                  <Search size={14} aria-hidden="true" />
                  <PulsoInput
                    ref={campo}
                    size="sm"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls={idLista}
                    aria-autocomplete="list"
                    aria-activedescendant={visibles[cursor] ? idOpcion(cursor) : undefined}
                    aria-label="Buscar pregunta"
                    placeholder="Buscar pregunta o sección"
                    autoComplete="off"
                    value={consulta}
                    onChange={(e) => {
                      setConsulta(e.target.value);
                      setCursor(0);
                    }}
                  />
                </label>
              ) : null}
              <ul
                ref={lista}
                id={idLista}
                role="listbox"
                tabIndex={conBuscador ? undefined : -1}
                aria-label={ariaLabel ?? placeholder}
                aria-activedescendant={!conBuscador && visibles[cursor] ? idOpcion(cursor) : undefined}
                className="tablero-selpreg-lista"
              >
                {filas.map((f) =>
                  f.clase === "cabecera" ? (
                    <li key={`s-${f.seccion}`} role="presentation" className="tablero-selpreg-seccion">
                      {f.seccion}
                    </li>
                  ) : (
                    <li
                      key={f.opcion.valor}
                      id={idOpcion(f.indice)}
                      role="option"
                      aria-selected={f.opcion.valor === valor}
                      aria-disabled={f.opcion.causa ? true : undefined}
                      data-indice={f.indice}
                      data-activa={f.indice === cursor ? "" : undefined}
                      className="tablero-selpreg-opcion"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => {
                        if (f.indice !== cursor && !f.opcion.causa) setCursor(f.indice);
                      }}
                      onClick={() => elegir(f.opcion)}
                    >
                      {f.opcion.tipo ? <IconoDeTipo tipo={f.opcion.tipo} /> : null}
                      <span className="tablero-selpreg-textos">
                        <span className="tablero-selpreg-rotulo">{f.opcion.enunciado ?? f.opcion.rotulo}</span>
                        {f.opcion.causa ? (
                          <span className="tablero-selpreg-causa">{f.opcion.causa}</span>
                        ) : f.opcion.detalle ? (
                          <span className="tablero-selpreg-causa">{f.opcion.detalle}</span>
                        ) : null}
                      </span>
                      <Check className="tablero-selpreg-marca" size={14} aria-hidden="true" />
                    </li>
                  ),
                )}
                {!visibles.length ? (
                  <li role="presentation" className="tablero-selpreg-vacio">
                    {consulta.trim() ? `Ninguna pregunta coincide con "${consulta.trim()}"` : vacio}
                  </li>
                ) : null}
              </ul>
            </div>,
            destino,
          )
        : null}
    </>
  );
}
