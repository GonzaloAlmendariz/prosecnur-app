// La escritura de los indicadores de una base (`PUT /api/indicadores`, ADR
// 0153 §1): siempre con la revisión que se tiene abierta. El guardado del
// constructor (`useGuardadoDelBorrador`) y los cambios del catálogo
// (dimensiones, borrar) pasan por aquí. Ante una revisión vieja se relee el
// documento y la escritura no se repite sola: quien la pidió decide.

import { useCallback, useEffect, useRef } from "react";

import {
  apiIndicadoresGuardar,
  apiIndicadoresLeer,
  apiIndicadoresResumen,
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

/** Espera entre el último cambio y el guardado. */
const ESPERA_MS = 700;

/**
 * Guarda el borrador del constructor poco después de cada cambio, si está
 * completo, y pide al motor la cifra de lo guardado: el resultado del
 * constructor es el que el motor calcula. Devuelve `guardarYa` para cerrar sin
 * perder el último cambio.
 */
export function useGuardadoDelBorrador(base: string | null, preguntas: readonly PreguntaDeLaBase[]): { guardarYa: () => Promise<boolean> } {
  const cambios = useIndicadoresStore((s) => s.cambios);
  const preguntasRef = useRef(preguntas);
  preguntasRef.current = preguntas;
  const enVuelo = useRef<Promise<boolean> | null>(null);
  const otraVez = useRef(false);

  const guardar = useCallback(async (): Promise<boolean> => {
    if (!base) return false;
    if (enVuelo.current) {
      otraVez.current = true;
      return enVuelo.current;
    }
    const st = useIndicadoresStore.getState();
    const b = st.borrador;
    if (!b || st.guardado.fase === "conflicto") return false;
    if (st.guardado.fase === "guardado") return true;
    const falta = faltaEnBorrador(b, preguntasRef.current);
    if (falta) {
      st.setGuardado({ fase: "incompleto", falta });
      return false;
    }
    const version = st.cambios;
    st.setGuardado({ fase: "guardando" });
    const tarea = (async () => {
      const r = await escribirIndicadores(base, (doc) => contenidoConBorrador(doc, b, preguntasRef.current));
      const s = useIndicadoresStore.getState();
      if (!r) return false;
      if (!r.ok) {
        s.setGuardado(r.conflicto ? { fase: "conflicto" } : { fase: "error", mensaje: r.mensaje });
        return false;
      }
      const guardado = r.doc.indicadores.find((i) => i.id === b.id);
      s.borradorGuardado(b.id, Boolean(guardado?.caso));
      s.setGuardado(s.cambios === version ? { fase: "guardado" } : { fase: "pendiente" });
      s.cifraLeida(base, b.id, { fase: "cargando" });
      apiIndicadoresResumen({ base, indicador: b.id })
        .then((resumen) => useIndicadoresStore.getState().cifraLeida(base, b.id, { fase: "lista", resumen }))
        .catch((e: unknown) => useIndicadoresStore.getState().cifraLeida(base, b.id, { fase: "error", mensaje: mensajeDeError(e) }));
      return true;
    })();
    enVuelo.current = tarea;
    const ok = await tarea;
    enVuelo.current = null;
    if (otraVez.current || useIndicadoresStore.getState().cambios !== version) {
      otraVez.current = false;
      return guardar();
    }
    return ok;
  }, [base]);

  useEffect(() => {
    if (useIndicadoresStore.getState().guardado.fase !== "pendiente") return undefined;
    const t = window.setTimeout(() => {
      void guardar();
    }, ESPERA_MS);
    return () => window.clearTimeout(t);
  }, [cambios, guardar]);

  return { guardarYa: guardar };
}
