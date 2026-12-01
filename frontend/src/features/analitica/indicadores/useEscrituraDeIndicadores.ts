// La escritura de los indicadores de una base (`PUT /api/indicadores`, ADR
// 0153 §1): siempre con la revisión que se tiene abierta. El "Listo" del
// constructor (`guardarBorrador`) y los cambios del catálogo
// (dimensiones, borrar) pasan por aquí. Ante una revisión vieja se relee el
// documento y la escritura no se repite sola: quien la pidió decide.

import {
  apiIndicadoresGuardar,
  apiIndicadoresLeer,
  esRevisionVieja,
  mensajeDeError,
  type ContenidoDeIndicadores,
  type DocumentoDeIndicadores,
} from "../../../api/indicadores";
import { toast } from "../../../components/toasterStore";
import { contenidoConBorrador } from "./borradorAlDocumento";
import { faltaEnBorrador } from "./borrador";
import type { PreguntaDeLaBase } from "./preguntasDeLaBase";
import { useIndicadoresStore } from "./store";

export type ResultadoDeEscritura =
  | { ok: true; doc: DocumentoDeIndicadores }
  | { ok: false; conflicto: boolean; mensaje: string };

/** Escribe el contenido que arma `cambio` sobre el documento vigente; relee si la revisión quedó vieja. */
export async function escribirIndicadores(
  base: string,
  cambio: (doc: DocumentoDeIndicadores) => ContenidoDeIndicadores | null,
): Promise<ResultadoDeEscritura | null> {
  const lectura = useIndicadoresStore.getState().lectura;
  if (lectura.fase !== "lista") return null;
  const contenido = cambio(lectura.doc);
  if (!contenido) return null;
  try {
    const doc = await apiIndicadoresGuardar({ base, contenido, revision: lectura.doc.revision });
    useIndicadoresStore.getState().leido(base, doc);
    return { ok: true, doc };
  } catch (e) {
    if (esRevisionVieja(e)) {
      try {
        useIndicadoresStore.getState().leido(base, await apiIndicadoresLeer(base));
      } catch {
        // Si la relectura falla, el aviso de conflicto sigue valiendo: el documento abierto está viejo.
      }
      return { ok: false, conflicto: true, mensaje: mensajeDeError(e) };
    }
    return { ok: false, conflicto: false, mensaje: mensajeDeError(e) };
  }
}

/** Un cambio del catálogo (dimensión, borrado): avisa con un toast si no se pudo. */
export async function escribirDesdeElCatalogo(
  base: string,
  cambio: (doc: DocumentoDeIndicadores) => ContenidoDeIndicadores | null,
): Promise<DocumentoDeIndicadores | null> {
  const r = await escribirIndicadores(base, cambio);
  if (!r) return null;
  if (r.ok) return r.doc;
  if (r.conflicto) toast.aviso("Los indicadores cambiaron mientras se editaban: se releyeron y el cambio no se guardó.");
  else toast.error("No se pudo guardar el cambio", { detalle: r.mensaje });
  return null;
}

/**
 * "Listo" del constructor: escribe el borrador con la revisión vigente. Es la
 * única escritura del constructor (Gonzalo, 2026-12-01: nada se guarda hasta
 * "Listo"). Devuelve el documento guardado o `null`; el estado del guardado
 * queda en el store (le falta algo, conflicto o error del motor).
 */
export async function guardarBorrador(base: string, preguntas: readonly PreguntaDeLaBase[]): Promise<DocumentoDeIndicadores | null> {
  const st = useIndicadoresStore.getState();
  const b = st.borrador;
  if (!b) return null;
  const falta = faltaEnBorrador(b, preguntas);
  if (falta) {
    st.setGuardado({ fase: "incompleto", falta });
    return null;
  }
  st.setGuardado({ fase: "guardando" });
  const r = await escribirIndicadores(base, (doc) => contenidoConBorrador(doc, b, preguntas));
  const s = useIndicadoresStore.getState();
  if (!r) {
    s.setGuardado({ fase: "editando" });
    return null;
  }
  if (!r.ok) {
    s.setGuardado(r.conflicto ? { fase: "conflicto" } : { fase: "error", mensaje: r.mensaje });
    return null;
  }
  s.setGuardado({ fase: "editando" });
  return r.doc;
}
