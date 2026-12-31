import { apiCargaMonitoreoHandoffPromote, type CargaMonitoreoHandoffStatus } from "../../../api/client";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { ProcessingSourcesProfile } from "../CargaSourcesModel";
import { pedirConfirmacionDeCarga, type ConfirmacionDeCarga } from "./ConfirmarAccionDeCarga";

const plural = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

/**
 * Lo que dice la confirmación de traer el trabajo de campo. Si ya hay base, la
 * reemplaza: la acción va en rojo y dice cuántas filas se pierden.
 */
export function confirmacionDeTraer({
  fuente,
  procesables,
  filasDeLaBaseActual,
}: {
  /** Nombre de la fuente; vacío si Monitoreo no lo publica. */
  fuente: string;
  procesables: number;
  /** `null` si todavía no hay base de procesamiento. */
  filasDeLaBaseActual: number | null;
}): ConfirmacionDeCarga {
  const trae = `${fuente ? `"${fuente}"` : "El trabajo de campo"} trae ${plural(procesables, "respuesta procesable", "respuestas procesables")}.`;
  if (filasDeLaBaseActual === null) {
    return {
      titulo: "Traer el trabajo de campo",
      causa: `${trae} Se crea la base de procesamiento con esta fuente.`,
      accion: "Traer las respuestas",
      tono: "modulo",
    };
  }
  return {
    titulo: "Reemplazar la base con el trabajo de campo",
    causa: `${trae} Reemplazan la base actual de ${plural(filasDeLaBaseActual, "fila", "filas")}.`,
    accion: "Reemplazar la base",
    icono: "reemplazar",
  };
}

/**
 * Trae a Procesamiento el trabajo de campo ya validado de Monitoreo: confirma,
 * lo promueve, relee la revisión y deja el aviso con lo que entró.
 */
export async function traerTrabajoDeCampo({
  traspaso: handoffStatus,
  perfil: monitoringProfile,
  fuenteSeleccionada: selectedMonitoringSourceId,
  setError,
  setBusy,
  setAviso: setHandoffMessage,
  refresh,
  leerRevision: loadReconciliacion,
}: {
  traspaso: CargaMonitoreoHandoffStatus | null;
  perfil: ProcessingSourcesProfile | null;
  fuenteSeleccionada: string | null;
  setError: (mensaje: string) => void;
  setBusy: (mensaje: string) => void;
  setAviso: (mensaje: string) => void;
  refresh: () => Promise<void>;
  /** Relee la revisión y abre las variables extra si las hay. */
  leerRevision: (abrirSiHayExtra: boolean) => Promise<void>;
}) {
  if (
    !handoffStatus
    || (monitoringProfile !== "telefonico" && monitoringProfile !== "territorial" && monitoringProfile !== "aulas")
  ) return;
  const selectedSource = handoffStatus.sources?.find(
    (source) => source.source_id === selectedMonitoringSourceId,
  );
  if (monitoringProfile !== "territorial" && handoffStatus.sources?.length && !selectedSource) {
    setError("Selecciona una fuente de Monitoreo antes de traerla a Procesamiento.");
    return;
  }
  const sourceLabel = selectedSource?.label || handoffStatus.source.label || "";
  const processable = selectedSource?.counts.processable ?? handoffStatus.counts.processable;
  const confirmada = await pedirConfirmacionDeCarga(confirmacionDeTraer({
    fuente: sourceLabel,
    procesables: processable,
    filasDeLaBaseActual: handoffStatus.existing_base.present ? handoffStatus.existing_base.n_filas : null,
  }));
  if (!confirmada) return;
  setError("");
  setHandoffMessage("");
  setBusy("Trayendo tu trabajo de campo al procesamiento");
  try {
    const result = await apiCargaMonitoreoHandoffPromote(
      selectedMonitoringSourceId ? { source_id: selectedMonitoringSourceId } : {},
    );
    await refresh();
    // El handoff trae data de Monitoreo que puede incluir variables de
    // versiones viejas del formulario: ofrece reconciliarlas.
    await loadReconciliacion(true);
    const fr = result.filter_report ?? {};
    const nf = (n?: number) => formatoConteo(n ?? 0);
    const traidas = result.data?.n_filas ?? fr.filas_incluidas ?? 0;
    const desglose = [
      fr.validada != null ? `${nf(fr.validada)} validadas` : null,
      fr.revision ? `${nf(fr.revision)} en revisión` : null,
    ].filter(Boolean).join(", ");
    const fuera = fr.no_defendible_excluidos ?? (result.excluidas ?? []).reduce((n, e) => n + e.respuestas, 0);
    const excluidas = fuera ? ` ${nf(fuera)} quedaron fuera porque no cuentan en Monitoreo.` : "";
    setHandoffMessage(
      `${nf(traidas)} respuestas traídas${desglose ? ` (${desglose})` : ""}.${excluidas} Ya puedes validar y codificar.`,
    );
  } catch (e: unknown) {
    setError((e as Error).message);
  } finally {
    setBusy("");
  }
}
