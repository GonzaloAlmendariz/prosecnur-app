// Ir a la pestaña Plantillas desde la barra de Láminas, desde el vacío o desde un enlace viejo con `panel=armar-desde`.
// Cambia la pestaña y el foco y quita el panel: la dirección que queda describe lo que se ve.

import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { conNivel } from "../../../lib/navegacion/direccion";

export function useIrAPlantillas(): () => void {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return useCallback(() => {
    // Plantillas es ahora Informe › Estilo de cliente; "plantillas" queda como alias que se lee pero no se escribe.
    const limpia = conNivel(search, "panel", null);
    navigate(`${pathname}${conNivel(conNivel(limpia, "pestana", "informe"), "foco", "estilo-cliente")}`);
  }, [navigate, pathname, search]);
}
