import { useCallback, useMemo, useRef, useState } from "react";

export type SeleccionDeFilas = {
  /** Claves elegidas que están a la vista, en el orden de la tabla. */
  elegidas: string[];
  esta: (clave: string) => boolean;
  /** Con `rango` (Mayús + clic) se eligen también las filas desde la última marcada. */
  alternar: (clave: string, rango?: boolean) => void;
  todas: boolean;
  alternarTodas: () => void;
  limpiar: () => void;
  /** Reemplaza lo marcado, para abrir con una propuesta. */
  fijar: (claves: readonly string[]) => void;
};

/**
 * Selección múltiple de una tabla. Solo valen las filas a la vista: un filtro nuevo deja fuera de la acción lo que ya no
 * se ve, y al quitarlo la selección vuelve.
 */
export function useSeleccionDeFilas(claves: readonly string[]): SeleccionDeFilas {
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(() => new Set());
  const ultima = useRef<string | null>(null);
  const elegidas = useMemo(() => [...new Set(claves)].filter((clave) => marcadas.has(clave)), [claves, marcadas]);
  const vistas = useMemo(() => new Set(claves).size, [claves]);

  const alternar = useCallback((clave: string, rango = false) => {
    const desde = rango && ultima.current != null ? claves.indexOf(ultima.current) : -1;
    const hasta = claves.indexOf(clave);
    ultima.current = clave;
    setMarcadas((previas) => {
      const siguiente = new Set(previas);
      const marcar = !previas.has(clave);
      const tramo = desde >= 0 && hasta >= 0 ? claves.slice(Math.min(desde, hasta), Math.max(desde, hasta) + 1) : [clave];
      for (const item of tramo) marcar ? siguiente.add(item) : siguiente.delete(item);
      return siguiente;
    });
  }, [claves]);

  const todas = vistas > 0 && elegidas.length === vistas;
  const alternarTodas = useCallback(() => {
    ultima.current = null;
    setMarcadas(todas ? new Set() : new Set(claves));
  }, [claves, todas]);
  const limpiar = useCallback(() => {
    ultima.current = null;
    setMarcadas(new Set());
  }, []);
  const fijar = useCallback((nuevas: readonly string[]) => {
    ultima.current = null;
    setMarcadas(new Set(nuevas));
  }, []);

  return { elegidas, esta: (clave) => marcadas.has(clave), alternar, todas, alternarTodas, limpiar, fijar };
}
