import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { conDistrito, PARAM_DISTRITO } from "./direccion";

/**
 * El `distrito` abierto en Territorio de Hojas de ruta (param de alcance, ADR 0044 y enmienda del ADR 0114): su
 * ubigeo. Como `useCiudad`, se escribe con `replace` (entrar a un distrito es encuadrar, no navegar) y vive en
 * `lib/navegacion/` por el contrato `lectoresDeDireccion`.
 */
export function useDistrito(): [string | null, (valor: string | null) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const distrito = new URLSearchParams(location.search).get(PARAM_DISTRITO);
  const escribir = useCallback(
    (valor: string | null) => navigate(`${location.pathname}${conDistrito(location.search, valor)}`, { replace: true }),
    [location.pathname, location.search, navigate],
  );
  return [distrito && distrito.trim() ? distrito.trim() : null, escribir];
}
