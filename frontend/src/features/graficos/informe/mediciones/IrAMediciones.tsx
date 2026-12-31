// Del gráfico "Resultado por medición" a sus datos: las mediciones se escriben y se leen en Informe.

import { useLocation, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../components/PulsoButton";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../../lib/navegacion/useDireccion";

export function IrAMediciones() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <div className="pulso-f6-dato">
      <span className="pulso-f6-dato-rotulo">Mediciones anteriores</span>
      <span className="pulso-f6-dato-control">
        <PulsoButton variant="secondary" size="sm" nav onClick={() => navigate({ pathname, search: conNivel(searchConNivel(search, "pestana", "informe"), "foco", "mediciones") })}>Editar</PulsoButton>
      </span>
    </div>
  );
}
