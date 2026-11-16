// Lo puro del motor de Salidas de Monitoreo: qué PDF emite cada familia, sus textos, la lectura de la validación
// previa, de la evidencia y del paquete operativo territorial. Lo comparten la portada estándar de Salidas
// (`estandar/accionesDeSalida/`) y la mesa anterior (`MonitoreoOutputsWorkbench`), que lo reexporta. Sin React ni
// red: se prueba solo.

import type {
  MonitoreoDeliverablesPreflight,
  MonitoreoLastSheetsPublication,
  MonitoreoProcessingHandoffResult,
  MonitoreoPublicationEvidencePackResult,
  MonitoreoTerritorialOperationalPackageReviewResult,
} from "../../../api/monitoreo";
import { formatoConteo, formatoDecimal } from "../../../lib/formatoNumero";

export type OutputAudience = "client" | "internal";
export type OutputFamily = "acreditacion" | "territorial" | "telefonico" | "aulas";

/**
 * Qué PDF sabe emitir cada familia.
 *
 * La garantía vive acá y no en el call site a propósito: si el permiso
 * dependiera de que cada montaje recuerde pasar la prop, el primer montaje que
 * la olvide vuelve a ofrecer el documento equivocado.
 *
 * **`aulas.client` pasó a `true` el 2026-09-11.** Estaba en `false` porque
 * `.monitoreo_client_report_model_for_snapshot()` sólo ramificaba para
 * territorial y telefónico, así que cursos-horario caía al modelo de
 * acreditación y el botón habría entregado un documento con "actores" y
 * "encuestas" que ese perfil no tiene. Esa rama existe desde el 2026-08-27
 * (`build_monitoreo_aulas_report_model`) y el reporte se terminó el 2026-09-11:
 * el guard llevaba dos semanas protegiendo contra algo ya arreglado, y sólo se
 * vio al abrir la app y no encontrar la tarjeta.
 *
 * `aulas.production` sigue en `false`: el PDF de producción por aplicador es
 * otro reporte, y el motor de aulas no lo construye.
 */
export const PDF_POR_FAMILIA: Record<OutputFamily, { client: boolean; production: boolean }> = {
  acreditacion: { client: true, production: true },
  territorial: { client: true, production: true },
  telefonico: { client: true, production: true },
  aulas: { client: true, production: false },
};
export type PublicationStatus = {
  kind: "idle" | "checking" | "publishing" | "success" | "error";
  message: string;
  detail?: string;
};
export type OperationalPackageUpload = {
  fileId: string;
  filename: string;
  size?: number;
};
export type EvidencePackHighlight = {
  kind: "operational_request" | "operational_status" | "publication_decision";
  label: string;
  detail: string;
};
export type OperationalPackageStatus = {
  kind: "idle" | "reviewing" | "missing" | "applicable" | "ready" | "blocked" | "error";
  message: string;
  detail?: string;
};


export function fmt(value: unknown, fallback = "0") {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (Number.isFinite(n)) return new Intl.NumberFormat("es-PE").format(n);
  return String(value);
}

export function formatBytes(value?: number) {
  if (!Number.isFinite(value)) return "";
  const n = Number(value);
  if (n >= 1024 * 1024) return `${formatoDecimal(n / (1024 * 1024), 1)} MB`;
  if (n >= 1024) return `${formatoConteo(n / 1024)} KB`;
  return `${formatoConteo(n)} B`;
}

