/**
 * Resaltado cruzado e interacciones entre bloques en la Vista previa de la app
 * (E5). Junta el estado efímero del lector (`useLectorStore`), el filtro de la
 * dirección y las reglas puras de `Resaltado.ts`:
 *
 * - un clic en una categoría la fija: resalta o, si el bloque lo declara, filtra a
 *   otros bloques (su filtro viaja a R en el corte de cada uno, `useResultados`);
 * - resaltar una categoría quita el filtro de su pregunta, y filtrar por una
 *   pregunta suelta su resaltado;
 * - cambiar de página o salir de la Vista previa suelta lo fijado.
 *
 * Solo para la app (lee un store). El visor arma lo mismo con estado local y las
 * mismas funciones puras.
 */

import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { useLectorStore } from "../estado/useLectorStore";
import type { FiltroActivo, Resaltado } from "../modelo/contratoVista";
import type { Filtro, Pagina, Tablero } from "../modelo/tipos";
import { accionDelClic, alternarFijado, fijadoTrasFiltrar, filtrosDeLaPagina, resaltadosDeLaPagina, textoDelResaltado, type FiltrosDeLaPagina } from "./publicado/Resaltado";
import { useClicDelLector } from "./publicado/useClicDelLector";
import { leerPermisos } from "./publicado/permisosDelLector";
import { rotulosDelBloque } from "../modelo/bases";

export type InteraccionesEnLaApp = {
  /** Contenedor de la página: el clic en una categoría se escucha aquí. */
  contenedor: RefObject<HTMLDivElement | null>;
  /** Resaltado único para `PaginaRender` mientras no reciba uno por bloque. */
  resaltado: Resaltado;
  /** Resaltado de cada bloque (respeta "No afecta" y "Filtra"). */
  resaltados: Record<string, Resaltado>;
  filtros: FiltrosDeLaPagina;
  /** La ficha "Resaltado: ..." de la barra de filtros, o `null`. */
  ficha: { texto: string; accion: "resalta" | "filtra"; alQuitar: () => void } | null;
};

const SIN_FILTROS: FiltrosDeLaPagina = { porBloque: {}, notas: {} };

export function useInteraccionesEnLaApp(o: {
  activo: boolean;
  tablero: Tablero | null;
  pagina: Pagina | null;
  filtro: FiltroActivo;
  ponerFiltro: (f: readonly Filtro[]) => void;
  rotulo: (variable: string) => string;
  categoria: (variable: string, codigo: string) => string | null;
}): InteraccionesEnLaApp {
  const contenedor = useRef<HTMLDivElement>(null);
  const puntero = useLectorStore((s) => s.resaltado);
  const fijado = useLectorStore((s) => s.fijado);
  const fijar = useLectorStore((s) => s.fijar);
  const { activo, tablero, pagina, filtro, ponerFiltro, rotulo, categoria } = o;

  // Otra página o fuera de la Vista previa: lo fijado no se arrastra.
  const paginaId = pagina?.id ?? null;
  useEffect(() => {
    fijar(null);
  }, [paginaId, activo, fijar]);

  // Un filtro por la pregunta resaltada suelta el resaltado.
  useEffect(() => {
    const siguiente = fijadoTrasFiltrar(useLectorStore.getState().fijado, filtro);
    if (siguiente !== useLectorStore.getState().fijado) fijar(siguiente);
  }, [filtro, fijar]);

  const alClic = useCallback(
    (origen: string, cat: NonNullable<Resaltado>, conModificador: boolean) => {
      const bloque = pagina?.bloques.find((b) => b.id === origen);
      if (!bloque || !pagina || !leerPermisos(bloque.interaccion).resaltar) return;
      const accion = accionDelClic(bloque, pagina, conModificador);
      const r = alternarFijado(useLectorStore.getState().fijado, cat, origen, accion, filtro);
      fijar(r.fijado);
      if (r.filtro !== filtro) ponerFiltro(r.filtro);
    },
    [pagina, filtro, fijar, ponerFiltro],
  );
  useClicDelLector(contenedor, puntero, activo ? alClic : null);

  const filtros = useMemo(() => {
    if (!activo || !pagina || !tablero) return SIN_FILTROS;
    return filtrosDeLaPagina(pagina, filtro, fijado, tablero.cortes.variables, (b) => tituloDelBloque(b, rotulosDelBloque(tablero, pagina, b)), rotulo);
  }, [activo, pagina, tablero, filtro, fijado, rotulo]);

  const resaltados = useMemo(() => (pagina ? resaltadosDeLaPagina(pagina, fijado, puntero, filtro) : {}), [pagina, fijado, puntero, filtro]);

  const ficha = useMemo(() => {
    if (!activo || !fijado) return null;
    const { variable, codigo } = fijado.categoria;
    return { texto: textoDelResaltado(rotulo(variable), categoria(variable, codigo), fijado.accion), accion: fijado.accion, alQuitar: () => fijar(null) };
  }, [activo, fijado, rotulo, categoria, fijar]);

  return { contenedor, resaltado: puntero ?? fijado?.categoria ?? null, resaltados, filtros, ficha };
}
