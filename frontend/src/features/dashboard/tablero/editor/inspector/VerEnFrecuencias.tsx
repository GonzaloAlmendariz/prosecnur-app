/**
 * Del bloque a su tabla en Procesamiento: "Ver en Frecuencias" bajo la pregunta del inspector abre Analítica en la
 * pestaña Frecuencias con esa pregunta elegida (`foco`). La cifra del tablero sale del mismo cálculo: allí se revisan
 * sus categorías, sus códigos especiales y la base antes de publicarla.
 */

import { useInRouterContext, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { serializarDireccion } from "../../../../../lib/navegacion/direccion";

/** La dirección de la tabla de una pregunta en Procesamiento > Analítica > Frecuencias. */
export function direccionDeFrecuencias(variable: string): string {
  return serializarDireccion({ modulo: "procesamiento", seccion: "analitica", pestana: "frecuencias", foco: variable });
}

/** Sin router (pruebas del inspector, visor publicado) no hay a dónde ir: el enlace no se dibuja. */
export function VerEnFrecuencias({ variable }: { variable: string }) {
  return useInRouterContext() ? <EnlaceAFrecuencias variable={variable} /> : null;
}

function EnlaceAFrecuencias({ variable }: { variable: string }) {
  const navigate = useNavigate();
  return (
    <PulsoButton variant="link" size="sm" nav className="tablero-insp-frecuencias" onClick={() => navigate(direccionDeFrecuencias(variable))}>
      Ver en Frecuencias
    </PulsoButton>
  );
}
