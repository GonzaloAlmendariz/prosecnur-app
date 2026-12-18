/**
 * Posición y tamaño del bloque en la rejilla de 12 columnas (prototipo aprobado, `lado/27`): columna y fila contadas
 * desde 1, ancho en columnas y alto en filas. Lo escrito se lleva dentro de la rejilla y del tamaño mínimo del tipo
 * (`posicionPedida`); los vecinos ceden lo justo, como al arrastrar.
 *
 * Si el bloque es más bajo que el vecino de su franja y deja un espacio en blanco debajo (`altoHastaElVecino`, la
 * sugerencia "hueco" de buenas prácticas), la sección se abre con la causa y un botón que lo alarga hasta ese pie.
 */

import { useEffect, useRef } from "react";
import { PulsoFieldRow } from "../../../../../../components/PulsoField";
import { PulsoButton } from "../../../../../../components/PulsoButton";
import { Ruler } from "../../../../../../vendor/lucide-react";
import { altoHastaElVecino } from "../../../modelo/alargarHastaElVecino";
import { CAPACIDAD, tamanoMinimoDelBloque } from "../../../modelo/capacidadDeTipos";
import type { Bloque } from "../../../modelo/tipos";
import { ponerPosicion } from "../accionesInspector";
import { CampoDeNumero } from "../CampoDeNumero";
import { SeccionDelInspector } from "../SeccionDelInspector";
import { posicionPedida } from "./modeloFormato";

export const AJUSTES_DE_POSICION = ["Posición y tamaño", "Columna", "Fila", "Ancho", "Alto"] as const;

export function PosicionYTamano({ bloque, vecinos }: { bloque: Bloque; vecinos: readonly Bloque[] }) {
  const p = bloque.posicion;
  const hueco = altoHastaElVecino(vecinos, bloque.id);
  // Al elegir un bloque con hueco, o cuando el hueco aparece con el inspector abierto (se achicó desde el lienzo), la
  // sección se vuelve a montar abierta (`key`) y el arreglo queda a la vista.
  const arreglo = useRef<HTMLDivElement>(null);
  const conHueco = hueco !== null;
  useEffect(() => {
    if (conHueco) arreglo.current?.scrollIntoView?.({ block: "nearest" });
  }, [bloque.id, conHueco]);
  const minimo = tamanoMinimoDelBloque(bloque);
  // Un bloque guardado bajo el mínimo de su tipo lo dice con la frase de la tabla.
  const bajoElMinimo = p.ancho < minimo.ancho || p.alto < minimo.alto;
  const pedir = (pedido: Parameters<typeof posicionPedida>[2]) => {
    const siguiente = posicionPedida(bloque.tipo, p, pedido, bloque.aspecto, bloque.consulta);
    if (siguiente.col !== p.col || siguiente.fila !== p.fila || siguiente.ancho !== p.ancho || siguiente.alto !== p.alto) ponerPosicion(bloque, siguiente);
  };
  return (
    <SeccionDelInspector key={`${bloque.id}-${conHueco}`} icono={Ruler} titulo="Posición y tamaño" resumen={`${p.ancho} × ${p.alto}`} abierta={hueco !== null}>
      <PulsoFieldRow geometryGroup={`tablero/inspector/posicion/${bloque.id}`}>
        <CampoDeNumero rotulo="Columna" valor={p.col + 1} alCambiar={(v) => v !== null && pedir({ columna: v })} />
        <CampoDeNumero rotulo="Fila" valor={p.fila + 1} alCambiar={(v) => v !== null && pedir({ fila: v })} />
      </PulsoFieldRow>
      <PulsoFieldRow geometryGroup={`tablero/inspector/tamano/${bloque.id}`}>
        <CampoDeNumero rotulo="Ancho" unidad="columnas" valor={p.ancho} alCambiar={(v) => v !== null && pedir({ ancho: v })} />
        <CampoDeNumero rotulo="Alto" unidad="filas" valor={p.alto} alCambiar={(v) => v !== null && pedir({ alto: v })} />
      </PulsoFieldRow>
      {bajoElMinimo ? <p className="tablero-insp-nota">{CAPACIDAD[bloque.tipo].causaDeTamano}</p> : null}
      {hueco !== null ? (
        <div className="tablero-insp-hueco" ref={arreglo}>
          <p className="tablero-insp-nota">Es más bajo que el bloque de al lado y deja un espacio en blanco debajo.</p>
          <PulsoButton variant="secondary" size="sm" onClick={() => pedir({ alto: hueco })}>
            {`Alargar a ${hueco} filas`}
          </PulsoButton>
        </div>
      ) : null}
    </SeccionDelInspector>
  );
}
