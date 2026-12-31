// El reparto cambió y todavía no se descargó la base con él: se puede volver al anterior.

import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaConHora } from "../../../lib/formatoFecha";

export function VueltaAlReparto({ desde, ocupado, onVolver }: { desde: string; ocupado: boolean; onVolver: () => void }) {
  return (
    <div className="rec-tel-asg-bloque">
      <Alert kind="info" acciones={<PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={onVolver}>Volver al reparto anterior</PulsoButton>}>
        {`El reparto cambió el ${fechaConHora(desde)}. Se puede volver al anterior hasta descargar la base de barrido.`}
      </Alert>
    </div>
  );
}
