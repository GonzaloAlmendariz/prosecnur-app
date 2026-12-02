// Telefónica › Entrega › Asignación a operadores (ADR 0155 §1, vista
// `telefonica.entrega.asignacion` del prototipo): qué operador atiende cada cuota y
// cuántos casos recibe. La configuración de la campaña todavía no guarda ese reparto,
// así que la pestaña muestra su vacío con la causa; el reparto por cuota se monta aquí.
//
// Contrato de Superficie: el panel es miembro del grupo de la pestaña
// (`material-campo/telefonica/entrega/asignacion`, intrinsic, declarado en el shell);
// el vacío va dentro del panel con el EstadoVacio del kit (C3). C5: vacío legítimo,
// ningún dato del reparto existe todavía en la campaña.

import { useNavigate } from "react-router-dom";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { Users } from "../../../vendor/lucide-react";

type Props = {
  config: ConfigTelefonica;
  /** Origen › Operadores de esta misma campaña. */
  hrefOperadores: string;
};

export function AsignacionTelefonica({ config, hrefOperadores }: Props) {
  const navigate = useNavigate();
  const sinOperadores = config.responsables.length === 0;
  return (
    <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Users size={16} aria-hidden /> Operadores por cuota</>}>
      {sinOperadores ? (
        <EstadoVacio
          icono={<Users size={18} />}
          titulo="Sin operadores"
          descripcion="La lista de operadores de la campaña está vacía."
          accion={<PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefOperadores)}>Abrir Operadores</PulsoButton>}
        />
      ) : (
        <EstadoVacio
          icono={<Users size={18} />}
          titulo="Sin reparto por cuota"
          descripcion="Los casos de cada cuota aún no tienen operador asignado."
        />
      )}
    </Panel>
  );
}
