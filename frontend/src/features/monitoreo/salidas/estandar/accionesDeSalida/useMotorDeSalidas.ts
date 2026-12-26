// El motor de Salidas de Monitoreo como hook: el estado y los disparadores del PDF de avance, la producción, los
// dos Sheets (con su revisión previa, la validación y la evidencia), el paquete operativo territorial y la base
// para Procesamiento. Lo usan la portada estándar de Salidas (una acción por salida elegida) y la mesa anterior
// (`MonitoreoOutputsWorkbench`), que pinta lo mismo en tarjetas. Las llamadas a la API son las de siempre: mismo
// endpoint y mismos parámetros.

import { useEffect, useMemo, useRef, useState } from "react";

import {
  apiMonitoreoClientReportPdf,
  apiMonitoreoProcessingHandoffExport,
  apiMonitoreoProductionReportPdf,
  apiMonitoreoPublicationEvidencePack,
  apiMonitoreoPublicationPreflight,
  apiMonitoreoPublicationSheetsPublish,
  apiMonitoreoTerritorialOperationalPackageReview,
  type MonitoreoConfig,
  type MonitoreoDeliverablesPreflight,
  type MonitoreoLastSheetsPublication,
  type MonitoreoPortadaPdf,
  type MonitoreoProcessingHandoffUniverse,
  type MonitoreoPublicationEvidencePackResult,
  type MonitoreoTerritorialOperationalPackageReviewResult,
} from "../../../../../api/monitoreo";
import { apiMonitoreoPublicationSheetsRevisar } from "../../../../../api/monitoreoPublicarEnsayo";
import { apiUpload } from "../../../../../api/estudio";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { PANEL_REVISAR_PUBLICACION } from "../../../../../lib/navegacion/manifiesto";
import { ID_CAMPO_DESTINO } from "../../EnsayoPublicacionDialog";
import { searchSinPanel, usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { useLocation, useNavigate } from "react-router-dom";
import { readinessDeSalidas, type MonitoreoCorte } from "../../../corte/corteContract";
import { useEntrega } from "../../../entregas/useEntrega";
import type { EstadoEnsayo } from "../../EnsayoPublicacionDialog";
import { archivosDeLaEvidencia, plantillaDeLaRevisionOperativa } from "../../archivosDeSalidas";
import {
  PDF_POR_FAMILIA,
  audienceLabel,
  copyForFamily,
  monitoreoEvidencePackHighlights,
  monitoreoOperationalPackageDetail,
  monitoreoOperationalPackageMessage,
  monitoreoOperationalPackageReviewForPublication,
  monitoreoOperationalPackageReviewSource,
  monitoreoOperationalPackageStatusKind,
  normalizeSpreadsheetTarget,
  preflightHasOnlyColdPerformanceWarnings,
  productionCopyForFamily,
  productionPdfTitleSeed,
  sheetsStateFromPublication,
  spreadsheetUrl,
  type OperationalPackageStatus,
  type OperationalPackageUpload,
  type OutputAudience,
  type OutputFamily,
  type PublicationStatus,
} from "../../motorDeSalidasModelo";

/** Lo que el motor necesita del modo: las mismas props que recibía la mesa de Salidas. */
export type EntradaDelMotor = {
  family: OutputFamily;
  routeLabel: string;
  defaultTitle?: string;
  config?: Partial<MonitoreoConfig>;
  clientSheets?: MonitoreoLastSheetsPublication | null;
  internalSheets?: MonitoreoLastSheetsPublication | null;
  corte: MonitoreoCorte;
  syncedAt?: string;
  includeTargetsSupported?: boolean;
  pdfSupport?: { client?: boolean; production?: boolean };
  onPublished?: () => void;
};

/**
 * `audiencia` fija el Sheets activo (la portada lo deriva de la salida elegida); sin ella, el motor guarda la
 * audiencia que se elige en su propio control (la mesa anterior).
 */
export function useMotorDeSalidas(entrada: EntradaDelMotor, opciones: { audiencia?: OutputAudience } = {}) {
  const {
    family,
    routeLabel,
    defaultTitle = "",
    config,
    clientSheets,
    internalSheets,
    corte,
    syncedAt,
    includeTargetsSupported = true,
    pdfSupport,
    onPublished,
  } = entrada;
  const pdfDeLaFamilia = PDF_POR_FAMILIA[family] ?? { client: true, production: true };
  const ofreceClientPdf = pdfSupport?.client ?? pdfDeLaFamilia.client;
  // La portada existe en los renderizadores de aulas y telefónico
  // (`monitoreo_telefonico_avance_pdf.R`). Ofrecer sus campos en un perfil cuyo
  // PDF no la dibuja sería prometer un control que no hace nada.
  const ofrecePortada = ofreceClientPdf && (family === "aulas" || family === "telefonico");
  // **"Incluir metas" no hace nada en cursos-horario.** Su reporte se define
  // contra la cuota del diseño y el motor ignora el parámetro: ofrecer el
  // interruptor haría creer que cambió algo. Lo mismo en territorial: sus PDF y
  // sus Sheets llevan siempre las cuotas del diseño. En telefónico y
  // acreditación sí gobierna las secciones de metas.
  const ofreceMetasOpcionales = includeTargetsSupported && family !== "aulas" && family !== "territorial";
  const ofreceProductionPdf = pdfSupport?.production ?? pdfDeLaFamilia.production;
  const hasSnapshot = corte.hasSnapshot;
  const nRows = corte.ingesta;
  const readiness = useMemo(() => readinessDeSalidas(corte), [corte]);
  // Las salidas de cliente exigen readiness completa. Las internas —producción,
  // evidencia, handoff a Procesamiento— siguen disponibles con snapshot: son
  // herramientas de diagnóstico del equipo, no entregables defendibles.
  const salidaClienteHabilitada = readiness.puedePublicarCliente;
  const copy = copyForFamily(family);
  const productionCopy = productionCopyForFamily(family);
  const productionDefaultTitle = useMemo(
    () => productionPdfTitleSeed(family, defaultTitle, routeLabel),
    [defaultTitle, family, routeLabel],
  );

  // Acreditación envía el avance siempre con el mínimo esperado (Gonzalo, 24/11/2026): parte encendido.
  const [includeTargets, setIncludeTargets] = useState(family === "acreditacion");
  const [audienciaElegida, setActiveAudience] = useState<OutputAudience>("client");
  const activeAudience = opciones.audiencia ?? audienciaElegida;
  const [internalConfirmed, setInternalConfirmed] = useState(false);
  // Cada PDF y cada evidencia, en el contenedor del kit (ADR 0133, fase 5): el
  // job se sigue con su avance real y "Cancelar", y el archivo se entrega con
  // el nombre y la carpeta del motor. Una evidencia por audiencia.
  const pdf = useEntrega(copy.title, { formato: "pdf", articulo: "el" });
  const produccion = useEntrega(`PDF de ${productionCopy.title.charAt(0).toLowerCase()}${productionCopy.title.slice(1)}`, { formato: "pdf", articulo: "el" });
  const evidenciaCliente = useEntrega("Evidencia de publicación para el cliente", { formato: "zip", articulo: "la" });
  const evidenciaInterna = useEntrega("Evidencia de publicación interna", { formato: "zip", articulo: "la" });
  const evidencia: Record<OutputAudience, typeof evidenciaCliente> = { client: evidenciaCliente, internal: evidenciaInterna };
  const revision = useEntrega("Plantilla del paquete operativo", { formato: "csv", articulo: "la" });
  const clientInitial = useMemo(() => sheetsStateFromPublication(clientSheets), [clientSheets]);
  const internalInitial = useMemo(() => sheetsStateFromPublication(internalSheets), [internalSheets]);
  const [spreadsheetIds, setSpreadsheetIds] = useState<Record<OutputAudience, string>>({
    client: clientInitial?.spreadsheetId || "",
    internal: internalInitial?.spreadsheetId || "",
  });
  const [published, setPublished] = useState<Record<OutputAudience, ReturnType<typeof sheetsStateFromPublication>>>({
    client: clientInitial,
    internal: internalInitial,
  });
  const [statuses, setStatuses] = useState<Record<OutputAudience, PublicationStatus>>({
    client: { kind: "idle", message: "" },
    internal: { kind: "idle", message: "" },
  });
  const [preflights, setPreflights] = useState<Record<OutputAudience, MonitoreoDeliverablesPreflight | null>>({
    client: null,
    internal: null,
  });
  const [evidencePacks, setEvidencePacks] = useState<Record<OutputAudience, MonitoreoPublicationEvidencePackResult | null>>({
    client: null,
    internal: null,
  });
  const [operationalReview, setOperationalReview] = useState<MonitoreoTerritorialOperationalPackageReviewResult | null>(null);
  const [operationalReviewStatus, setOperationalReviewStatus] = useState<OperationalPackageStatus>({ kind: "idle", message: "" });
  const [operationalPackageUpload, setOperationalPackageUpload] = useState<OperationalPackageUpload | null>(null);
  const [operationalDriftUpload, setOperationalDriftUpload] = useState<OperationalPackageUpload | null>(null);
  const [publishing, setPublishing] = useState<OutputAudience | null>(null);
  const [preflighting, setPreflighting] = useState<OutputAudience | null>(null);
  const evidencePacking: OutputAudience | null = evidenciaCliente.enCurso ? "client" : evidenciaInterna.enCurso ? "internal" : null;
  const reviewingOperationalPackage = revision.enCurso;
  const [uploadingOperationalPackage, setUploadingOperationalPackage] = useState(false);
  const [uploadingOperationalDrift, setUploadingOperationalDrift] = useState(false);
  const seedRef = useRef("");

  useEffect(() => {
    const seed = [
      family,
      routeLabel,
      defaultTitle,
      clientInitial?.spreadsheetId || "",
      internalInitial?.spreadsheetId || "",
    ].join("|");
    if (seedRef.current === seed) return;
    seedRef.current = seed;
    setPublished({ client: clientInitial, internal: internalInitial });
    setSpreadsheetIds({
      client: clientInitial?.spreadsheetId || "",
      internal: internalInitial?.spreadsheetId || "",
    });
    setStatuses({ client: { kind: "idle", message: "" }, internal: { kind: "idle", message: "" } });
    setPreflights({ client: null, internal: null });
    setEvidencePacks({ client: null, internal: null });
    setOperationalReview(null);
    setOperationalReviewStatus({ kind: "idle", message: "" });
    setOperationalPackageUpload(null);
    setOperationalDriftUpload(null);
  }, [clientInitial, defaultTitle, family, internalInitial, routeLabel]);

  const activeTarget = spreadsheetIds[activeAudience] ?? "";
  const activePublished = published[activeAudience];
  const activeReady = Boolean(
    normalizeSpreadsheetTarget(activeTarget) &&
    normalizeSpreadsheetTarget(activeTarget) === normalizeSpreadsheetTarget(activePublished?.spreadsheetId),
  );
  const activeUrl = spreadsheetUrl(activeTarget);
  const activeStatus = statuses[activeAudience];
  const activePreflight = preflights[activeAudience];
  const activeEvidencePack = evidencePacks[activeAudience];
  const activeEvidence = evidencia[activeAudience];
  const activeEvidenceHighlights = monitoreoEvidencePackHighlights(activeEvidencePack);
  const activeEvidenceFiles = archivosDeLaEvidencia(activeEvidencePack);
  const showOperationalPackageReview = family === "territorial" && activeAudience === "internal";
  const operationalBusy = reviewingOperationalPackage || uploadingOperationalPackage || uploadingOperationalDrift;
  // El PDF de avance es el entregable de cliente: pasa por el gate de readiness,
  // no por el conteo de filas del snapshot.
  const canGeneratePdf = salidaClienteHabilitada;
  const motivoPdfBloqueado = salidaClienteHabilitada
    ? undefined
    : readiness.bloqueos[0]?.mensaje ?? "El corte todavía no puede publicarse a cliente";
  const canGenerateProductionPdf = hasSnapshot && nRows > 0;
  const sheetsClienteBloqueado = activeAudience === "client" && !salidaClienteHabilitada;
  const otraOperacion = Boolean(publishing) || Boolean(preflighting) || Boolean(evidencePacking) || operationalBusy;
  const canPreflightSheets = hasSnapshot && !sheetsClienteBloqueado && Boolean(activeTarget.trim()) && !otraOperacion;
  const canPublishSheets = hasSnapshot &&
    !sheetsClienteBloqueado &&
    Boolean(activeTarget.trim()) &&
    !otraOperacion &&
    (activeAudience === "client" || internalConfirmed);
  const canGenerateEvidencePack = hasSnapshot && !otraOperacion && (activeAudience === "client" || internalConfirmed);
  const canUploadOperationalPackage = showOperationalPackageReview && hasSnapshot && internalConfirmed && !otraOperacion;
  const canUploadOperationalDrift = canUploadOperationalPackage;
  const canReviewOperationalPackage = canUploadOperationalPackage && Boolean(operationalDriftUpload);
  const canGenerateProcessingPackage = family === "territorial" && hasSnapshot && nRows > 0;

  const publicationOperationalEvidence = (audience: OutputAudience) => (
    family === "territorial" && audience === "internal"
      ? {
          ...(operationalDriftUpload ? { referenceDriftFileId: operationalDriftUpload.fileId } : {}),
          ...(operationalReview ? { operationalPackageReview: monitoreoOperationalPackageReviewForPublication(operationalReview) } : {}),
        }
      : {}
  );

  const updateStatus = (audience: OutputAudience, status: PublicationStatus) => {
    setStatuses((current) => ({ ...current, [audience]: status }));
  };

  const requestPreflight = async (audience: OutputAudience) => {
    const target = spreadsheetIds[audience] ?? "";
    if (!hasSnapshot || !target.trim()) return null;
    setPreflighting(audience);
    try {
      const result = await apiMonitoreoPublicationPreflight(target.trim(), {
        audience,
        includeTargets,
        confirmedFullData: audience === "internal" ? internalConfirmed : undefined,
        ...publicationOperationalEvidence(audience),
        ...(config ? { config } : {}),
      });
      setPreflights((current) => ({ ...current, [audience]: result.preflight }));
      return result.preflight;
    } catch (e) {
      updateStatus(audience, { kind: "error", message: (e as Error).message });
      return null;
    } finally {
      setPreflighting(null);
    }
  };

  const reviewPreflight = async () => {
    if (!canPreflightSheets) return;
    const audience = activeAudience;
    updateStatus(audience, { kind: "checking", message: `Validando salida ${audienceLabel(audience).toLowerCase()}...` });
    const preflight = await requestPreflight(audience);
    if (!preflight) return;
    if (preflight.status === "blocked") {
      updateStatus(audience, { kind: "error", message: "Validación bloqueada. Revisa los bloqueos antes de publicar." });
    } else if (preflight.status === "warnings") {
      updateStatus(audience, { kind: "idle", message: "Validación con advertencias. La publicación queda bajo revisión." });
    } else {
      updateStatus(audience, { kind: "idle", message: "Validación lista para publicar." });
    }
  };

  // La evidencia es un ZIP: el contenedor lo entrega y su pie lleva lo que la
  // validación dijo y los archivos directos.
  const generateEvidencePack = () => {
    if (!canGenerateEvidencePack) return;
    const audience = activeAudience;
    setEvidencePacks((current) => ({ ...current, [audience]: null }));
    void evidencia[audience].ejecutar(async () => {
      const result = await apiMonitoreoPublicationEvidencePack(activeTarget.trim(), {
        audience,
        includeTargets,
        confirmedFullData: audience === "internal" ? internalConfirmed : undefined,
        ...publicationOperationalEvidence(audience),
        ...(config ? { config } : {}),
      });
      setPreflights((current) => ({ ...current, [audience]: result.preflight }));
      setEvidencePacks((current) => ({ ...current, [audience]: result }));
      return result;
    });
  };

  const subirArchivoOperativo = async (
    file: File | null | undefined,
    tipo: "monitoreo_operational_package" | "monitoreo_reference_drift",
  ) => {
    const esPaquete = tipo === "monitoreo_operational_package";
    if (!file || !(esPaquete ? canUploadOperationalPackage : canUploadOperationalDrift)) return;
    (esPaquete ? setUploadingOperationalPackage : setUploadingOperationalDrift)(true);
    setOperationalReview(null);
    setOperationalReviewStatus({ kind: "idle", message: "" });
    try {
      const meta = await apiUpload(file, tipo);
      (esPaquete ? setOperationalPackageUpload : setOperationalDriftUpload)({
        fileId: meta.file_id,
        filename: meta.original_name || file.name,
        size: meta.size,
      });
    } catch (e) {
      setOperationalReviewStatus({ kind: "error", message: (e as Error).message });
    } finally {
      (esPaquete ? setUploadingOperationalPackage : setUploadingOperationalDrift)(false);
    }
  };
  const uploadOperationalPackage = (file?: File | null) => subirArchivoOperativo(file, "monitoreo_operational_package");
  const uploadOperationalDrift = (file?: File | null) => subirArchivoOperativo(file, "monitoreo_reference_drift");

  // La revisión no muta el .pulso: su resultado va al estado del paquete y sus
  // archivos al contenedor del kit (la plantilla, y al pie la revisión y el reporte).
  const reviewOperationalPackage = () => {
    if (!canReviewOperationalPackage) return;
    setOperationalReview(null);
    setOperationalReviewStatus({ kind: "idle", message: "" });
    void revision.ejecutar(async () => {
      const result = await apiMonitoreoTerritorialOperationalPackageReview({
        ...(operationalPackageUpload ? { packageFileId: operationalPackageUpload.fileId } : {}),
        ...(operationalDriftUpload ? { driftFileId: operationalDriftUpload.fileId } : {}),
        source: monitoreoOperationalPackageReviewSource(operationalPackageUpload, operationalDriftUpload),
        cut: syncedAt || "",
        project: defaultTitle || routeLabel,
        ...(config ? { config } : {}),
      });
      const statusKind = monitoreoOperationalPackageStatusKind(result);
      setOperationalReview(result);
      setOperationalReviewStatus({
        kind: statusKind,
        message: monitoreoOperationalPackageMessage(result, statusKind),
        detail: monitoreoOperationalPackageDetail(result),
      });
      return plantillaDeLaRevisionOperativa(result) ?? result;
    }, { descargar: false });
  };

  // Entre el clic y el job, el servidor arma el modelo del reporte (~15 s en
  // Acreditación): el contenedor ya está en curso desde el clic.
  // `segmentos`: en acreditación, los públicos cuyos cortes de Avance › Por segmento van al PDF.
  const generatePdf = (portada: MonitoreoPortadaPdf | undefined, segmentos: readonly string[] = []) => apiMonitoreoClientReportPdf({
    includeTargets,
    ...(config ? { config } : {}),
    ...(portada ? { portada } : {}),
    ...(segmentos.length ? { segmentos } : {}),
  });

  const generateProductionPdf = (title: string) => apiMonitoreoProductionReportPdf({
    includeTargets,
    title,
    ...(config ? { config } : {}),
  });

  const generateProcessingPackage = (universe: MonitoreoProcessingHandoffUniverse) => apiMonitoreoProcessingHandoffExport({
    universe,
    ...(config ? { config } : {}),
  });

  // Revisar y Aplicar mandan el MISMO body: el backend arma el destino con el
  // mismo helper en los dos, así que el ensayo describe lo que Aplicar escribe.
  const publicationOptions = (audience: OutputAudience) => ({
    audience,
    includeTargets,
    confirmedFullData: audience === "internal" ? internalConfirmed : undefined,
    ...publicationOperationalEvidence(audience),
    ...(config ? { config } : {}),
  });

  // El mismo orden que `canPublishSheets`: se nombra la PRIMERA condición que falta.
  const motivoSinPublicar = () => {
    if (!hasSnapshot) return "Sincroniza un corte antes de publicar.";
    if (sheetsClienteBloqueado) {
      const causa = readiness.bloqueos[0]?.mensaje;
      return causa ? `La salida a cliente todavía no está habilitada. ${causa}` : "La salida a cliente todavía no está habilitada: revisa la preparación de Salidas.";
    }
    if (!activeTarget.trim()) return "Falta elegir la hoja de cálculo de destino.";
    if (activeAudience === "internal" && !internalConfirmed) return "Confirma la salida interna para habilitar la publicación.";
    return "Hay otra operación de Salidas en curso; espera a que termine y vuelve a revisar.";
  };

  const revisarPanel = usePanelDireccionable(PANEL_REVISAR_PUBLICACION);
  const [ensayo, setEnsayo] = useState<EstadoEnsayo | null>(null);
  const revisarSheets = async () => {
    setEnsayo({ kind: "cargando" });
    try {
      const out = await apiMonitoreoPublicationSheetsRevisar(activeTarget.trim(), publicationOptions(activeAudience));
      setEnsayo({ kind: "listo", ensayo: out });
    } catch (e) {
      setEnsayo({ kind: "error", message: (e as Error).message });
    }
  };
  // Abrir el panel (por click o por `?panel=revisar-publicacion`) lanza el
  // ensayo; cerrarlo lo descarta, para que reabrir siempre lea el libro de hoy.
  useEffect(() => {
    // Abierto por dirección sin poder publicar: dice por qué, no gira para siempre.
    if (revisarPanel.abierto && ensayo === null) {
      if (canPublishSheets) void revisarSheets();
      else setEnsayo({
        kind: "bloqueado",
        message: motivoSinPublicar(),
        causa: hasSnapshot && sheetsClienteBloqueado ? "salida" : hasSnapshot && !activeTarget.trim() ? "destino" : undefined,
        direccion: hasSnapshot && sheetsClienteBloqueado ? readiness.bloqueos[0]?.direccion : undefined,
      });
    }
    if (!revisarPanel.abierto && ensayo !== null) setEnsayo(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revisarPanel.abierto, ensayo, canPublishSheets]);

  /** Sin destino, el diálogo lleva al campo donde se elige: cierra la revisión y pone el foco en él. */
  const elegirDestino = () => {
    revisarPanel.cerrar();
    window.setTimeout(() => document.getElementById(ID_CAMPO_DESTINO)?.focus(), 0);
  };

  const location = useLocation();
  const navigate = useNavigate();
  /** Con la salida a cliente bloqueada, la revisión lleva a la causa: cierra el diálogo y abre su vista. */
  const irALaCausa = (direccion: string) => {
    const params = new URLSearchParams(searchSinPanel(location.search, PANEL_REVISAR_PUBLICACION));
    for (const [clave, valor] of new URLSearchParams(direccion)) params.set(clave, valor);
    const query = params.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : "" });
  };

  const abrirRevision = () => {
    setEnsayo(null);
    revisarPanel.abrir();
  };

  const publishSheets = async (): Promise<boolean> => {
    if (!canPublishSheets) return false;
    const audience = activeAudience;
    setPublishing(audience);
    updateStatus(audience, { kind: "publishing", message: `Validando y actualizando Sheets ${audienceLabel(audience).toLowerCase()}...` });
    try {
      const out = await apiMonitoreoPublicationSheetsPublish(activeTarget.trim(), publicationOptions(audience));
      if (out.preflight) {
        setPreflights((current) => ({ ...current, [audience]: out.preflight ?? null }));
      }
      const next = {
        spreadsheetId: out.spreadsheet_id,
        url: spreadsheetUrl(out.spreadsheet_id),
        tabs: (out.controlled_tabs ?? []).map(String),
        updatedAt: out.updated_at || "",
      };
      setPublished((current) => ({ ...current, [audience]: next }));
      setSpreadsheetIds((current) => ({ ...current, [audience]: out.spreadsheet_id }));
      const performanceOnlyWarning = preflightHasOnlyColdPerformanceWarnings(out.preflight);
      const pestanas = next.tabs.length;
      updateStatus(audience, {
        kind: "success",
        message: performanceOnlyWarning
          ? `${formatoConteo(pestanas)} ${pestanas === 1 ? "pestaña actualizada" : "pestañas actualizadas"}. La validación solo detectó demora en frío.`
          : pestanas
          ? `${formatoConteo(pestanas)} ${pestanas === 1 ? "pestaña actualizada" : "pestañas actualizadas"}.`
          : "Publicación enviada a Google Sheets.",
        detail: out.spreadsheet_id,
      });
      onPublished?.();
      window.dispatchEvent(new CustomEvent("pulso:project-status-changed"));
      return true;
    } catch (e) {
      updateStatus(audience, { kind: "error", message: (e as Error).message });
      return false;
    } finally {
      setPublishing(null);
    }
  };

  const aplicarEnsayo = async () => {
    const ok = await publishSheets();
    if (ok) revisarPanel.cerrar();
  };

  /** "Incluir metas" cambia lo que validan y empaquetan los Sheets: se descarta lo ya validado. */
  const alternarMetas = () => {
    setIncludeTargets((actual) => !actual);
    setPreflights({ client: null, internal: null });
    setEvidencePacks({ client: null, internal: null });
    evidenciaCliente.cerrar();
    evidenciaInterna.cerrar();
  };

  /** La confirmación de la salida interna invalida lo validado y lo cargado para el paquete operativo. */
  const alternarConfirmacionInterna = () => {
    setInternalConfirmed((actual) => !actual);
    setPreflights((current) => ({ ...current, internal: null }));
    setEvidencePacks((current) => ({ ...current, internal: null }));
    evidenciaInterna.cerrar();
    revision.cerrar();
    setOperationalReview(null);
    setOperationalReviewStatus({ kind: "idle", message: "" });
    setOperationalPackageUpload(null);
    setOperationalDriftUpload(null);
  };

  /** Otro destino: lo validado y la evidencia del anterior ya no valen. */
  const cambiarDestino = (valor: string) => {
    setSpreadsheetIds((current) => ({ ...current, [activeAudience]: valor }));
    updateStatus(activeAudience, { kind: "idle", message: "" });
    setPreflights((current) => ({ ...current, [activeAudience]: null }));
    setEvidencePacks((current) => ({ ...current, [activeAudience]: null }));
    activeEvidence.cerrar();
  };

  const publishRunning = publishing === activeAudience || preflighting === activeAudience;
  const publishProgress = publishRunning
    ? activeStatus.kind === "publishing" ? 72 : 34
    : activeStatus.kind === "success" ? 100 : 0;
  const publishButtonLabel = publishRunning
    ? activeStatus.kind === "publishing"
      ? `Publicando Sheets ${audienceLabel(activeAudience).toLowerCase()}`
      : `Validando salida ${audienceLabel(activeAudience).toLowerCase()}`
    : activeReady
      ? `Revisar y actualizar Sheets ${audienceLabel(activeAudience).toLowerCase()}`
      : `Revisar y publicar Sheets ${audienceLabel(activeAudience).toLowerCase()}`;
  /** Lo que dice la línea de estado del Sheets cuando no hay un mensaje propio. */
  const estadoDelSheets = activeStatus.message || (!hasSnapshot
    ? "Sincroniza un corte antes de publicar."
    : !activeTarget.trim()
      ? "Falta elegir la hoja de cálculo de destino."
      : activeAudience === "internal" && !internalConfirmed
        ? "Confirma la salida interna para habilitar la publicación."
        : activeReady ? "Publicación previa lista para actualizar." : "Lista para publicar.");
  const evidenceNotas = [
    activeEvidencePack?.preflight?.status === "blocked"
      ? "Soporte generado con validación bloqueada."
      : activeEvidencePack?.preflight?.status === "warnings"
        ? "Soporte generado con advertencias."
        : null,
    ...activeEvidenceHighlights.map((item) => `${item.label}: ${item.detail}`),
  ].filter((nota): nota is string => Boolean(nota));

  return {
    family,
    corte,
    syncedAt,
    readiness,
    hasSnapshot,
    copy,
    productionCopy,
    productionDefaultTitle,
    ofreceClientPdf,
    ofrecePortada,
    ofreceMetasOpcionales,
    ofreceProductionPdf,
    includeTargets,
    alternarMetas,
    activeAudience,
    setActiveAudience,
    internalConfirmed,
    alternarConfirmacionInterna,
    pdf,
    produccion,
    evidenciaCliente,
    evidenciaInterna,
    revision,
    published,
    statuses,
    activeTarget,
    activePublished,
    activeUrl,
    activeStatus,
    activePreflight,
    activeEvidence,
    activeEvidencePack,
    activeEvidenceFiles,
    evidenceNotas,
    cambiarDestino,
    showOperationalPackageReview,
    operationalBusy,
    operationalReview,
    operationalReviewStatus,
    operationalPackageUpload,
    operationalDriftUpload,
    uploadingOperationalPackage,
    uploadingOperationalDrift,
    publishing,
    preflighting,
    evidencePacking,
    otraOperacion,
    canGeneratePdf,
    motivoPdfBloqueado,
    canGenerateProductionPdf,
    canPreflightSheets,
    canPublishSheets,
    canGenerateEvidencePack,
    canUploadOperationalPackage,
    canUploadOperationalDrift,
    canReviewOperationalPackage,
    canGenerateProcessingPackage,
    reviewPreflight,
    generateEvidencePack,
    uploadOperationalPackage,
    uploadOperationalDrift,
    reviewOperationalPackage,
    generatePdf,
    generateProductionPdf,
    generateProcessingPackage,
    ensayo,
    revisarSheets,
    abrirRevision,
    elegirDestino,
    irALaCausa,
    aplicarEnsayo,
    publishRunning,
    publishProgress,
    publishButtonLabel,
    estadoDelSheets,
  };
}

export type MotorDeSalidas = ReturnType<typeof useMotorDeSalidas>;
