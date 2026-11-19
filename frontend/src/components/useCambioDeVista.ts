import { useContext, useState } from "react";
import { UNSAFE_LocationContext } from "react-router-dom";
import { direccionDelCambio, type EjeDeVista, type SentidoDeVista } from "../lib/navegacion/ordenDeVista";

/**
 * Transición al cambiar de sección o de pestaña dentro de un módulo (6 nov 2026, pulido de UI: el sistema de
 * movimiento tenía entrada de RUTA pero no de sección/pestaña, que viven en la query y no re-montan nada; el
 * contenido saltaba). La fase "a" | "b" alterna cada vez que cambian `seccion` o `pestana` (o sus alias
 * heredados), así la hoja puede reiniciar la animación cambiando de nombre de keyframe sin re-montar la vista ni
 * perder su estado. `panel` y `foco` NO cuentan: abrir un panel no es cambiar de vista.
 *
 * Desde el 18 nov 2026 el cambio lleva además su eje y su sentido (`lib/navegacion/ordenDeVista.ts`): la hoja
 * hace entrar el cuerpo desde el lado hacia el que se navegó.
 *
 * Fuera de un router (modo público, tests) no hay cambio.
 */
export function claveDeVista(search: string): string {
  const q = new URLSearchParams(search);
  const seccion = q.get("seccion") ?? q.get("stage") ?? q.get("mesa") ?? q.get("desk") ?? "";
  const pestana = q.get("pestana") ?? q.get("tab") ?? q.get("step") ?? "";
  return `${seccion}|${pestana}`;
}

export type CambioDeVista = {
  fase: "a" | "b";
  eje: EjeDeVista;
  /** null: alguna de las dos claves no está en el orden declarado; se usa el gesto sin dirección. */
  sentido: SentidoDeVista | null;
};

export function useCambioDeVistaConDireccion(): CambioDeVista | null {
  // LocationContext directo (y no useLocation) para no romper fuera de un <Router>.
  const ctx = useContext(UNSAFE_LocationContext);
  const search = ctx?.location?.search ?? null;
  const pathname = ctx?.location?.pathname ?? null;
  // Se deriva en el render (y no en un efecto) para que la marca llegue al DOM en el mismo commit que la vista
  // nueva: así PageFrame sabe, en su layout effect, que la entrada ya la hace la hoja.
  const [visto, setVisto] = useState<{ ruta: string | null; search: string | null; cambio: CambioDeVista | null }>(
    { ruta: pathname, search, cambio: null },
  );
  if (search === null || pathname === null) return visto.cambio;
  if (visto.ruta === pathname && visto.search === search) return visto.cambio;
  let cambio = visto.cambio;
  // Un cambio de ruta ya tiene su entrada (`.pulso-route-surface`): aquí sólo la vista dentro de la ruta.
  if (visto.ruta === pathname && visto.search !== null && claveDeVista(visto.search) !== claveDeVista(search)) {
    const { eje, sentido } = direccionDelCambio({ pathname, search: visto.search }, { pathname, search });
    cambio = { fase: visto.cambio?.fase === "a" ? "b" : "a", eje, sentido };
  }
  setVisto({ ruta: pathname, search, cambio });
  return cambio;
}

/** Firma de siempre: solo la fase. */
export function useCambioDeVista(): "a" | "b" | null {
  return useCambioDeVistaConDireccion()?.fase ?? null;
}