export function normalizeSpreadsheetTarget(value?: string | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const match = raw.match(/\/spreadsheets\/d\/([^/?#]+)/i);
  return match?.[1] ?? raw;
}

export function sheetsStateFromPublication(publication?: MonitoreoLastSheetsPublication | null) {
  if (!publication?.spreadsheet_id) return null;
  return {
    spreadsheetId: publication.spreadsheet_id,
    url: publication.spreadsheet_url || "",
    tabs: (publication.controlled_tabs ?? publication.tabs ?? []).map(String),
    updatedAt: publication.updated_at || "",
  };
}

export function spreadsheetUrl(value = "") {
  const raw = normalizeSpreadsheetTarget(value);
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(raw)}`;
}

export function copyForFamily(family: OutputFamily) {
  if (family === "territorial") {
    return {
      eyebrow: "PDF territorial",
      title: "PDF de avance territorial",
      detail: "Mapa, avance y lectura territorial del corte activo.",
      button: "Generar PDF de avance",
      sheetsTitle: "Salidas territoriales a Sheets",
    };
  }
  if (family === "telefonico") {
    return {
      eyebrow: "PDF telefónico",
      title: "PDF de avance telefónico",
      detail: "Avance, ritmo diario y cuotas",
      button: "Generar PDF telefónico",
      sheetsTitle: "Salidas telefónicas a Sheets",
    };
  }
  if (family === "aulas") {
    return {
      eyebrow: "PDF de cursos-horario",
      title: "PDF de avance por cursos-horario",
      detail: "Aplicación por aula, cuotas y brechas del corte activo.",
      button: "Generar PDF de avance",
      sheetsTitle: "Salidas de cursos-horario a Sheets",
    };
  }
  return {
    eyebrow: "PDF ejecutivo",
    title: "PDF ejecutivo",
    detail: "Lectura ejecutiva del avance y respuestas del corte activo.",
    button: "Generar PDF ejecutivo",
    // Reúne Sheets, PDF ejecutivo y producción: no sólo "a Sheets".
    sheetsTitle: "Entregables del corte",
  };
}

export function productionCopyForFamily(family: OutputFamily) {
  if (family === "territorial") {
    return {
      eyebrow: "Producción",
      title: "Producción por encuestador",
      detail: "Resumen por apellido y detalle de UMP completadas por responsable.",
      button: "Generar PDF de producción",
    };
  }
  if (family === "telefonico") {
    return {
      eyebrow: "Producción telefónica",
      title: "Producción por responsable",
      detail: "Por responsable, con sus estados de llamada",
      button: "Generar PDF de producción telefónica",
    };
  }
  if (family === "aulas") {
    return {
      eyebrow: "Producción",
      title: "Producción por responsable",
      detail: "Cursos-horario aplicados por responsable de campo y trazabilidad de la agenda.",
      button: "Generar PDF de producción",
    };
  }
  return {
    eyebrow: "Producción",
    title: "Producción por responsable",
    // Rama de acreditación: sin "telefónica", que el estudio puede ser sólo de correo (#21, 29/10).
    detail: "Respuestas del corte por responsable o recopilador, en orden alfabético.",
    button: "Generar PDF de producción",
  };
}

export function productionPdfTitleSeed(family: OutputFamily, defaultTitle: string, routeLabel: string) {
  const cleanTitle = (defaultTitle || "").trim();
  const cleanRoute = (routeLabel || "").trim();
  const generic = /^(reporte[-\s]?monitoreo|reporte[-\s]?territorial|territorial|acreditaci[oó]n|telef[oó]nico|monitoreo telef[oó]nico|estudio de acreditaci[oó]n)$/i;
  const base = cleanTitle && !generic.test(cleanTitle) ? cleanTitle : cleanRoute;
  if (family === "telefonico") {
    return base && !generic.test(base) ? `Producción telefónica - ${base}` : "Producción telefónica";
  }
  const fallback = family === "territorial"
    ? "monitoreo territorial"
    : family === "aulas"
      ? "monitoreo de cursos-horario"
      : "monitoreo de acreditación";
  return `Producción - ${base && !generic.test(base) ? base : fallback}`;
}

export function audienceLabel(audience: OutputAudience) {
  return audience === "client" ? "Cliente" : "Interno";
}

export function audienceDetail(audience: OutputAudience) {
  return audience === "client"
    ? "Tablas ejecutivas para cliente, sin trazabilidad sensible."
    : "Tablas internas con datos operativos completos.";
}

export function statusLabel(status: PublicationStatus, ready: boolean) {
  if (status.kind === "checking") return "Revisión";
  if (status.kind === "publishing") return "Publicando";
  if (status.kind === "error") return "Error";
  if (status.kind === "success" || ready) return "Publicada";
  return "Pendiente";
}

export function preflightHeading(preflight?: MonitoreoDeliverablesPreflight | null) {
  if (!preflight) return "Validación";
  if (preflight.status === "blocked") return "Validación bloqueada";
  if (preflightHasOnlyColdPerformanceWarnings(preflight)) return "Validación lista, generación lenta";
  if (preflight.status === "warnings") return "Validación con advertencias";
  return "Validación lista";
}

export function preflightDetail(preflight?: MonitoreoDeliverablesPreflight | null) {
  if (!preflight) return "";
  const blocking = preflight.scorecard?.blocking_count ?? preflight.blocking_issues?.length ?? 0;
  const warnings = preflight.scorecard?.warning_count ?? preflight.warnings?.length ?? 0;
  if (preflightHasOnlyColdPerformanceWarnings(preflight)) {
    return `${Math.round(Number(preflight.score) || 0)}/100, sin bloqueos, la generación en frío tardó más de lo esperado`;
  }
  return `${Math.round(Number(preflight.score) || 0)}/100, ${blocking} bloqueos, ${warnings} advertencias`;
}

export function preflightHasOnlyColdPerformanceWarnings(preflight?: MonitoreoDeliverablesPreflight | null) {
  if (!preflight || preflight.status !== "warnings") return false;
  const blocking = preflight.blocking_issues ?? [];
  const warnings = preflight.warnings ?? [];
  return blocking.length === 0 && warnings.length > 0 && warnings.every((issue) => issue.code === "cold_performance_over_threshold");
}

export function preflightIssues(preflight?: MonitoreoDeliverablesPreflight | null) {
  if (!preflight) return [];
  return [...(preflight.blocking_issues ?? []), ...(preflight.warnings ?? [])]
    .map((issue) => issue.code === "cold_performance_over_threshold"
      ? {
          ...issue,
          message: "La generación en frío tardó más de lo esperado; no bloquea la publicación.",
        }
      : issue)
    .slice(0, 3);
}

export function monitoreoEvidencePackHighlights(result?: MonitoreoPublicationEvidencePackResult | null): EvidencePackHighlight[] {
  const pack = result?.evidence_pack;
  if (!pack) return [];
  const highlights: EvidencePackHighlight[] = [];
  if (pack.operational_package_request_csv || pack.operational_package_request) {
    highlights.push({
      kind: "operational_request",
      label: "Solicitud de payload operacional",
      detail: "CSV/JSON para completar UMP o tachas pendientes; no aplica cambios ni muta .pulso.",
    });
  }
  if (pack.operational_package_status) {
    highlights.push({
      kind: "operational_status",
      label: "Diagnóstico operacional",
      detail: "Resume cobertura, filas listas y bloqueos del paquete territorial.",
    });
  }
  if (pack.publication_decision) {
    highlights.push({
      kind: "publication_decision",
      label: "Decisión de publicación",
      detail: "Indica si la salida está lista, requiere revisión o queda bloqueada.",
    });
  }
  return highlights;
}

export function monitoreoProcessingHandoffDetail(result?: MonitoreoProcessingHandoffResult | null) {
  const counts = result?.counts;
  if (!counts) return "";
  const statusLabel = (result?.included_statuses ?? [])
    .map((item) => String(item).trim())
    .filter(Boolean)
    .join(" + ");
  return [
    `${fmt(counts.exported_rows ?? 0)} filas`,
    statusLabel ? `estatus ${statusLabel}` : "",
  ].filter(Boolean).join(", ");
}

export function monitoreoOperationalPackageReviewSource(
  upload?: Pick<OperationalPackageUpload, "filename"> | null,
  referenceUpload?: Pick<OperationalPackageUpload, "filename"> | null,
  fallback = "Referencia territorial validada",
) {
  const filename = String(upload?.filename ?? "").trim();
  const referenceFilename = String(referenceUpload?.filename ?? "").trim();
  if (filename && referenceFilename) return `Paquete cargado: ${filename}; referencia: ${referenceFilename}`;
  if (filename) return `Paquete cargado: ${filename}`;
  if (referenceFilename) return `Referencia cargada: ${referenceFilename}`;
  return fallback;
}

export function monitoreoOperationalPackageReviewForPublication(
  result?: MonitoreoTerritorialOperationalPackageReviewResult | null,
) {
  return result?.review ?? result ?? undefined;
}

export function monitoreoOperationalPackageDetail(result?: MonitoreoTerritorialOperationalPackageReviewResult | null) {
  const coverage = result?.review?.coverage;
  if (!coverage) return "";
  const applicationPlan = result?.review?.application_plan ?? result?.application_plan;
  const reviewStatus = result?.review?.status ?? result?.status;
  const safeToApply = result?.review?.safe_to_apply ?? result?.safe_to_apply;
  const blocksPublication = result?.review?.blocks_publication ?? result?.blocks_publication;
  const publicationReady = result?.review?.publication_ready ?? result?.publication_ready;
  const missingUmps = Array.isArray(coverage.missing_ump_items) ? coverage.missing_ump_items.length : 0;
  const missingTachas = Number(coverage.missing_tachas ?? 0);
  const incompleteRows = Number(coverage.incomplete_rows ?? 0);
  const applyBlockedRows = Number(applicationPlan?.blocked_rows ?? 0);
  const payloadReady = applicationPlan?.payload_ready === true;
  const payloadLabel = payloadReady
    ? reviewStatus === "review_ready" && safeToApply === true
      ? publicationReady === true || (publicationReady == null && blocksPublication !== true)
        ? "payload publicable listo"
        : "payload aplicable; falta aplicar/revalidar"
      : "payload parcial listo"
    : "";
  return [
    `${fmt(missingUmps)} UMP faltantes`,
    `${fmt(missingTachas)} tachas faltantes`,
    `${fmt(incompleteRows)} filas incompletas`,
    applyBlockedRows > 0 ? `${fmt(applyBlockedRows)} filas sin payload aplicable` : "",
    payloadLabel,
  ].filter(Boolean).join(", ");
}

export function monitoreoOperationalPackageApplyBlocked(result: MonitoreoTerritorialOperationalPackageReviewResult) {
  const applicationPlan = result.review?.application_plan ?? result.application_plan;
  return result.status === "review_ready" &&
    applicationPlan?.payload_ready === false &&
    Number(applicationPlan.blocked_rows ?? 0) > 0;
}

export function monitoreoOperationalPackageStatusKind(result: MonitoreoTerritorialOperationalPackageReviewResult): OperationalPackageStatus["kind"] {
  if (result.status === "missing_package") return "missing";
  if (result.status === "blocked" || monitoreoOperationalPackageApplyBlocked(result)) return "blocked";
  if (result.status === "review_ready") {
    const safeToApply = result.review?.safe_to_apply ?? result.safe_to_apply;
    const blocksPublication = result.review?.blocks_publication ?? result.blocks_publication;
    const publicationReady = result.review?.publication_ready ?? result.publication_ready;
    if (publicationReady === true || (publicationReady == null && safeToApply === true && blocksPublication !== true)) return "ready";
    if (safeToApply === true) return "applicable";
    return "blocked";
  }
  return "blocked";
}

export function monitoreoOperationalPackageMessage(result: MonitoreoTerritorialOperationalPackageReviewResult, kind: OperationalPackageStatus["kind"]) {
  if (kind === "ready") return "Paquete aplicado y revalidado; la salida puede continuar a publicación.";
  if (kind === "applicable") return "Paquete aplicable; falta aplicar y revalidar antes de publicar.";
  if (kind === "missing") return "Falta el paquete operacional validado.";
  if (monitoreoOperationalPackageApplyBlocked(result)) return "Paquete revisable, pero faltan campos para aplicar con seguridad.";
  if ((result.review?.application_plan ?? result.application_plan)?.payload_ready === true) {
    return "Paquete parcial con payload listo, pero faltan filas críticas.";
  }
  return "Paquete operacional incompleto para revisión.";
}
