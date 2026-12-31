// Quiénes no reciben, por motivo. En Contactos cada motivo filtra la lista; en Reglas y en la carga abre esa lista filtrada.

import type { CuentaDeDestinatarios } from "../../../api/mailDestinatarios";
import type { FiltroDeEstado } from "../../../api/mailContactos";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { motivosFuera } from "./cuentaDeDestinatarios";
import "./motivosFuera.css";

type Props = {
  cuenta: CuentaDeDestinatarios;
  /** El motivo que filtra la lista a la vista. */
  activo?: FiltroDeEstado;
  /** Con el motivo ya activo, llega "todos". */
  onVer: (estado: FiltroDeEstado) => void;
};

export function MotivosFuera({ cuenta, activo, onVer }: Props) {
  const motivos = motivosFuera(cuenta);
  if (!motivos.length) return null;
  return (
    <div className="rec-motivos-fuera" role="group" aria-label="No reciben la invitación, por motivo">
      <span className="rec-motivos-fuera-rotulo">No reciben</span>
      {motivos.map((m) => (
        <ChipSeleccion
          key={m.id}
          etiqueta={m.rotulo}
          cifra={formatoConteo(m.personas)}
          activo={activo === m.id}
          title={activo === m.id ? "Quitar el filtro de la lista" : "Ver en la lista de contactos"}
          onAlternar={(si) => onVer(si ? m.id : "todos")}
        />
      ))}
    </div>
  );
}
