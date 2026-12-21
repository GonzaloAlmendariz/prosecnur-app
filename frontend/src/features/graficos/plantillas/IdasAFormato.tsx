// Dónde se editan los colores de una plantilla (pedido de Gonzalo, 2026-12-21): la tarjeta del formato en Plantillas
// muestra los colores pero no se editan ahí. Dos botones del kit abren la pestaña Formato en la pieza que los cambia:
// las paletas de las listas de respuestas y los colores de portada, sección y pie. Salen también con "En blanco".

import { useLocation, useNavigate } from "react-router-dom";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { PulsoButton } from "../../../components/PulsoButton";

export const IDAS_A_FORMATO = [
  { foco: "colores", rotulo: "Colores de las respuestas" },
  { foco: "partes", rotulo: "Portada, sección y pie" },
] as const;

export function IdasAFormato({ enBlanco }: { enBlanco: boolean }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const ir = (foco: string) => navigate({ pathname, search: conNivel(searchConNivel(search, "pestana", "identidad"), "foco", foco) });
  return (
    <div className="pulso-plantillas-idas" role="group" aria-labelledby="pulso-plantillas-idas-texto">
      <p id="pulso-plantillas-idas-texto" className="pulso-plantillas-idas-texto">
        {enBlanco
          ? "Los colores se editan en la pestaña Formato."
          : "Los colores se editan en la pestaña Formato. Al crear, las paletas de la plantilla reemplazan a las del proyecto con el mismo nombre."}
      </p>
      <span className="pulso-plantillas-idas-botones">
        {IDAS_A_FORMATO.map((i) => (
          <PulsoButton key={i.foco} variant="secondary" size="sm" nav onClick={() => ir(i.foco)}>{i.rotulo}</PulsoButton>
        ))}
      </span>
    </div>
  );
}
