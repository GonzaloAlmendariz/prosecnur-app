/**
 * Procedencia del marco en la cabecera "Diseño vigente": el aviso con su causa
 * y la acción que lleva a reconstruirlo. Antes era una frase naranja suelta,
 * "Marco: no consta de qué bases salió; reconstrúyelo", sin camino para
 * hacerlo.
 *
 * El marco se construye en Datos, pestaña Fuentes ("Construir marco"); la
 * acción navega ahí por dirección canónica.
 */
import { useInRouterContext, useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

import { PulsoButton } from "../../../components/PulsoButton";
import { serializarDireccion } from "../../../lib/navegacion/direccion";

export const DESTINO_RECONSTRUIR_MARCO = serializarDireccion({
  modulo: "calc-muestra",
  modo: "opinion-universitaria",
  seccion: "definicion",
  pestana: "def-bases",
});

function AbrirFuentes() {
  const navigate = useNavigate();
  return (
    <PulsoButton variant="link" size="sm" nav onClick={() => navigate(DESTINO_RECONSTRUIR_MARCO)}>
      Abrir Fuentes
    </PulsoButton>
  );
}

export function AvisoProcedenciaMarco({ texto }: { texto: string }) {
  // La cabecera también se monta en pruebas sin router; ahí el aviso sigue y
  // solo cae la acción.
  const conRouter = useInRouterContext();
  return (
    <span className="rec-resumen-procedencia" role="status">
      <AlertTriangle size={14} aria-hidden="true" />
      <span>{texto}</span>
      {conRouter ? <AbrirFuentes /> : null}
    </span>
  );
}
