import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  conCompararTablero,
  conFiltroTablero,
  conNivel,
  conVistaPreviaTablero,
  leerCompararTablero,
  leerFiltroTablero,
  leerVistaPreviaTablero,
} from "../../../../lib/navegacion/direccion";
import type { Filtro } from "../modelo/tipos";

export type AlcanceTablero = {
  /** `vista=previa`: la sección se ve como la verá el lector. */
  vistaPrevia: boolean;
  ponerVistaPrevia: (previa: boolean) => void;
  /** `filtro=variable:codigo[,variable:codigo]`: hasta dos pares. */
  filtro: readonly Filtro[];
  ponerFiltro: (filtro: readonly Filtro[]) => void;
  /** `comparar=<variable>`: la pregunta de "Comparar por" del lector, o `null`. */
  comparar: string | null;
  ponerComparar: (variable: string | null) => void;
  /** `foco=<bloque>`: el bloque seleccionado en Diseño, para que el enlace lo abra seleccionado. */
  ponerFoco: (bloque: string | null) => void;
};

/**
 * Los dos params de alcance del tablero (plan de construcción, sección 3.4). Se leen
 * y se escriben con las funciones de `lib/navegacion/direccion.ts`, su dueño, y con
 * `replace`: prender la Vista previa o cambiar el filtro encuadra la vista, no es
 * otra parada del historial. Es el único lector de esos params en el módulo.
 * También escribe `foco` (el bloque seleccionado), con `replace` por lo mismo.
 */
export function useAlcanceTablero(): AlcanceTablero {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const vistaPrevia = useMemo(() => leerVistaPreviaTablero(search), [search]);
  const filtro = useMemo(() => leerFiltroTablero(search), [search]);
  const ponerVistaPrevia = useCallback(
    (previa: boolean) => navigate(`${pathname}${conVistaPreviaTablero(search, previa)}`, { replace: true }),
    [navigate, pathname, search],
  );
  const ponerFiltro = useCallback(
    (siguiente: readonly Filtro[]) => navigate(`${pathname}${conFiltroTablero(search, siguiente)}`, { replace: true }),
    [navigate, pathname, search],
  );
  const comparar = useMemo(() => leerCompararTablero(search), [search]);
  const ponerComparar = useCallback(
    (variable: string | null) => navigate(`${pathname}${conCompararTablero(search, variable)}`, { replace: true }),
    [navigate, pathname, search],
  );
  const ponerFoco = useCallback(
    (bloque: string | null) => {
      const siguiente = conNivel(search, "foco", bloque);
      if (siguiente !== search) navigate(`${pathname}${siguiente}`, { replace: true });
    },
    [navigate, pathname, search],
  );
  return { vistaPrevia, ponerVistaPrevia, filtro, ponerFiltro, comparar, ponerComparar, ponerFoco };
}
