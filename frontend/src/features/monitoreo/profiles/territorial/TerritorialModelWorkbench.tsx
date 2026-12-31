import { memo, useMemo } from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ContactRound,
  Link2,
  MapPin,
  RefreshCw,
  Route,
  Table2,
  Target,
} from "lucide-react";
import {
  type MonitoreoConfig,
  type MonitoreoSource,
  type MonitoreoState,
  type MonitoreoTerritorialDashboard,
  type MonitoreoTerritorialPhase,
  type TerritorialBlockProgress,
} from "../../../../api/client";
import { TerritorialRouteCoverageAtlas } from "./TerritorialRouteCoverageAtlas";
import { ManzanasDeMetas } from "./modelo/ManzanasDeMetas";

type TerritorialModelTab = "resumen" | "tabla";

export type TerritorialModelWorkbenchProps = {
  pestanaActiva?: string;
  busy?: boolean;
  phase: MonitoreoTerritorialPhase;
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  onError?: (message: string) => void;
  onReload: () => void;
};

type RouteMetricCard = {
  label: string;
  value: string;
  hint: string;
  icon: typeof Route;
};

function isModelTab(value: unknown): value is TerritorialModelTab {
  return value === "resumen" || value === "tabla";
}

function fmt(value: unknown, fallback = "0") {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (Number.isFinite(n)) return new Intl.NumberFormat("es-PE").format(n);
  return String(value);
}

function phaseLabel(phase: MonitoreoTerritorialPhase) {
  return phase === "pilot" ? "Piloto" : "Campo";
}

function sourcePhase(source: MonitoreoSource | null | undefined): MonitoreoTerritorialPhase | "" {
  const phase = source?.dimensions?.territorial_phase;
  return phase === "pilot" || phase === "field" ? phase : "";
}

function koboSourceForPhase(sources: MonitoreoSource[], config: MonitoreoConfig, phase: MonitoreoTerritorialPhase) {
  const phaseSource = config.territorial.phase_sources?.[phase];
  return sources.find((source) => source.id && source.id === phaseSource?.source_id)
    ?? sources.find((source) => source.kind === "kobo" && source.asset_uid && source.asset_uid === phaseSource?.asset_uid)
    ?? sources.find((source) => source.kind === "kobo" && sourcePhase(source) === phase)
    ?? sources.find((source) => source.kind === "kobo" && source.enabled && source.role !== "ocurrencias_campo")
    ?? sources.find((source) => source.kind === "kobo" && source.role !== "ocurrencias_campo")
    ?? null;
}

function routeBlocksFromReports(reports: MonitoreoTerritorialDashboard | null) {
  if (!reports) return [];
  if (reports.route_blocks?.length) return reports.route_blocks;
  if (reports.map?.blocks?.length) return reports.map.blocks;
  return reports.block_progress ?? [];
}

// Modelo › Metas › Manzanas (`tabla`) vive en `modelo/ManzanasDeMetas.tsx`.
function TerritorialModelWorkbenchImpl(props: TerritorialModelWorkbenchProps) {
  const activeTab: TerritorialModelTab = isModelTab(props.pestanaActiva) ? props.pestanaActiva : "resumen";
  if (activeTab === "tabla") return <ManzanasDeMetas reports={props.reports} state={props.state} phase={props.phase} />;
  return <RouteModelSummary {...props} activeTab={activeTab} />;
}

