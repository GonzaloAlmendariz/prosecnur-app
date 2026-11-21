import "./theme/tokens.css";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Eye,
  EyeOff,
  Palette,
  Rocket,
  Settings,
  UploadCloud,
} from "lucide-react";
import { type DashboardTabId } from "../../api/client";
import { DashboardCurationGate } from "./curation/DashboardCurationGate";
import { DashboardHeader } from "./header/DashboardHeader";
import { DashboardCustomizeDialog } from "./customize/DashboardCustomizeDialog";
import "./customize/customize.css";
import { DashboardPalettesDialog } from "./palettes/DashboardPalettesDialog";
import { DashboardPublishDialog } from "./publish/DashboardPublishDialog";
import { accionPublicar } from "./publish/accionPublicar";
import { EmptyState } from "./shared/EmptyState";
import { DashboardSourceGate } from "./source/DashboardSourceGate";
import { ResumenTab } from "./tabs/ResumenTab";
import { RelacionTab } from "./tabs/RelacionTab";
import { BaseDatosTab } from "./tabs/BaseDatosTab";
import { DimensionesTab } from "./tabs/DimensionesTab";
import { ThemeProvider } from "./theme/ThemeProvider";
import { DEFAULT_TABS_ENABLED, useDashboardAutosave, useDashboardStore } from "./store";
import { useDashboardManifest, useDashboardRecodVars } from "./useDashboardData";
import { isPublicMode } from "../../lib/runtime";
import { AdaptiveSplitView } from "../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../components/ContextTabRail";
import { GlidingTabList } from "../../components/GlidingTabList";
import { ChromeIndicator, ChromeIndicatorGroup } from "../../components/ChromeIndicator";
import { ModuleCommandBar } from "../../components/ModuleCommandBar";
import { DASHBOARD_PESTANAS } from "../../lib/navegacion/catalogos/dashboard";
import { usePanelConRespaldo, type ControlDePanel } from "./panelConRespaldo";

type DashboardVisibleTab = typeof DASHBOARD_PESTANAS[number] & {
  available: boolean;
  reason: string | null;
};

/**
 * Paletas y Personalizar pueden abrirse desde un ítem del menú «Más acciones»
 * de la barra de mando, que se desmonta al abrir el diálogo. Ahí el foco de
 * vuelta cae en el disparador del menú, no en `body`.
 */
const DISPARADOR_MAS_ACCIONES =
  '.dashboard-scope [data-zone="acciones"] button[aria-label^="Más acciones"]';

// Página principal del Dashboard.
// Jerarquía:
//   ┌─────────────────────────────────────────────┐
//   │ Command bar editor-only                     │
//   ├─────────────────────────────────────────────┤
//   │ Rail de secciones — Resumen | Relaciones... │
//   ├─────────────────────────────────────────────┤
//   │ Workbench de la sección activa              │
//   └─────────────────────────────────────────────┘
//
// La estructura de tabs viene del manifest del paquete (NO editable).
// Las tabs no disponibles aparecen deshabilitadas con tooltip.

