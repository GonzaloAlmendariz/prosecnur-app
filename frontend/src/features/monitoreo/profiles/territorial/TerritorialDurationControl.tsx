import { memo } from "react";
import type {
  MonitoreoTerritorialConfig,
  MonitoreoTerritorialDashboard,
  TerritorialResponseAuditRow,
} from "../../../../api/client";
import { DuracionTab } from "./control/DuracionTab";

/**
 * Control › Señales › Duración. La vista heredada (Validación › Duración) la monta con su firma de siempre; el
 * contenido vive en `control/DuracionTab.tsx` sobre la base de Señales. La selección de caso y el salto a
 * Geolocalización ya no aplican: el código de cada caso abre su ficha en la Bandeja.
 */
function TerritorialDurationControlImpl({ reports }: {
  config?: MonitoreoTerritorialConfig | null;
  reports: MonitoreoTerritorialDashboard;
  selectedResponseId?: string;
  onOpenGeoCase: (row: TerritorialResponseAuditRow) => void;
  onSelectResponse?: (responseId: string) => void;
}) {
  return <DuracionTab reports={reports} />;
}

export const TerritorialDurationControl = memo(TerritorialDurationControlImpl);