function RouteModelSummary({
  activeTab,
  phase,
  reports,
  state,
}: TerritorialModelWorkbenchProps & { activeTab: TerritorialModelTab }) {
  const config = state?.config ?? null;
  const sources = state?.sources ?? [];
  const koboSource = config ? koboSourceForPhase(sources, config, phase) : null;

  const blocks = useMemo(() => routeBlocksFromReports(reports), [reports]);
  const titularBlocks = useMemo(() => blocks.filter((block) => block.tipo_manzana !== "reemplazo"), [blocks]);
  const activeSourceName = koboSource?.label || reports?.source_coherence?.asset_name || "Formulario Kobo activo";
  const activeAsset = koboSource?.asset_uid || reports?.source_coherence?.asset_uid || "sin asset";
  const activeVersion = reports?.source_coherence?.version_id || "sin versión";
  const routeOverview = reports?.route_overview ?? null;
  const routeSheet = reports?.route_sheet ?? null;
  const responseCount = reports?.source_validity?.total_responses ?? reports?.kpis.total_respuestas ?? 0;
  const routeMeta = routeOverview?.total_entrevistas ?? reports?.kpis.meta ?? null;
  const replacementCount = routeOverview?.replacement_count ?? Math.max(0, blocks.length - titularBlocks.length);
  const crossedDistricts = routeOverview?.district_count ?? reports?.district_progress?.length ?? 0;
  const responsibleCount = reports?.responsible_summary?.configured ? reports.responsible_summary.distinct_count : null;
  const responsibleHint = responsibleCount == null ? "por configurar" : responsibleCount > 0 ? "detectados" : "sin asignar";
  // Sin techo. El `Math.min(100, …)` que estaba aquí servía para la barra, pero
  // el MISMO valor se imprime como texto: con 1 693 respuestas sobre una meta de
  // 1 200 decía «100% de 1,200 entrevistas» en vez de 141 %. Pasarse de la meta
  // es un dato del operativo, no un desbordamiento que haya que esconder —y la
  // pestaña vecina ya enseña «107 %» sin problema—. El techo va donde hace falta,
  // que es el ancho de la barra.
  const progressPct = routeMeta && routeMeta > 0 ? Math.max(0, Math.round((responseCount / routeMeta) * 100)) : null;
  const cards: RouteMetricCard[] = [
    { label: "Titulares", value: fmt(titularBlocks.length || reports?.block_progress.length || 0), hint: "manzanas seleccionadas", icon: Route },
    { label: "Reemplazos", value: fmt(replacementCount), hint: `${routeOverview?.replacement_per_route == null ? "Por definir" : fmt(routeOverview.replacement_per_route)} por titular`, icon: Link2 },
    { label: "Distritos", value: fmt(crossedDistricts), hint: "con manzanas", icon: MapPin },
    { label: "Responsables", value: responsibleCount == null ? "Por definir" : fmt(responsibleCount), hint: responsibleHint, icon: ContactRound },
    { label: "Respuestas Kobo", value: fmt(responseCount), hint: "sincronizadas", icon: ClipboardCheck },
    { label: "Meta fase", value: routeMeta == null ? "Por definir" : fmt(routeMeta), hint: "entrevistas previstas", icon: Target },
  ];

  return (
    <div className="mon-stage mon-stage--modelo">
      <div className="mon-territorial-panel mon-territorial-route-panel">
        <div className="mon-territorial-route-workbench" data-model-tab={activeTab}>
          <section className="mon-territorial-route-command" aria-label="Resumen de UMPs">
            <div className="mon-territorial-route-title">
              <span><Route size={15} /> UMPs</span>
              <strong title={activeSourceName}>{activeSourceName}</strong>
              <em>{phaseLabel(phase)}, {activeAsset}, {activeVersion}</em>
            </div>
            <div className="mon-territorial-route-command-facts" aria-label="Estado de selección territorial">
              <span><strong>{fmt(titularBlocks.length || reports?.block_progress.length || 0)}</strong><em>titulares</em></span>
              <span><strong>{fmt(replacementCount)}</strong><em>reemplazos</em></span>
              <span><strong>{fmt(crossedDistricts)}</strong><em>distritos</em></span>
              <span><strong>{routeMeta == null ? "S/D" : fmt(routeMeta)}</strong><em>meta fase</em></span>
            </div>
            {/* «Sincronizar piloto/campo» vivía aquí: es «Traer todo de nuevo» del
                «Actualizar ▾» de la barra del modo (L38). */}
          </section>

          {!reports ? (
            <div className="mon-territorial-route-map-placeholder">
              <span><Route size={18} /></span>
              <strong>Sin manzanas seleccionadas</strong>
              <em>Sincroniza Kobo y confirma que el proyecto tiene selección piloto o de campo en Hojas de ruta.</em>
            </div>
          ) : (
            <RouteSummary
              cards={cards}
              reports={reports}
              blocks={blocks}
              routeMeta={routeMeta}
              responseCount={responseCount}
              progressPct={progressPct}
              phase={phase}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ⚠ SIN MONTAR. Definida y nunca referenciada en todo `src`.
function RouteSheetStrip({
  routeSheet,
  onReload,
}: {
  routeSheet: MonitoreoTerritorialDashboard["route_sheet"] | null | undefined;
  onReload: () => void;
}) {
  const connected = Boolean(routeSheet?.connected && routeSheet.headers_ok);
  const metrics = routeSheet?.metrics ?? null;
  const batchCount = routeSheet?.recommendations?.batch?.length ?? 0;
  const warnings = routeSheet?.warnings ?? [];
  return (
    <section className={`mon-territorial-route-sheet-strip ${connected ? "is-ready" : "is-warning"}`} aria-label="Asignación operativa de hoja de ruta">
      <header>
        <span><Table2 size={13} /> Hoja de ruta operativa</span>
        <strong>{connected ? routeSheet?.source_label || "Conectada" : "Pendiente o incompleta"}</strong>
        <em>{warnings[0]?.message || routeSheet?.reason || "Cruce de asignaciones, responsables y manzanas."}</em>
      </header>
      <div className="mon-territorial-route-sheet-metrics">
        <span className={connected ? "is-ready" : "is-warning"}><CheckCircle2 size={13} /><strong>{fmt(metrics?.assignments ?? 0)}</strong><em>asignaciones</em><small>{fmt(metrics?.matched_rows ?? 0)} cruzadas</small></span>
        <span className={(metrics?.assigned_without_response ?? 0) ? "is-warning" : "is-ready"}><ClipboardCheck size={13} /><strong>{fmt(metrics?.assigned_without_response ?? 0)}</strong><em>sin encuesta</em><small>{fmt(metrics?.orphan_responses ?? 0)} huerfanas</small></span>
        <span className={batchCount ? "is-warning" : "is-ready"}><Link2 size={13} /><strong>{fmt(batchCount)}</strong><em>reconciliar</em><small>{fmt(metrics?.wrong_ump_candidates ?? 0)} UMP</small></span>
        <span><ContactRound size={13} /><strong>{fmt(routeSheet?.assignment_progress?.length ?? 0)}</strong><em>responsables</em><small>{fmt(metrics?.assigned_encuestadores ?? 0)} asignados</small></span>
      </div>
      <div className="mon-territorial-route-sheet-actions">
        <span className={connected ? "is-ready" : "is-warning"}>{connected ? "Hoja lista" : "Revisar fuente"}</span>
        <button type="button" onClick={onReload}>
          <RefreshCw size={13} />
          <span>Releer modelo</span>
        </button>
      </div>
    </section>
  );
}

function RouteSummary({
  cards,
  reports,
  blocks,
  routeMeta,
  responseCount,
  progressPct,
  phase,
}: {
  cards: RouteMetricCard[];
  reports: MonitoreoTerritorialDashboard;
  blocks: TerritorialBlockProgress[];
  routeMeta: number | null;
  responseCount: number;
  progressPct: number | null;
  phase: MonitoreoTerritorialPhase;
}) {
  return (
    <TerritorialRouteCoverageAtlas
      cards={cards}
      reports={reports}
      blocks={blocks}
      routeMeta={routeMeta}
      responseCount={responseCount}
      progressPct={progressPct}
      phaseLabel={phaseLabel(phase)}
    />
  );
}

// React.memo (unidad 3.6): la página re-renderiza en cada poll de sync y
// transición de scopes; con props estabilizadas en el caller, este workbench
// solo se re-renderiza cuando cambian sus datos reales.
export const TerritorialModelWorkbench = memo(TerritorialModelWorkbenchImpl);
