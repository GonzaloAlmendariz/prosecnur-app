// D6 (ADR 0142): la base panel como base de Analítica. Encendido, Frecuencias, Cruces, Indicadores y lo demás de
// Analítica leen una fila por persona con una columna por pregunta y medición, en lugar de cada medición por separado.
// La elección vive en la sesión (`analitica_base_derivada`) y viaja en el .pulso.

import { useState } from "react";

import { apiAnaliticaBaseDerivadaElegir } from "../../../api/analiticaBaseDerivada";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { toast } from "../../../components/toasterStore";
import { useSession } from "../../../lib/SessionContext";

export function InterruptorBasePanel() {
  const { state, refresh } = useSession();
  const [guardando, setGuardando] = useState(false);
  const activa = state?.analitica_base_derivada === "panel";

  const cambiar = async (encender: boolean) => {
    setGuardando(true);
    try {
      await apiAnaliticaBaseDerivadaElegir(encender ? "panel" : "");
      await refresh();
      // Las pestañas que ya leyeron la base la vuelven a pedir (mismo evento que al cambiar de fuente).
      window.dispatchEvent(new Event("pulso:session-changed"));
    } catch (e) {
      toast.error("No se pudo cambiar la base de Analítica", { detalle: e instanceof Error ? e.message : String(e) });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="comparativos-base-panel-interruptor" data-base-derivada={activa ? "panel" : "mediciones"}>
      <PulsoSwitch
        checked={activa}
        disabled={guardando}
        onCheckedChange={(v) => { void cambiar(v); }}
        label="Analizar la base panel"
        description={activa
          ? "Frecuencias, Cruces e Indicadores leen la base panel: una fila por persona y una columna por medición."
          : "Frecuencias, Cruces e Indicadores leen cada medición por separado."}
      />
    </div>
  );
}
