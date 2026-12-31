// Guardado de los análisis de una base en el documento de indicadores (ADR
// 0153; decisión 25 del checklist de la reforma: viajan en el `.pulso`). El PUT
// reemplaza la base entera, así que viaja el documento tal como se leyó con la
// lista de análisis nueva. Un análisis de un tipo que esta pantalla no calcula
// todavía se conserva tal como vino. Los análisis no cambian definiciones: ante
// una revisión vieja se relee y se vuelve a guardar una vez lo que se editó.

import {
  apiIndicadoresGuardar,
  apiIndicadoresLeer,
  esRevisionVieja,
  mensajeDeError,
  type DocumentoDeIndicadores,
} from "../../../../api/indicadores";
import { reportarGuardado } from "../../../../lib/guardadoDeModulos";
import { contenidoConAnalisis } from "../borradorAlDocumento";
import { useIndicadoresStore } from "../store";
import { normalizarAnalisis, type Analisis } from "./modeloDeAnalisis";

const AREA = "Análisis de indicadores";

/** Los análisis para el documento: los de la pantalla y, al final, los guardados que la pantalla no lee. */
export function analisisParaGuardar(doc: DocumentoDeIndicadores, lista: readonly Analisis[]): Record<string, unknown>[] {
  const ajenos = doc.analisis.filter((a) => normalizarAnalisis(a) === null);
  return [...lista.map((a) => ({ ...a }) as Record<string, unknown>), ...ajenos];
}

/** ¿Lo que se edita difiere de lo guardado en el documento? */
export function analisisCambiaron(doc: DocumentoDeIndicadores, lista: readonly Analisis[]): boolean {
  return JSON.stringify(analisisParaGuardar(doc, lista)) !== JSON.stringify(doc.analisis);
}

async function escribir(base: string, doc: DocumentoDeIndicadores, lista: readonly Analisis[]): Promise<DocumentoDeIndicadores> {
  return apiIndicadoresGuardar({ base, contenido: contenidoConAnalisis(doc, analisisParaGuardar(doc, lista)), revision: doc.revision });
}

/** Guarda la lista de análisis de la base; devuelve si quedó guardada. */
export async function guardarAnalisis(base: string, lista: readonly Analisis[]): Promise<boolean> {
  // El fallo queda en el indicador del proyecto, con Reintentar.
  const anotarFallo = (e: unknown) => {
    reportarGuardado(AREA, "error", () => guardarAnalisis(base, lista), mensajeDeError(e));
    return false;
  };
  const { base: abierta, lectura } = useIndicadoresStore.getState();
  if (abierta !== base || lectura.fase !== "lista" || !analisisCambiaron(lectura.doc, lista)) return false;
  try {
    useIndicadoresStore.getState().analisisGuardados(base, await escribir(base, lectura.doc, lista));
    reportarGuardado(AREA, null, () => undefined);
    return true;
  } catch (e) {
    if (esRevisionVieja(e)) {
      try {
        const fresco = await apiIndicadoresLeer(base);
        useIndicadoresStore.getState().analisisGuardados(base, await escribir(base, fresco, lista));
        reportarGuardado(AREA, null, () => undefined);
        return true;
      } catch (e2) {
        return anotarFallo(e2);
      }
    }
    return anotarFallo(e);
  }
}
