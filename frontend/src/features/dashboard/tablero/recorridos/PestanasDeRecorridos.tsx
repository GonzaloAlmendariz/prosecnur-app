/**
 * Los recorridos del tablero como pestañas (`pestana=<id>`, ADR 0151 §9), con cuántas
 * láminas tiene cada uno, el botón de recorrido nuevo (abre los recorridos listos) y el
 * menú del recorrido: renombrar, duplicar y borrar (prototipo aprobado, captura
 * `22-v16-rec-editor`). Mismo patrón y mismas clases que las páginas de Diseño
 * (`editor/PestanasDePagina.tsx`): doble clic renombra en sitio; clic derecho, la tecla
 * de menú o el botón de opciones abren el menú. Con un solo recorrido no hay lista de
 * pestañas: queda su nombre, igual de editable.
 */

import { useRef, useState, type KeyboardEvent as EventoDeTeclado, type MouseEvent as EventoDeRaton } from "react";

import { GlidingTabList } from "../../../../components/GlidingTabList";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Copy, MoreHorizontal, Pencil, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { MenuFlotante } from "../editor/MenuFlotante";
import { TextoEnSitio } from "../editor/TextoEnSitio";
import type { Recorrido, Tablero } from "../modelo/tipos";
import { copiarRecorrido, quitarRecorrido, titularRecorrido } from "./accionesDeRecorridos";

export const ID_PANEL_RECORRIDO = "tablero-recorrido";
export const idDePestanaDeRecorrido = (id: string) => `tablero-recorrido-${id}`;

export type PestanasDeRecorridosProps = {
  tablero: Tablero;
  recorrido: Recorrido;
  onRecorrido: (id: string) => void;
  onNuevo: () => void;
};

const nombreDe = (r: Recorrido) => r.nombre.trim() || "Recorrido sin nombre";

export function PestanasDeRecorridos({ tablero, recorrido, onRecorrido, onNuevo }: PestanasDeRecorridosProps) {
  const [renombrando, setRenombrando] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; lugar: { x: number; y: number } | DOMRect } | null>(null);
  const opciones = useRef<HTMLButtonElement | null>(null);
  const varios = tablero.recorridos.length > 1;
  const delMenu = menu ? tablero.recorridos.find((r) => r.id === menu.id) ?? null : null;

  const alMenuContextual = (id: string) => (e: EventoDeRaton<HTMLElement>) => {
    e.preventDefault();
    setMenu({ id, lugar: { x: e.clientX, y: e.clientY } });
  };
  const alTeclear = (id: string) => (e: EventoDeTeclado<HTMLElement>) => {
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      setMenu({ id, lugar: e.currentTarget.getBoundingClientRect() });
    } else if (e.key === "F2") {
      e.preventDefault();
      setRenombrando(id);
    }
  };
  const enfocar = (id: string) =>
    requestAnimationFrame(() => {
      const el = document.getElementById(idDePestanaDeRecorrido(id));
      (el?.getAttribute("role") === "tab" ? el : opciones.current)?.focus({ preventScroll: true });
    });

  const contenido = (r: Recorrido) =>
    renombrando === r.id ? (
      <TextoEnSitio
        valor={r.nombre}
        etiqueta="Nombre del recorrido"
        largoMaximo={120}
        className="tablero-pestana-campo"
        alGuardar={(t) => titularRecorrido(r.id, t)}
        alTerminar={() => {
          setRenombrando(null);
          enfocar(r.id);
        }}
      />
    ) : (
      <>
        <span className="tablero-pestana-nombre">{nombreDe(r)}</span>
        <span className="tablero-pestana-cuenta" aria-label={`${r.pasos.length} ${r.pasos.length === 1 ? "escena" : "escenas"}`}>
          {r.pasos.length}
        </span>
      </>
    );

  return (
    <div className="tablero-paginas tablero-rec-pestanas">
      {varios ? (
        <GlidingTabList className="tablero-pestanas" role="tablist" aria-label="Recorridos del tablero" activeKey={recorrido.id} onRovingKeyChange={onRecorrido}>
          {tablero.recorridos.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              id={idDePestanaDeRecorrido(r.id)}
              data-gliding-key={r.id}
              aria-selected={r.id === recorrido.id}
              aria-controls={ID_PANEL_RECORRIDO}
              tabIndex={r.id === recorrido.id ? 0 : -1}
              className={`tablero-pestana${r.id === recorrido.id ? " is-activa" : ""}`}
              onClick={() => onRecorrido(r.id)}
              onDoubleClick={() => setRenombrando(r.id)}
              onContextMenu={alMenuContextual(r.id)}
              onKeyDown={alTeclear(r.id)}
            >
              {contenido(r)}
            </button>
          ))}
        </GlidingTabList>
      ) : (
        <h2
          className="tablero-pagina-sola"
          id={idDePestanaDeRecorrido(recorrido.id)}
          onDoubleClick={() => setRenombrando(recorrido.id)}
          onContextMenu={alMenuContextual(recorrido.id)}
        >
          {contenido(recorrido)}
        </h2>
      )}
      <div className="tablero-paginas-acciones">
        <PulsoButton variant="icon" size="sm" aria-label="Recorrido nuevo" ayuda="Recorrido nuevo" onClick={onNuevo}>
          <Plus size={16} aria-hidden="true" />
        </PulsoButton>
        <PulsoButton
          ref={opciones}
          variant="icon"
          size="sm"
          aria-label={`Opciones del recorrido ${nombreDe(recorrido)}`}
          aria-haspopup="menu"
          ayuda="Opciones del recorrido"
          onClick={() => opciones.current && setMenu({ id: recorrido.id, lugar: opciones.current.getBoundingClientRect() })}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </PulsoButton>
      </div>
      {menu && delMenu ? (
        <MenuFlotante
          lugar={menu.lugar}
          ariaLabel={`Recorrido ${nombreDe(delMenu)}`}
          alCerrar={(devolver) => {
            setMenu(null);
            if (devolver) enfocar(delMenu.id);
          }}
          grupos={[
            {
              id: "principal",
              opciones: [
                {
                  id: "renombrar",
                  texto: "Renombrar",
                  icono: Pencil,
                  atajo: "Doble clic",
                  alElegir: () => {
                    if (delMenu.id !== recorrido.id) onRecorrido(delMenu.id);
                    setRenombrando(delMenu.id);
                  },
                },
                {
                  id: "duplicar",
                  texto: "Duplicar",
                  icono: Copy,
                  alElegir: () => {
                    const id = copiarRecorrido(delMenu.id);
                    if (id) onRecorrido(id);
                  },
                },
              ],
            },
            {
              id: "borrar",
              opciones: [
                {
                  id: "borrar",
                  texto: "Borrar",
                  icono: Trash2,
                  peligro: true,
                  alElegir: () => {
                    const abierto = quitarRecorrido(delMenu.id);
                    if (abierto === null) onNuevo();
                    else if (delMenu.id === recorrido.id) onRecorrido(abierto);
                  },
                },
              ],
            },
          ]}
        />
      ) : null}
    </div>
  );
}
