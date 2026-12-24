import { useState } from "react";
import { Alert } from "../../components/Alert";
import { PulsoButton } from "../../components/PulsoButton";
import {
  apiCargaMonitoreoHandoffStatus,
  apiEstudioProcessingSuggestions,
  type CargaMonitoreoHandoffStatus,
  type EstudioProcessingSuggestions,
} from "../../api/client";
import {
  processingProfileFromMonitoring,
  type ProcessingSourcesProfile,
} from "./CargaSourcesModel";
import "./pestanas/traslado/traslado.css";

export type CargaMonitoringDiscoveryResult = {
  suggestions: EstudioProcessingSuggestions | null;
  handoff: CargaMonitoreoHandoffStatus | null;
  profile: ProcessingSourcesProfile | null;
  selectedSourceId: string | null;
};

export function CargaMonitoringDiscovery({
  reviewLabel,
  onDiscovered,
}: {
  reviewLabel: string;
  onDiscovered: (result: CargaMonitoringDiscoveryResult) => void;
}) {
  const [result, setResult] = useState<CargaMonitoringDiscoveryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function reviewMonitoring() {
    const revoked: CargaMonitoringDiscoveryResult = {
      suggestions: null,
      handoff: null,
      profile: null,
      selectedSourceId: null,
    };
    setResult(null);
    onDiscovered(revoked);
    setLoading(true);
    setError("");
    const [handoffResult, suggestionsResult] = await Promise.allSettled([
      apiCargaMonitoreoHandoffStatus(),
      apiEstudioProcessingSuggestions(),
    ]);

    if (handoffResult.status !== "fulfilled" || suggestionsResult.status !== "fulfilled") {
      const reason = handoffResult.status === "rejected"
        ? handoffResult.reason
        : suggestionsResult.status === "rejected"
          ? suggestionsResult.reason
          : null;
      setResult(null);
      onDiscovered(revoked);
      setError(reason instanceof Error ? reason.message : "No se pudo revisar Monitoreo.");
      setLoading(false);
      return;
    }

    const handoff = handoffResult.value;
    const suggestions = suggestionsResult.value;
    const next = {
      suggestions,
      handoff,
      profile: processingProfileFromMonitoring(suggestions),
      selectedSourceId: handoff.sources?.[0]?.source_id ?? handoff.source?.source_id ?? null,
    };
    setResult(next);
    onDiscovered(next);
    setLoading(false);
  }

  // Un perfil sin traslado propio (sin familia declarada) lo dice aquí; los demás abren su tarjeta debajo.
  const sinModo = result !== null && result.profile === null;

  return (
    <div className="carga-traslado-lectura">
      {result ? <span data-audit-ready="monitoring-reviewed" hidden /> : null}
      <span>
        {!result
          ? "Lee el corte de campo guardado en el proyecto. No se contacta ninguna plataforma."
          : sinModo ? "Monitoreo no tiene un modo con públicos o respuestas para trasladar." : "Corte leído de Monitoreo."}
      </span>
      <PulsoButton variant={result ? "secondary" : "primary"} disabled={loading} onClick={() => void reviewMonitoring()}>
        {loading ? "Leyendo el corte" : result ? "Leer de nuevo" : reviewLabel}
      </PulsoButton>
      {error ? <div role="alert"><Alert kind="error">{error}</Alert></div> : null}
    </div>
  );
}
