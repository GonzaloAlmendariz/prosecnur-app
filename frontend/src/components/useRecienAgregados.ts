import { useEffect, useState } from "react";
import "./recien-agregado.css";

/** Más ids nuevos que esto de una sola vez es una carga, un filtro o un pegado masivo, no un "agregar". */
export const TOPE_DE_RECIEN_AGREGADOS = 3;
/** Cuánto dura marcado un elemento si la lista no vuelve a cambiar. */
export const DURACION_DE_MARCA_MS = 600;

const NINGUNO: ReadonlySet<string> = new Set<string>();

type Visto = { clave: string | null | undefined; previos: ReadonlySet<string>; marcados: ReadonlySet<string> };

function mismosIds(previos: ReadonlySet<string>, ids: readonly string[]): boolean {
  if (previos.size !== ids.length) return false;
  for (const id of ids) if (!previos.has(id)) return false;
  return true;
}

/**
 * Ids de la lista que no estaban en el render anterior, para que la fila recién agregada entre con un gesto
 * corto (`data-recien-agregado`, hoja recien-agregado.css). Vacío en el primer render (una lista que carga no
 * anima todas sus filas), cuando aparecen más de TOPE_DE_RECIEN_AGREGADOS ids de golpe, y al cambiar `clave`
 * (la pregunta abierta, el filtro activo): ahí se reinicia sin marcar nada. La marca se deriva en el render, para
 * llegar al DOM en el mismo commit que la fila, y se apaga al siguiente cambio de la lista o a los 600 ms, lo
 * que ocurra primero: así un re-render ajeno no repite el gesto.
 */
export function useRecienAgregados(ids: readonly string[], clave?: string | null): ReadonlySet<string> {
  const [visto, setVisto] = useState<Visto>(() => ({ clave, previos: new Set(ids), marcados: NINGUNO }));
  let actual = visto;
  if (visto.clave !== clave) {
    actual = { clave, previos: new Set(ids), marcados: NINGUNO };
    setVisto(actual);
  } else if (!mismosIds(visto.previos, ids)) {
    const nuevos = ids.filter((id) => !visto.previos.has(id));
    // Solo cuenta como agregar si la lista crece en exactamente los ids nuevos: un renombre, un reemplazo o un
    // agregar con borrar en el mismo render hacen salir un id anterior y no marcan nada.
    const soloCrece = ids.length === visto.previos.size + nuevos.length;
    const marcados = soloCrece && nuevos.length > 0 && nuevos.length <= TOPE_DE_RECIEN_AGREGADOS ? new Set(nuevos) : NINGUNO;
    actual = { clave, previos: new Set(ids), marcados };
    setVisto(actual);
  }

  const marcados = actual.marcados;
  useEffect(() => {
    if (marcados.size === 0) return undefined;
    const reloj = window.setTimeout(() => {
      setVisto((v) => (v.marcados === marcados ? { ...v, marcados: NINGUNO } : v));
    }, DURACION_DE_MARCA_MS);
    return () => window.clearTimeout(reloj);
  }, [marcados]);

  return marcados;
}

/**
 * Lleva a la vista la fila recién agregada si quedó fuera de su contenedor con scroll. Va como `ref` solo
 * mientras la fila está marcada (`ref={marcada ? llevarALaVista : undefined}`): al ser una referencia estable,
 * React la llama una vez por marca y no en cada render. Sin movimiento reducido el desplazamiento es suave.
 */
export function llevarALaVista(el: HTMLElement | null): void {
  if (!el || typeof el.scrollIntoView !== "function") return;
  const reducido = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
}
