/**
 * Barra del lienzo, fuera del área de bloques (prototipo, `pintarBarra`): a la
 * izquierda la página o lo seleccionado, con sus acciones a la vista. Nunca tapa el
 * contenido de un bloque.
 *
 * - Sin selección: el nombre de la página y cuántos bloques tiene.
 * - Un bloque: su título, su tamaño en celdas ("5 × 10"), editar título, duplicar,
 *   borrar y más opciones.
 * - Varios: cuántos, alinear, igualar, repartir, duplicar y borrar.
 */

import { useRef } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { nombreDeAtajo } from "../../../../lib/teclado";
import { Copy, FileText, Layers, MoreHorizontal, Palette, Pencil, Square, Trash2 } from "../../../../vendor/lucide-react";
import { CATALOGO } from "../modelo/catalogo";
import { ALINEACIONES, type Alineacion } from "../modelo/operaciones";
import type { Bloque, Pagina } from "../modelo/tipos";
import { ICONO_ALINEACION, ROTULO_ALINEACION } from "./MenuBloque";

export type BarraLienzoProps = {
  pagina: Pagina;
  /** Los bloques seleccionados de esta página. */
  seleccion: readonly Bloque[];
  titulo: (b: Bloque) => string;
  alEditarTitulo: (id: string) => void;
  alFormato: () => void;
  alDuplicar: () => void;
  alBorrar: () => void;
  alAlinear: (a: Alineacion) => void;
  alMenu: (lugar: DOMRect) => void;
};

export function BarraLienzo({ pagina, seleccion, titulo, alEditarTitulo, alFormato, alDuplicar, alBorrar, alAlinear, alMenu }: BarraLienzoProps) {
  const mas = useRef<HTMLButtonElement | null>(null);
  const solo = seleccion.length === 1 ? seleccion[0] : null;
  const acciones = (
    <>
      <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
      <PulsoButton variant="icon" size="sm" aria-label="Duplicar" ayuda="Duplicar" atajo={nombreDeAtajo("D")} onClick={alDuplicar}>
        <Copy size={15} aria-hidden="true" />
      </PulsoButton>
      <PulsoButton variant="icon" size="sm" aria-label="Borrar" ayuda="Borrar" atajo="Supr" onClick={alBorrar}>
        <Trash2 size={15} aria-hidden="true" />
      </PulsoButton>
    </>
  );

  let contenido;
  if (solo) {
    contenido = (
      <>
        <span className="tablero-barra-lienzo-sel">
          <Square size={15} aria-hidden="true" />
          <strong>{titulo(solo)}</strong>
          <small>{`${CATALOGO[solo.tipo].nombre}, ${solo.posicion.ancho} × ${solo.posicion.alto}`}</small>
        </span>
        <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
        <PulsoButton variant="icon" size="sm" aria-label="Editar título" ayuda="Editar título" atajo="Enter" onClick={() => alEditarTitulo(solo.id)}>
          <Pencil size={15} aria-hidden="true" />
        </PulsoButton>
        <PulsoButton variant="icon" size="sm" aria-label="Formato" ayuda="Formato" onClick={alFormato}>
          <Palette size={15} aria-hidden="true" />
        </PulsoButton>
        {acciones}
        <PulsoButton
          ref={mas}
          variant="icon"
          size="sm"
          aria-label="Más opciones"
          aria-haspopup="menu"
          ayuda="Más opciones"
          onClick={() => mas.current && alMenu(mas.current.getBoundingClientRect())}
        >
          <MoreHorizontal size={15} aria-hidden="true" />
        </PulsoButton>
      </>
    );
  } else if (seleccion.length > 1) {
    contenido = (
      <>
        <span className="tablero-barra-lienzo-sel">
          <Layers size={15} aria-hidden="true" />
          <strong>{`${formatoConteoDe(seleccion.length, "bloque seleccionado", "bloques seleccionados")}`}</strong>
        </span>
        <span className="tablero-barra-lienzo-sep" aria-hidden="true" />
        {ALINEACIONES.map((a) => {
          const Icono = ICONO_ALINEACION[a];
          return (
            <PulsoButton key={a} variant="icon" size="sm" aria-label={ROTULO_ALINEACION[a]} ayuda={ROTULO_ALINEACION[a]} onClick={() => alAlinear(a)}>
              <Icono size={15} aria-hidden="true" />
            </PulsoButton>
          );
        })}
        {acciones}
      </>
    );
  } else {
    contenido = (
      <span className="tablero-barra-lienzo-sel is-pagina">
        <FileText size={15} aria-hidden="true" />
        <strong>{pagina.nombre || "Página sin nombre"}</strong>
        <small>{formatoConteoDe(pagina.bloques.length, "bloque")}</small>
      </span>
    );
  }

  return (
    <div className="tablero-barra-lienzo" role="group" aria-label={solo ? "Bloque seleccionado" : seleccion.length > 1 ? "Bloques seleccionados" : "Página"}>
      {contenido}
    </div>
  );
}
