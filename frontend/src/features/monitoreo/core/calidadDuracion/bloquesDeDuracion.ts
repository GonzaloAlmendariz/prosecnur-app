import type { MonitoreoAcreditacionReports, MonitoreoReportBlock } from "../../../../api/monitoreo";

/** Los bloques de la hoja telefónica, donde el motor publica `calidad_duracion_*` (telefónico y acreditación). */
export function bloquesDeLaHojaTelefonica(reports: MonitoreoAcreditacionReports | null | undefined): MonitoreoReportBlock[] {
  return reports?.sheets?.find((hoja) => hoja.id === "monitoreo_telefonico")?.blocks ?? [];
}
