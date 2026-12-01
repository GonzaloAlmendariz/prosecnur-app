import { useCallback, useEffect, useState } from "react";

import {
  apiIndicadoresLeer,
  apiIndicadoresResumen,
  apiIndicadoresUsos,
  type DocumentoDeIndicadores,
} from "../../../api/indicadores";
import { useIndicadoresStore } from "./store";

/** Pedidos de cifras y usos a la vez: el resumen lee la base en R y no conviene apilar decenas. */
const EN_PARALELO = 4;

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function abortado(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

async function enTandas<T>(items: readonly T[], tarea: (item: T) => Promise<void>, signal: AbortSignal) {
  let i = 0;
  const trabajador = async () => {
    while (i < items.length && !signal.aborted) {
      const item = items[i];
      i += 1;
      await tarea(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(EN_PARALELO, items.length) }, trabajador));
}

/**
 * Vuelve a pedir la cifra y los usos de los indicadores, sin descartar el
 * documento: tras guardar, un índice cambia si cambia un componente.
 */
export async function refrescarCifras(base: string, ids: readonly string[], signal?: AbortSignal): Promise<void> {
  const control = signal ?? new AbortController().signal;
  for (const id of ids) useIndicadoresStore.getState().cifraLeida(base, id, { fase: "cargando" });
  await enTandas(ids, async (id) => {
    const [cifra, usos] = await Promise.allSettled([
      apiIndicadoresResumen({ base, indicador: id }, { signal: control }),
      apiIndicadoresUsos(base, id, { signal: control }),
    ]);
    if (control.aborted) return;
    const s = useIndicadoresStore.getState();
    s.cifraLeida(base, id, cifra.status === "fulfilled"
      ? { fase: "lista", resumen: cifra.value }
      : { fase: "error", mensaje: mensajeDe(cifra.reason) });
    s.usosLeidos(base, id, usos.status === "fulfilled" ? usos.value : null);
  }, control);
}

/**
 * Lee el documento de indicadores de la base y, después, la cifra y los usos de
 * cada indicador. El primer GET de un proyecto sin indicadores migra
 * Dimensiones en el backend. Devuelve `releer` para un reintento.
 */
export function useIndicadoresDeLaBase(base: string | null): { releer: () => void } {
  const [vuelta, setVuelta] = useState(0);
  const releer = useCallback(() => setVuelta((n) => n + 1), []);

  useEffect(() => {
    if (!base) return undefined;
    const st = useIndicadoresStore.getState();
    st.empezarLectura(base);
    const control = new AbortController();
    const { signal } = control;
    (async () => {
      let doc: DocumentoDeIndicadores;
      try {
        doc = await apiIndicadoresLeer(base, { signal });
      } catch (e) {
        if (!abortado(e)) useIndicadoresStore.getState().fallo(base, mensajeDe(e));
        return;
      }
      if (signal.aborted) return;
      useIndicadoresStore.getState().leido(base, doc);
      await refrescarCifras(base, doc.indicadores.map((i) => i.id), signal);
    })();
    return () => control.abort();
  }, [base, vuelta]);

  return { releer };
}
