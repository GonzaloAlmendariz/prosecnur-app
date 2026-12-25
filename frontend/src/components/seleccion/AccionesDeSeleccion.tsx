import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { X } from "../../vendor/lucide-react";
import { formatoConteo } from "../../lib/formatoNumero";
import { Popover } from "../Popover";
import { PulsoButton } from "../PulsoButton";
import { PulsoInput } from "../PulsoInput";
import { accionesPara, type AccionDeSeleccion } from "./accionesModelo";
import type { SeleccionDeFilas } from "./useSeleccionDeFilas";
import "./seleccion.css";

const MARGEN = 10;

/**
 * Lo que se puede hacer con las filas elegidas de una tabla. La barra queda al pie de la tabla mientras haya selección.
 * Al escribir una letra con el foco en la tabla, el menú se abre junto a la última fila marcada con esa letra ya puesta
 * en la búsqueda. Escape cierra el menú y devuelve el foco, y otra vez quita la selección.
 */
export function AccionesDeSeleccion({
  seleccion,
  acciones,
  unidad,
  marco,
}: {
  seleccion: SeleccionDeFilas;
  acciones: readonly AccionDeSeleccion[];
  /** Singular y plural de lo que se elige: ["caso", "casos"]. */
  unidad: readonly [string, string];
  /** El marco de la tabla: ahí se escuchan las teclas. */
  marco: RefObject<HTMLElement | null>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [cursor, setCursor] = useState(0);
  /** La casilla desde la que se abrió el menú escribiendo; sin ella, nace del botón de la barra. */
  const origen = useRef<HTMLElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const listaId = useId();
  const cantidad = seleccion.elegidas.length;
  const cuantos = (n: number) => `${formatoConteo(n)} ${n === 1 ? unidad[0] : unidad[1]}`;
  const opciones = abierto ? accionesPara(acciones, busqueda) : [];
  const activa = opciones.length ? Math.min(cursor, opciones.length - 1) : 0;

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) (origen.current?.isConnected ? origen.current : boton.current)?.focus({ preventScroll: true });
  }, []);
  const abrir = useCallback((desde: HTMLElement | null, texto = "") => {
    origen.current = desde;
    setBusqueda(texto);
    setCursor(0);
    setAbierto(true);
  }, []);

  useEffect(() => {
    if (cantidad === 0) setAbierto(false);
  }, [cantidad]);
  // El campo se monta con el panel: el foco va al final de la letra ya escrita.
  const alMontarCampo = useCallback((nodo: HTMLInputElement | null) => {
    nodo?.focus({ preventScroll: true });
    nodo?.setSelectionRange(nodo.value.length, nodo.value.length);
  }, []);

  const { limpiar } = seleccion;
  useEffect(() => {
    const nodo = marco.current;
    if (!nodo || cantidad === 0) return;
    const alPulsar = (event: globalThis.KeyboardEvent) => {
      const objetivo = event.target instanceof HTMLElement ? event.target : null;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (objetivo instanceof HTMLInputElement ? objetivo.type !== "checkbox" : objetivo?.matches("textarea, select")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        limpiar();
      } else if (event.key.length === 1 && /\p{L}/u.test(event.key)) {
        event.preventDefault();
        abrir(objetivo?.matches("[data-casilla-de-seleccion]") ? objetivo : null, event.key);
      }
    };
    nodo.addEventListener("keydown", alPulsar);
    return () => nodo.removeEventListener("keydown", alPulsar);
  }, [abrir, cantidad, limpiar, marco]);

  const ejecutar = (accion: AccionDeSeleccion | undefined) => {
    if (!accion) return;
    cerrar(true);
    void accion.ejecutar();
  };
  const alTeclear = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (opciones.length) setCursor((activa + (event.key === "ArrowDown" ? 1 : opciones.length - 1)) % opciones.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      ejecutar(opciones[activa]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cerrar(true);
    } else if (event.key === "Tab") {
      cerrar(true);
    }
  };

  if (cantidad === 0) return null;
  return (
    <div className="pulso-seleccion-barra" role="group" aria-label="Selección">
      <span className="pulso-seleccion-cuenta" role="status">
        <b>{cuantos(cantidad)}</b> {cantidad === 1 ? "seleccionado" : "seleccionados"}
      </span>
      <Popover
        className="pulso-seleccion-menu"
        ariaLabel="Acciones sobre la selección"
        open={abierto}
        onOpenChange={(pedido) => (pedido ? abrir(null) : cerrar(false))}
        posicionar={(panel, disparador) => {
          const base = (origen.current?.isConnected ? origen.current : disparador).getBoundingClientRect();
          const alto = panel.offsetHeight;
          const abajo = base.bottom + 6;
          panel.style.top = `${Math.max(MARGEN, abajo + alto > window.innerHeight - MARGEN ? base.top - alto - 6 : abajo)}px`;
          panel.style.left = `${Math.max(MARGEN, Math.min(base.left, window.innerWidth - panel.offsetWidth - MARGEN))}px`;
        }}
        trigger={
          <PulsoButton ref={boton} variant="primary" size="sm" ayuda="También se abre al escribir con el foco en la tabla">Acciones</PulsoButton>
        }
      >
        <p className="pulso-seleccion-menu-cuenta">{cuantos(cantidad)} {cantidad === 1 ? "seleccionado" : "seleccionados"}</p>
        <PulsoInput
          ref={alMontarCampo}
          type="search"
          size="sm"
          role="combobox"
          aria-expanded={opciones.length > 0}
          aria-controls={listaId}
          aria-activedescendant={opciones.length ? `${listaId}-${activa}` : undefined}
          aria-label="Buscar una acción"
          placeholder="Buscar una acción"
          value={busqueda}
          onChange={(event) => { setBusqueda(event.target.value); setCursor(0); }}
          onKeyDown={alTeclear}
        />
        <ul id={listaId} className="pulso-seleccion-opciones" role="listbox" aria-label="Acciones">
          {opciones.map((accion, indice) => (
            <li
              key={accion.id}
              id={`${listaId}-${indice}`}
              role="option"
              aria-selected={indice === activa}
              className={accion.peligro ? "is-peligro" : undefined}
              onPointerMove={() => setCursor(indice)}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => ejecutar(accion)}
            >
              <span>{accion.rotulo}</span>
              <small>{accion.aplica < cantidad ? `${formatoConteo(accion.aplica)} de ${cuantos(cantidad)}` : cuantos(accion.aplica)}</small>
              <kbd aria-hidden="true">{indice === activa ? "Intro" : ""}</kbd>
            </li>
          ))}
        </ul>
        {opciones.length ? null : <p className="pulso-seleccion-vacia" role="status">Ninguna acción con ese nombre</p>}
      </Popover>
      <PulsoButton variant="icon" size="sm" aria-label="Quitar la selección" ayuda="Quitar la selección" onClick={limpiar}>
        <X size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}
