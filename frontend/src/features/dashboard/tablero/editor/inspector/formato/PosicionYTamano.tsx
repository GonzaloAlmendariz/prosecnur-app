/**
 * Posición y tamaño del bloque en la rejilla de 12 columnas (prototipo aprobado, `lado/27`): columna y fila contadas
 * desde 1, ancho en columnas y alto en filas. Lo escrito se lleva dentro de la rejilla y del tamaño mínimo del tipo
 * (`posicionPedida`); los vecinos ceden lo justo, como al arrastrar.
 */

import { PulsoFieldRow } from "../../../../../../components/PulsoField";
import { Ruler } from "../../../../../../vendor/lucide-react";
import { CAPACIDAD, tamanoMinimoDelBloque } from "../../../modelo/capacidadDeTipos";
import type { Bloque } from "../../../modelo/tipos";
import { ponerPosicion } from "../accionesInspector";
import { CampoDeNumero } from "../CampoDeNumero";
import { SeccionDelInspector } from "../SeccionDelInspector";
import { posicionPedida } from "./modeloFormato";

export const AJUSTES_DE_POSICION = ["Posición y tamaño", "Columna", "Fila", "Ancho", "Alto"] as const;

export function PosicionYTamano({ bloque }: { bloque: Bloque }) {
  const p = bloque.posicion;
  const minimo = tamanoMinimoDelBloque(bloque);
  // Un bloque guardado bajo el mínimo de su tipo lo dice con la frase de la tabla.
  const bajoElMinimo = p.ancho < minimo.ancho || p.alto < minimo.alto;
  const pedir = (pedido: Parameters<typeof posicionPedida>[2]) => {
    const siguiente = posicionPedida(bloque.tipo, p, pedido, bloque.aspecto, bloque.consulta);
    if (siguiente.col !== p.col || siguiente.fila !== p.fila || siguiente.ancho !== p.ancho || siguiente.alto !== p.alto) ponerPosicion(bloque, siguiente);
  };
  return (
    <SeccionDelInspector icono={Ruler} titulo="Posición y tamaño" resumen={`${p.ancho} × ${p.alto}`} abierta={false}>
      <PulsoFieldRow geometryGroup={`tablero/inspector/posicion/${bloque.id}`}>
        <CampoDeNumero rotulo="Columna" valor={p.col + 1} alCambiar={(v) => v !== null && pedir({ columna: v })} />
        <CampoDeNumero rotulo="Fila" valor={p.fila + 1} alCambiar={(v) => v !== null && pedir({ fila: v })} />
      </PulsoFieldRow>
      <PulsoFieldRow geometryGroup={`tablero/inspector/tamano/${bloque.id}`}>
        <CampoDeNumero rotulo="Ancho" unidad="columnas" valor={p.ancho} alCambiar={(v) => v !== null && pedir({ ancho: v })} />
        <CampoDeNumero rotulo="Alto" unidad="filas" valor={p.alto} alCambiar={(v) => v !== null && pedir({ alto: v })} />
      </PulsoFieldRow>
      {bajoElMinimo ? <p className="tablero-insp-nota">{CAPACIDAD[bloque.tipo].causaDeTamano}</p> : null}
    </SeccionDelInspector>
  );
}