export default function DashboardPage({
  publicMode: publicModeProp,
  pestana: pestanaProp,
  onPestana,
  personalizar: personalizarProp,
  paletas: paletasProp,
  publicar: publicarProp,
  fuente: fuenteProp,
  secciones: seccionesProp,
}: {
  publicMode?: boolean;
  /**
   * La pestaña activa cuando la manda la dirección (ruta de admin, vía
   * `DashboardRuta`). Sin ella se usa el store, que es el caso del artefacto
   * público: corre fuera del Router y no tiene URL que leer.
   */
  pestana?: DashboardTabId;
  onPestana?: (id: DashboardTabId) => void;
  /**
   * El editor de personalización direccionable (`?panel=personalizar`). Lo da `DashboardRuta`, que vive dentro del
   * Router: la publicación monta esta página fuera de él y un hook de router aquí la tumbaría. Sin esta prop (la
   * publicación), el editor usa un estado propio.
   */
  personalizar?: ControlDePanel;
  /** Las paletas por lista (`?panel=paletas`), con el mismo reparto que `personalizar`. */
  paletas?: ControlDePanel;
  /** El diálogo de publicación (`?panel=publicar`). Abrirlo no publica: eso sigue pidiendo su clic. */
  publicar?: ControlDePanel;
  /** La fuente del tablero, «Datos» (`?panel=fuente`): reemplaza el tablero mientras está abierta. */
  fuente?: ControlDePanel;
  /**
   * Las secciones del módulo (Tablero anterior y las cuatro del tablero nuevo, decisión C1). Las da
   * `DashboardRuta`, dentro del Router; la publicación no las recibe y no las muestra.
   */
  secciones?: ReactNode;
} = {}) {
  // Modo público (deploy a HF/Fly): backend real, pero UI sin shell admin.
  // Misma desactivación de autosave (el .pulso del server es read-only;
  // no hay para dónde guardar cambios y los endpoints de mutación están
  // bloqueados). El prop tiene prioridad sobre la env var.
  const publicMode = publicModeProp ?? isPublicMode();
  const adminHidden = publicMode;
  useDashboardAutosave(!adminHidden);

  const config = useDashboardStore((s) => s.config);
  const tabActivaStore = useDashboardStore((s) => s.tabActiva);
  const setTabActivaStore = useDashboardStore((s) => s.setTabActiva);
  // Una sola fuente por montaje: la dirección si la ruta la provee, el store
  // si no. Nunca las dos sincronizándose.
  const tabActiva = pestanaProp ?? tabActivaStore;
  const setTabActiva = onPestana ?? setTabActivaStore;
  const setSeccionActiva = useDashboardStore((s) => s.setSeccionActiva);
  const fuente = usePanelConRespaldo(fuenteProp);
  const sourceOpen = fuente.abierto;
  // En admin, `?panel=…` (lo da DashboardRuta); en la publicación, un estado propio (`usePanelConRespaldo`).
  const paletas = usePanelConRespaldo(paletasProp);
  const palettesOpen = paletas.abierto;
  const personalizar = usePanelConRespaldo(personalizarProp);
  const customizeOpen = personalizar.abierto;
  const publicar = usePanelConRespaldo(publicarProp);
  const publishOpen = publicar.abierto;
  // Modo "Vista previa": oculta el admin toolbar y los controles de
  // edición para que el editor pueda ver cómo se verá el dashboard
  // publicado. Solo de sesión, no se persiste.
  const [previewMode, setPreviewMode] = useState(false);

  // En vista previa cualquier diálogo abierto debe cerrarse — no son
  // parte del producto final que vería el lector.
  useEffect(() => {
    if (previewMode) {
      if (fuente.abierto) fuente.cerrar();
      if (paletas.abierto) paletas.cerrar();
      if (personalizar.abierto) personalizar.cerrar();
      if (publicar.abierto) publicar.cerrar();
    }
  }, [previewMode]);

  // Atajo: Escape sale de vista previa cuando no hay diálogo abierto.
  useEffect(() => {
    if (!previewMode) return undefined;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPreviewMode(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewMode]);

  const { loading, error, manifest, themeDefault, refresh } = useDashboardManifest();
  const hasDashboardSource = !!manifest?.estado.tiene_data;
  const editorChromeVisible = !adminHidden && !previewMode;

  // Filtrado de tabs por config.tabs_enabled — vive en el store (editable
  // desde Personalizar → Pestañas). Los tabs deshabilitados no aparecen
  // en el nav del dashboard final.
  const tabsEnabled = useMemo(
    () => ({ ...DEFAULT_TABS_ENABLED, ...(config.tabs_enabled ?? {}) }),
    [config.tabs_enabled],
  );
  const visibleTabs = useMemo<DashboardVisibleTab[]>(() => {
    const runtimePorId = new Map((manifest?.tabs ?? []).map((tab) => [tab.id, tab]));
    return DASHBOARD_PESTANAS.flatMap((tab) => {
      const runtime = runtimePorId.get(tab.id);
      if (!runtime || tabsEnabled[tab.id] === false) return [];
      return [{ ...tab, available: runtime.available, reason: runtime.reason }];
    });
  }, [manifest, tabsEnabled]);
  const railItems = useMemo<ContextTabRailItem<DashboardTabId>[]>(
    () => visibleTabs.map((t) => ({
      key: t.id,
      label: t.label,
      icon: t.icon,
      disabled: !t.available,
      description: t.available ? undefined : t.reason ?? "Pendiente de configuración",
    })),
    [visibleTabs],
  );

  // Variables con recodificación detectadas. La decisión (original/recod)
  // por variable se configura desde el panel "Datos" — no bloqueamos el
  // dashboard, solo proveemos el dato al SourceGate. Default "original"
  // si el usuario no eligió.
  const recodVarsState = useDashboardRecodVars();

  // Si la tab activa deja de estar disponible (manifest o config), fallback
  // a la primera disponible y habilitada.
  useEffect(() => {
    if (!manifest) return;
    const active = visibleTabs.find((t) => t.id === tabActiva);
    if (active && active.available) return;
    const first = visibleTabs.find((t) => t.available);
    if (first) setTabActiva(first.id);
  }, [manifest, visibleTabs, tabActiva, setTabActiva]);

  return (
    <ThemeProvider
      paletaId={config.paleta_id}
      colorPrimarioOverride={config.color_primario_override}
      themeDefault={themeDefault ?? undefined}
      className={adminHidden || previewMode ? "dashboard-scope--reader" : "dashboard-scope--editor"}
    >
      {adminHidden || previewMode ? (
        previewMode && !adminHidden ? (
          // En vista previa (editor) solo aparece un chip flotante para
          // volver al modo edición. El deploy público nunca muestra
          // controles de edición.
          <button
            type="button"
            className="dash-preview-exit"
            onClick={() => setPreviewMode(false)}
            title="Salir de vista previa (Esc)"
            aria-label="Salir de vista previa"
          >
            <EyeOff size={13} /> Salir de vista previa
          </button>
        ) : null
      ) : (
        <div className="dash-admin-toolbar-wrap dash-editor-commandbar-wrap">
          {/* Capa de edición: interna, nunca visible en modo público. Adopta la
              banda canónica de tres zonas —contexto | edición | salida— igual
              que el resto de los módulos. La fila de secciones de más abajo NO
              la adopta a propósito: esa sí la ve el cliente del estudio y su
              aspecto es una decisión de marca aparte. */}
          <ModuleCommandBar
            modulo="dashboard"
            ariaLabel="Edición del dashboard"
            secciones={seccionesProp}
            className="dash-admin-toolbar dash-editor-commandbar"
            contexto={
              // Sin `last_deploy` la zona quedaba vacía y toda la banda pesaba a
              // la derecha. El estado de la fuente sí existe siempre y es lo que
              // decide qué acciones están habilitadas, así que es el contexto
              // honesto de este módulo mientras todavía no se publicó nada.
              !config.last_deploy ? (
                <ChromeIndicatorGroup ariaLabel="Estado del tablero">
                  <ChromeIndicator
                    label="Datos"
                    value={manifest?.estado.tiene_data ? "cargados" : "sin cargar"}
                    prioridad="alta"
                  />
                  <ChromeIndicator
                    label="Dimensiones"
                    value={manifest?.estado.tiene_dim ? "listas" : "pendientes"}
                    prioridad="media"
                  />
                </ChromeIndicatorGroup>
              ) : (
                <ChromeIndicatorGroup ariaLabel="Estado de publicación">
                  <ChromeIndicator
                    label="Última publicación"
                    prioridad="alta"
                    detalle="Abrir Space en Hugging Face"
                    value={
                      <>
                        <a
                          href={config.last_deploy.url || config.last_deploy.app_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {config.last_deploy.repo_id}
                        </a>
                        {" — "}
                        <RelativeTime iso={config.last_deploy.published_at} />
                      </>
                    }
                  />
                </ChromeIndicatorGroup>
              )
            }
            acciones={[
              {
                id: "deploy",
                ...accionPublicar({ tieneFuente: hasDashboardSource, lastDeploy: config.last_deploy }),
                icon: Rocket,
                rank: 1,
                kind: "primary",
                onSelect: () => publicar.abrir(),
              },
              {
                id: "vista-previa",
                label: "Vista previa",
                icon: Eye,
                rank: 2,
                onSelect: () => setPreviewMode(true),
                disabled: !hasDashboardSource,
                title: "Ver el dashboard como se verá publicado",
              },
              {
                id: "personalizar",
                label: "Personalizar",
                icon: Settings,
                rank: 2,
                onSelect: () => personalizar.abrir(),
                disabled: !hasDashboardSource,
                title: "Personalizar marca, pestañas y vistas",
              },
              {
                id: "datos",
                label: "Datos",
                icon: UploadCloud,
                rank: 3,
                onSelect: () => (fuente.abierto ? fuente.cerrar() : fuente.abrir()),
                disabled: !manifest,
                title: "Cambiar XLSForm y data del dashboard",
              },
              {
                id: "paletas",
                label: "Paletas",
                icon: Palette,
                rank: 3,
                onSelect: () => paletas.abrir(),
                disabled: !hasDashboardSource,
                title: "Paletas de colores por lista",
              },
            ]}
          />
        </div>
      )}

      {editorChromeVisible && (
        <div className="dash-editor-dashboard-divider" aria-hidden="true" />
      )}

      <DashboardHeader />
      {/* `!loading` no es un detalle: el span se emitía en cuanto existía el
          manifiesto, y la línea de abajo renderiza «Cargando dashboard…». La
          página se declaraba lista mientras decía que estaba cargando, así que
          quien espera el puente —el QA y el boundary de warmup— capturaba un
          estado en transición y lo daba por final. Bitácora y Recopiladores ya
          condicionan su readiness a `!loading`; Dashboard era el único que no. */}
      {manifest && !loading && (
        <span
          hidden
          data-audit-ready="dashboard"
          data-audit-has-data={manifest.estado.tiene_data ? "true" : "false"}
          data-audit-has-dimensions={manifest.estado.tiene_dim ? "true" : "false"}
        />
      )}

      {loading && <EmptyState title="Cargando dashboard…" />}
      {error && (
        <EmptyState title="No se pudo cargar el dashboard" subtitle={error} />
      )}

      {manifest && !manifest.estado.tiene_data && adminHidden && (
        // En modo público el server arranca con un .pulso
        // bootstrap. Si llegamos acá sin data es un error de deploy,
        // no del visitante — empty state simple, sin SourceGate.
        <EmptyState
          title="Dashboard no disponible"
          subtitle="Este deploy no tiene datos cargados. Avisa al administrador."
        />
      )}

      {manifest && (!manifest.estado.tiene_data || sourceOpen) && !adminHidden && (
        <DashboardSourceGate
          compact={manifest.estado.tiene_data}
          onCancel={manifest.estado.tiene_data ? () => fuente.cerrar() : undefined}
          recodVars={recodVarsState.vars}
          onImported={() => {
            if (fuente.abierto) fuente.cerrar();
            setSeccionActiva(null);
            refresh();
            recodVarsState.refresh();
          }}
        />
      )}

      {manifest && manifest.estado.tiene_data && !sourceOpen && !manifest.estado.curacion_confirmed && !adminHidden && (
        <DashboardCurationGate
          onDone={() => {
            setSeccionActiva(null);
            refresh();
          }}
        />
      )}

      {manifest && manifest.estado.tiene_data && !sourceOpen && (manifest.estado.curacion_confirmed || adminHidden) && (
        editorChromeVisible ? (
          // Administración (L16 · D2): las pestañas del tablero viven en el
          // rail de 56 px, como en el resto de los módulos. El motivo de una
          // pestaña bloqueada viaja en su tooltip, así que la fila de avisos
          // sobra aquí. Vista previa y el artefacto publicado conservan la
          // fila de píldoras: esa es la que ve el cliente.
          <AdaptiveSplitView
            ariaLabel="Tablero"
            railLabel="Pestañas del dashboard"
            className="dash-admin-split pulso-context-tab-layout"
            rail={(
              <ContextTabRail
                ariaLabel="Pestañas del dashboard"
                activeKey={tabActiva}
                items={railItems}
                panelId={(key) => `dash-section-${key}`}
                tabId={(key) => `dash-tab-${key}`}
                onChange={setTabActiva}
              />
            )}
          >
            <section
              id={`dash-section-${tabActiva}`}
              className="dash-section-workspace dash-admin-main"
              role="tabpanel"
              aria-labelledby={`dash-tab-${tabActiva}`}
            >
              <TabContent tab={tabActiva} publicMode={publicMode} />
            </section>
          </AdaptiveSplitView>
        ) : (
        <>
          <nav
            aria-label="Secciones del dashboard"
            className="dash-tab-nav-wrap dash-section-rail is-public"
          >
            <TabNav
              tabs={visibleTabs}
              activeId={tabActiva}
              onSelect={setTabActiva}
            />
          </nav>

          <section
            id={`dash-section-${tabActiva}`}
            className="dash-section-workspace"
            role="tabpanel"
            aria-labelledby={`dash-tab-${tabActiva}`}
          >
            <TabContent tab={tabActiva} publicMode={publicMode} />
          </section>
        </>
        )
      )}

      {palettesOpen && (
        <DashboardPalettesDialog
          onClose={() => paletas.cerrar()}
          returnFocusTo={DISPARADOR_MAS_ACCIONES}
        />
      )}
      {customizeOpen && (
        <DashboardCustomizeDialog
          onClose={() => personalizar.cerrar()}
          returnFocusTo={DISPARADOR_MAS_ACCIONES}
        />
      )}
      {publishOpen && (
        <DashboardPublishDialog
          defaultTitle={config.titulo || "pulso-dashboard"}
          lastDeploy={config.last_deploy}
          onClose={() => publicar.cerrar()}
        />
      )}
    </ThemeProvider>
  );
}

function TabNav({
  tabs,
  activeId,
  onSelect,
}: {
  tabs: readonly DashboardVisibleTab[];
  activeId: DashboardTabId;
  onSelect: (id: DashboardTabId) => void;
}) {
  return (
    <GlidingTabList className="dash-tab-nav" activeKey={activeId} role="tablist">
      {tabs.map((t) => (
        <DashboardSectionTab
          key={t.id}
          tab={t}
          active={t.id === activeId}
          onSelect={onSelect}
        />
      ))}
    </GlidingTabList>
  );
}

function DashboardSectionTab({
  tab,
  active,
  onSelect,
}: {
  tab: DashboardVisibleTab;
  active: boolean;
  onSelect: (id: DashboardTabId) => void;
}) {
  const Icon = tab.icon;
  return (
    <button
      id={`dash-tab-${tab.id}`}
      type="button"
      role="tab"
      className={`dash-tab ${active ? "is-active" : ""}`}
      disabled={!tab.available}
      aria-selected={active}
      data-gliding-key={tab.id}
      aria-controls={`dash-section-${tab.id}`}
      aria-label={!tab.available && tab.reason ? `${tab.label}. ${tab.reason}` : tab.label}
      data-audit-tab={tab.id}
      data-audit-disabled-reason={!tab.available ? tab.reason ?? "No disponible" : undefined}
      title={!tab.available ? tab.reason ?? undefined : tab.label}
      onClick={() => onSelect(tab.id)}
    >
      <span className="dash-tab-icon" aria-hidden="true">
        <Icon size={14} strokeWidth={2.25} />
      </span>
      <span className="dash-tab-label">{tab.label}</span>
    </button>
  );
}

function TabContent({ tab, publicMode }: { tab: DashboardTabId; publicMode: boolean }) {
  switch (tab) {
    case "resumen":
      return <ResumenTab />;
    case "relaciones":
      return <RelacionTab />;
    case "base_datos":
      return <BaseDatosTab publicMode={publicMode} />;
    case "dimensiones":
      return <DimensionesTab />;
  }
}

// Tiempo relativo en español ("hace 5 min", "hace 2 horas", "hace 3 días").
// Para timestamps mayores a 30 días, fallback a fecha absoluta corta.
function RelativeTime({ iso }: { iso: string }) {
  const label = useMemo(() => {
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return iso;
    const diffMs = Date.now() - ts;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "hace unos segundos";
    if (diffMin < 60) return `hace ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `hace ${diffH} ${diffH === 1 ? "hora" : "horas"}`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 30) return `hace ${diffD} ${diffD === 1 ? "día" : "días"}`;
    return new Date(ts).toLocaleDateString("es-PE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }, [iso]);
  return <time dateTime={iso} title={new Date(iso).toLocaleString("es-PE")}>{label}</time>;
}
