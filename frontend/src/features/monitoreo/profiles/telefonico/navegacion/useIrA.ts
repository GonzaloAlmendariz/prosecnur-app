import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { searchConNivel, useSeccion } from "../../../../../lib/navegacion/useDireccion";

/**
 * Ir a otra pestaña del telefónico desde un vacío (decisión del 10-12: "botón en
 * cada vacío" de conexión). Escribe sección y pestaña con la gramática canónica,
 * que suelta panel y foco al cambiar de nivel padre.
 */
export function useIrA() {
  const navigate = useNavigate();
  const { hrefDe } = useSeccion("monitoreo");
  return useCallback((seccion: string, pestana: string) => {
    const [ruta, query = ""] = hrefDe("seccion", seccion).split("?");
    navigate(`${ruta}${searchConNivel(query ? `?${query}` : "", "pestana", pestana)}`);
  }, [hrefDe, navigate]);
}
