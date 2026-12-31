// Aviso único de las entrevistas con GPS cuya distancia no se pudo medir. No están en observación por eso: se dice
// cuántas son y se vuelve a medir desde aquí.

import { useState } from "react";
import { apiMonitoreoTerritorialMedirGps } from "../../../../../api/monitoreoTerritorialGps";
import { Alert } from "../../../../../components/Alert";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { fmt } from "../rotulos";

export function fraseDeGpsSinMedir(n: number, validas: number): string {
  const base = validas > 0 && n >= validas ? `Las ${fmt(n)} entrevistas válidas` : `${fmt(n)} ${n === 1 ? "entrevista válida" : "entrevistas válidas"}`;
  return `${base} con GPS ${n === 1 ? "no tiene" : "no tienen"} medida la distancia a su manzana. No están en observación por ese motivo.`;
}

export function GpsSinMedir({ n, validas, fase, onMedido }: { n: number; validas: number; fase: string; onMedido?: () => Promise<void> | void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  if (!(n > 0)) return null;
  const medir = async () => {
    setOcupado(true);
    setError("");
    try {
      await apiMonitoreoTerritorialMedirGps(fase);
      await onMedido?.();
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo volver a medir.");
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Alert
      kind={error ? "error" : "info"}
      acciones={onMedido ? <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => { void medir(); }}>{ocupado ? "Midiendo" : "Medir de nuevo"}</PulsoButton> : undefined}
    >
      {error || fraseDeGpsSinMedir(n, validas)}
    </Alert>
  );
}
