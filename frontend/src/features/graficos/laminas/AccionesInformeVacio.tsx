// Acciones del informe vacío (G2 del revamp de Gráficos, 19-12): el informe empieza en blanco y se arma lámina por
// lámina, así que hay un solo botón, "Agregar lámina". En un estudio con estilo de cliente (ACNUR), donde el programa
// arma el informe entero, se suma "Armar con el estilo de cliente", que lleva a la pestaña donde se elige ese estilo.

import { Plus } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { useFormatoVigente } from "../formato/useFormatos";
import { useIrAPlantillas } from "../plantillas/useIrAPlantillas";

export const ROTULO_AGREGAR_LAMINA = "Agregar lámina";
export const ROTULO_ARMAR_CON_ESTILO = "Armar con el estilo de cliente";

/** ¿El formato vigente es el de un cliente? Pulso es el de la casa: con él no se ofrece armar el informe entero. */
export const conEstiloDeCliente = (formatoId: string | null | undefined): boolean => !!formatoId && formatoId !== "pulso";

export function AccionesInformeVacio({ onAgregar }: { onAgregar: () => void }) {
  const formato = useFormatoVigente();
  const irAlEstilo = useIrAPlantillas();
  return (
    <div className="pulso-f6-vacio-acciones">
      <PulsoButton variant="primary" onClick={onAgregar} data-agregar-lamina="">
        <Plus size={14} aria-hidden="true" />
        {ROTULO_AGREGAR_LAMINA}
      </PulsoButton>
      {conEstiloDeCliente(formato?.id) && (
        <PulsoButton variant="secondary" onClick={irAlEstilo} data-armar-estilo-cliente="">
          {ROTULO_ARMAR_CON_ESTILO}
        </PulsoButton>
      )}
    </div>
  );
}
