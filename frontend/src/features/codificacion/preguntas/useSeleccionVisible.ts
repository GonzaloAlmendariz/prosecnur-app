import { useEffect, useRef } from "react";
import { seleccionInicial, type FiltroPreguntas, type SeccionDeUnidades, type Unidad } from "./modeloUnidades";

/**
 * El inspector muestra una fila que se ve: al entrar, la primera por decidir (H8); si un cambio de filtro o de
 * búsqueda deja fuera la elegida, la primera visible. La regla vive en `seleccionInicial`.
 */
export function useSeleccionVisible({ cargadas, filtro, consulta, unidades, secciones, seleccion, seleccionar }: {
  cargadas: boolean;
  filtro: FiltroPreguntas;
  consulta: string;
  unidades: readonly Unidad[];
  secciones: readonly SeccionDeUnidades[];
  seleccion: string | null;
  seleccionar: (id: string | null) => void;
}) {
  const vistaAnterior = useRef(`${filtro}|${consulta}`);
  useEffect(() => {
    if (!cargadas) return;
    const vista = `${filtro}|${consulta}`;
    const cambioLaVista = vista !== vistaAnterior.current;
    vistaAnterior.current = vista;
    const inicial = seleccionInicial(unidades, secciones.flatMap((s) => s.unidades), seleccion, cambioLaVista);
    if (inicial !== seleccion) seleccionar(inicial);
  }, [cargadas, filtro, consulta, unidades, secciones, seleccion, seleccionar]);
}
