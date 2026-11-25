/**
 * Soltar el tirador más allá del mínimo de un tipo que tiene alternativa (`limitesDelTirador.ts`): el bloque queda con
 * el tamaño elegido y pasa a ser la alternativa, en un solo paso de deshacer. El aviso de siempre ofrece "Deshacer".
 *
 * El cambio de tipo es el mismo del inspector (`documentoConTipo`: adapta la consulta y el título a la pregunta), y
 * después se devuelve al bloque el tamaño que dejó el tirador, porque el cambio de tipo lo agranda al ancho de partida.
 */

import { toast } from "../../../../../components/toasterStore";
import { DURACION_CON_ACCION } from "../../estado/avisos";
import { useTableroStore } from "../../estado/useTableroStore";
import { CATALOGO } from "../../modelo/catalogo";
import { fijarPosiciones } from "../../modelo/operaciones";
import type { Bloque, TipoBloque } from "../../modelo/tipos";
import { documentoConTipo } from "../inspector/accionesInspector";

/** Lo que dice el aviso al soltar: "El bloque pasó a ser barras". */
export function avisoDeAlternativa(tipo: TipoBloque): string {
  return `El bloque pasó a ser ${CATALOGO[tipo].nombre.toLowerCase()}`;
}

export function pasarALaAlternativa(previa: readonly Bloque[], id: string, tipo: TipoBloque): boolean {
  const estado = useTableroStore.getState();
  const doc = estado.documento;
  const pagina = doc?.paginas.find((p) => p.bloques.some((b) => b.id === id));
  if (!doc || !pagina) return false;
  const conTamano = fijarPosiciones(doc, pagina.id, previa, id);
  const bloque = conTamano.paginas.find((p) => p.id === pagina.id)?.bloques.find((b) => b.id === id);
  if (!bloque || bloque.tipo === tipo) return false;
  const primera = bloque.consulta?.variables[0];
  const pregunta = estado.fuente?.variables.find((v) => v.variable === primera)?.tipo ?? null;
  const siguiente = fijarPosiciones(documentoConTipo(conTamano, bloque, tipo, pregunta), pagina.id, previa, id);
  estado.editar(siguiente);
  // Con el documento en conflicto el store no acepta cambios: no se anuncia lo que no pasó.
  if (useTableroStore.getState().documento !== siguiente) return false;
  toast.info(avisoDeAlternativa(tipo), { accion: { label: "Deshacer", onSelect: () => useTableroStore.getState().deshacer() }, duracion: DURACION_CON_ACCION });
  return true;
}
