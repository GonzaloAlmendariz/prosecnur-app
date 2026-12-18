import { useEffect, useState } from "react";
import { Alert } from "../components/Alert";
import { LoadingBlock } from "../components/States";
import { apiPublicArtifact, type PublicArtifactDescriptor } from "../api/client";
import MonitoreoPublicReportPage from "../features/monitoreo/public/MonitoreoPublicReportPage";

// El modo público solo sirve el informe de Monitoreo. El tablero anterior del Dashboard, que se publicaba aquí, se
// retiró el 2026-12-09 (decisión de Gonzalo): el tablero se publica como paquete, sin servidor (ADR 0151).
const SIN_TABLERO = "Este tablero se publicó con una versión anterior de la app. Para verlo, publícalo otra vez desde Presentaciones, Publicación.";

export default function PublicArtifactApp() {
  const [artifact, setArtifact] = useState<PublicArtifactDescriptor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    apiPublicArtifact()
      .then((next) => {
        if (!cancelled) setArtifact(next);
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <LoadingBlock label="Cargando la publicación…" />;

  if (error) {
    return (
      <div className="pulso-public-artifact-error">
        <Alert kind="error">{error}</Alert>
      </div>
    );
  }

  if (artifact?.kind === "monitoreo") {
    return <MonitoreoPublicReportPage artifact={artifact} />;
  }

  return (
    <div className="pulso-public-artifact-error">
      <Alert kind="info">{SIN_TABLERO}</Alert>
    </div>
  );
}
