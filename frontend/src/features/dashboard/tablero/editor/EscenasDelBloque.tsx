/**
 * Marca de escenas de un bloque en el lienzo de Diseño (auditoría del editor, K2; sección Dirección: "una marca fina,
 * sin número; al señalarla dice en cuántas escenas está y al pulsarla las lista y abre la elegida en Armar").
 *
 * - Solo la llevan los bloques que alguna escena muestra (`guion/escenasDelBloque.ts`).
 * - Con una escena, pulsarla abre esa escena en Armar. Con varias, abre el menú de las escenas, agrupadas por
 *   recorrido, y la elegida se abre en Armar.
 * - Va sobre el borde superior del bloque, hacia la derecha, lejos de las asas de las esquinas y del centro. No está
 *   dentro de la celda (que es un botón): es su vecina en la rejilla, en la misma casilla, a la letra de la interfaz
 *   a cualquier escala del lienzo (`--tablero-escala`).
 * - Durante un gesto se oculta: la celda se mueve y la marca no la seguiría.
 */

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

import { Tooltip } from "../../../../components/Tooltip";
import { Presentation } from "../../../../vendor/lucide-react";
import { useTableroStore } from "../estado/useTableroStore";
import type { Bloque } from "../modelo/tipos";
import { direccionDeLaEscena } from "../recorridos/presentarDesdeDiseno";
import { escenasQueMuestran, nombreDeLaMarca, porRecorrido, textoDeLaMarca, textoDeLaOpcion, type EscenaQueMuestra } from "./guion/escenasDelBloque";
import { MenuFlotante } from "./MenuFlotante";
import "./guion/guion.css";

export function EscenasDelBloque({ bloque }: { bloque: Pick<Bloque, "id" | "posicion"> }) {
  const recorridos = useTableroStore((s) => s.documento?.recorridos);
  const escenas = useMemo(() => (recorridos ? escenasQueMuestran({ recorridos }, bloque.id) : []), [recorridos, bloque.id]);
  const navigate = useNavigate();
  const boton = useRef<HTMLButtonElement | null>(null);
  const [menu, setMenu] = useState<DOMRect | null>(null);
  if (!escenas.length) return null;
  const abrir = (e: EscenaQueMuestra) => navigate(direccionDeLaEscena(e));
  const p = bloque.posicion;
  return (
    <>
      <Tooltip texto={textoDeLaMarca(escenas)} lado="bottom">
        <button
          ref={boton}
          type="button"
          className="tablero-celda-escenas"
          style={{ gridColumn: `${p.col + 1} / span ${p.ancho}`, gridRow: `${p.fila + 1} / span 1` } as CSSProperties}
          aria-label={nombreDeLaMarca(escenas)}
          aria-haspopup={escenas.length > 1 ? "menu" : undefined}
          aria-expanded={escenas.length > 1 ? menu !== null : undefined}
          data-escenas={escenas.length}
          // El lienzo no empieza un marco de selección ni suelta la selección desde aquí.
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            if (escenas.length === 1) abrir(escenas[0]);
            else setMenu(e.currentTarget.getBoundingClientRect());
          }}
        >
          <Presentation size={10} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </Tooltip>
      {menu ? (
        <MenuFlotante
          lugar={menu}
          ariaLabel="Escenas con este bloque"
          grupos={porRecorrido(escenas).map((g) => ({
            id: g.recorrido,
            rotulo: g.nombre,
            opciones: g.escenas.map((e) => ({ id: e.escena, texto: textoDeLaOpcion(e), alElegir: () => abrir(e) })),
          }))}
          alCerrar={(devolver) => {
            setMenu(null);
            if (devolver) boton.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}
