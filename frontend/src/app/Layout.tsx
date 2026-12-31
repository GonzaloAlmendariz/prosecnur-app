import { Suspense, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Database, Plus } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { useSession } from "../lib/SessionContext";
import { apiEstudioActiveBaseSet, apiEstudioGet, type EstudioBase, type EstudioPayload } from "../api/client";
import { AvisosDeTareas } from "../features/avisos/AvisosDeTareas";
import ProjectIndicator from "../features/project/ProjectIndicator";
import { useOptionalProjectShell } from "../features/project/ProjectShell";
import { useProjectModules } from "../features/project/ProjectModulesContext";
import {
  PROSECNUR_PRIMARY_ACTIVE_MODULES,
  moduleChromeVars,
} from "../lib/modules";
import { ModuleNavigationRuntimeProvider } from "../lib/moduleNavigationRuntime";
import { ModulePickerHost } from "../features/home/ModulePickerHost";
import { ConfiguracionHost } from "../features/home/ConfiguracionHost";
import { FichaDelEstudioHost } from "../features/estudio/FichaDelEstudioHost";
import { AntesDeCadaEnvioHost } from "../features/recopiladores/seguimiento/AntesDeCadaEnvioHost";
import { PaletaDeComandosHost } from "../features/home/PaletaDeComandos";
import { Toaster } from "../components/Toaster";
import { TonoDePortales } from "../components/TonoDePortales";
import { usePuenteNavegacion } from "../lib/navegacion/usePuenteNavegacion";
import ModuleWarmupBoundary, { RouteLoadingFallback } from "./ModuleWarmupBoundary";
import { CifraQueCuenta } from "../components/CifraQueCuenta";
import { SectionPillbar } from "../components/SectionPillbar";
import { ModuleCommandBar } from "../components/ModuleCommandBar";
import { BandejaEntregables } from "../components/entregables/BandejaEntregables";
import { ChromeSlotHost, ModuleChromeSlotsProvider, useHayRanura } from "./ModuleChromeSlots";
import { CasosQueCuentanEnBanda, EstadoDelEstudioEnBanda } from "../features/procesamiento/banda/BandaDeProcesamiento";
import { CodigosSinAplicarEnBanda } from "../features/procesamiento/banda/CodigosSinAplicarEnBanda";
import type { MarcasDeBaseActiva } from "../features/procesamiento/banda/fasesDeBaseActivaModel";
import { useMarcasDeBaseActiva } from "../features/procesamiento/banda/useMarcasDeBaseActiva";
import { seccionDeRuta } from "../features/procesamiento/estado/queSigueModel";
import { GuardaDelMotor } from "../features/procesamiento/sinMotor/SinMotor";
import { AvisoSinMotor } from "../features/motor/AvisoSinMotor";
import { MultibaseReportMenu } from "../features/graficos/MultibaseReportMenu";
import { processingBaseScopePresentation } from "../features/procesamiento/baseScopeModel";
import {
  seccionesDeProcesamiento,
  type SeccionDeProcesamiento,
} from "../features/procesamiento/estado/seccionesDeProcesamiento";
import { BrandMark } from "./BrandMark";
import { ModuleDockOverflow } from "./ModuleDockOverflow";
import { repartirDock } from "./moduleDockModel";
import { useCupoDelDock } from "./useCupoDelDock";
import "./module-dock.css";
import { ObservadorDeLlegadas } from "./ObservadorDeLlegadas";
import {
  cambiarTipoDeTransicion,
  conTransicionDeVista,
  esClicConModificador,
  nombrarParaTransicion,
} from "./transicionDeVista";
import { nBasesPrincipalesDeEstado } from "../lib/tablasDependientes";
import { usePendientesDeCodificar } from "../features/codificacion/pendientesDeCodificar";

// Layout global de la app. El header muestra marca, navegación, proyecto
// activo y errores de sesión solo cuando existen. El topbar local de etapas
// (Carga → Gráficos) aparece SOLO cuando
// el usuario está dentro del módulo de carga, limpieza y análisis — el
// Home (`/`) no lo muestra porque es un menú de módulos a nivel superior,
// no una fase del procesamiento.

// Rutas que forman parte del tramo de carga, limpieza, analítica y productos.
// Cuando la pathname actual matchea alguna, el topbar de fases se
// despliega. Estrictas (no prefix) para evitar que rutas futuras como
// `/hojas-de-ruta` arrastren el topbar por accidente.
const PROCESAMIENTO_PATHS = [
  "/procesamiento",
  "/carga",
  "/validacion",
  "/codificacion",
  "/analitica",
  "/graficos",
];

const MODULE_SWITCHER_ITEMS = PROSECNUR_PRIMARY_ACTIVE_MODULES;

// Añade `agregar=1` a los params actuales sin perder los demás. El selector de
// módulos se abre sobre la ruta ACTUAL (lo materializa <ModulePickerHost/>),
// nunca saltando a `/`.
function withAgregar(search: string): string {
  const params = new URLSearchParams(search);
  params.set("agregar", "1");
  return `?${params.toString()}`;
}

function isProcesamientoRoute(pathname: string): boolean {
  return PROCESAMIENTO_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export function processingHeaderReportScope(
  pathname: string,
  search: string,
): "active" | "consolidated" {
  if (pathname !== "/graficos") return "active";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return params.get("scope") === "consolidado" ? "consolidated" : "active";
}

function procesamientoIndex(pathname: string): number | null {
  const index = PROCESAMIENTO_PATHS.findIndex(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  return index === -1 ? null : index;
}

const VIEWPORT_PATHS = new Set([
  "/",
  "/carga",
  "/validacion",
  "/codificacion",
  "/analitica",
  "/graficos",
  "/editor-xlsform",
  "/tablero",
  "/calc-muestra",
  "/planner",
  "/material-campo",
  "/hojas-ruta",
  "/monitoreo",
]);

function routePolicy(pathname: string): "viewport" | "legacy-scroll" {
  if (isProcesamientoRoute(pathname)) return "viewport";
  if (VIEWPORT_PATHS.has(pathname)) return "viewport";
  return "legacy-scroll";
}

type NavItem = SeccionDeProcesamiento;

// Las reglas viven en `seccionesDeProcesamiento`: las comparte "Estado del estudio".
function useNavItems(): NavItem[] {
  const { state } = useSession();
  const codificarFaltan = usePendientesDeCodificar((s) => s.faltan);
  return seccionesDeProcesamiento(state, codificarFaltan);
}

function Brand() {
  // Linkea al home — el logo siempre devuelve al menú principal.
  const location = useLocation();
  const navigate = useNavigate();
  // Desde un módulo, la página se recoge en su tarjeta del Home.
  function volverAlHome(evento: MouseEvent<HTMLAnchorElement>) {
    if (esClicConModificador(evento) || location.pathname === "/") return;
    evento.preventDefault();
    const slug = PROSECNUR_PRIMARY_ACTIVE_MODULES.find(
      (item) => item.to === activeModuleRoute(location.pathname),
    )?.slug;
    conTransicionDeVista("vuelve-home", () => navigate("/"), {
      despues: () => {
        // La superficie nueva (la del Home) ya no lleva el nombre: solo la tarjeta.
        cambiarTipoDeTransicion("vuelve-home-fin");
        if (!slug) return;
        nombrarParaTransicion(
          document.querySelector<HTMLElement>(`[data-tarjeta-modulo="${CSS.escape(slug)}"]`),
          "pulso-modulo",
        );
      },
    });
  }
  return (
    <NavLink
      to="/"
      className="pulso-brand-link"
      title="Ir al menú principal"
      onClick={volverAlHome}
    >
      <BrandMark />
      <span className="pulso-brand-wordmark">
        Prosecnur
      </span>
    </NavLink>
  );
}

function ProcessingPhaseDock({ items, marcas }: { items: NavItem[]; marcas: MarcasDeBaseActiva | null }) {
  const location = useLocation();
  const activeItem = items.find(
    (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
  );
  // El rail de secciones del kit (L15). Sin numeral: el orden ya se lee de
  // izquierda a derecha y el chip costaba ~22 px por píldora, que es el ancho
  // que el rail necesita para caber junto a los indicadores de los lados.
  return (
    <SectionPillbar
      modulo="procesamiento"
      ariaLabel="Secciones de procesamiento"
      navClassName="pulso-processing-phase-dock"
      className="pulso-processing-phase-bar"
      seccionActiva={activeItem?.to ?? null}
      items={items.map((it) => {
        // El ✓ y el punto de desactualizada son de la base activa (estado por fase del motor, M8).
        const seccion = seccionDeRuta(it.to);
        const marca = seccion && marcas ? marcas.porSeccion[seccion] : null;
        // Codificación no lleva ✓ mientras Codificar cuente preguntas sin terminar (pendientesDeCodificar.ts).
        const hecha = marca?.hecha === true && !(it.to === "/codificacion" && it.faltaReason);
        return {
          id: it.to,
          label: it.label,
          href: it.to,
          done: hecha,
          lista: hecha,
          desactualizada: marca?.desactualizada === true,
          lockedReason: it.blockedReason ?? undefined,
          nota: it.faltaReason
            // Sin punto final: la píldora suma ". desactualizada" al texto accesible.
            ?? (marca?.desactualizada ? (marca.causa ?? "Cambió algo de lo que depende").replace(/\.$/, "") : undefined)
            ?? (hecha ? "Sección lista" : undefined),
        };
      })}
    />
  );
}

function SessionErrorChip() {
  const { error } = useSession();
  if (!error) return null;
  return (
    <div className="pulso-session-chip pulso-session-chip--error" role="status">
      <span className="is-error">{error}</span>
    </div>
  );
}

function activeModuleRoute(pathname: string): string {
  if (isProcesamientoRoute(pathname)) return "/procesamiento";
  const match = MODULE_SWITCHER_ITEMS
    .filter((item) => item.to !== "/")
    .find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
  return match?.to ?? "/";
}

export function ModuleSwitcher() {
  const location = useLocation();
  const { addedSlugs } = useProjectModules();
  const navRef = useRef<HTMLElement | null>(null);
  const active = activeModuleRoute(location.pathname);

  // El rail solo muestra los módulos agregados al proyecto. Además incluimos el
  // módulo activo aunque no esté agregado, para no perder el "dónde estás".
  const candidatos = MODULE_SWITCHER_ITEMS.filter(
    (item) => addedSlugs.includes(item.slug) || item.to === active,
  );
  // L35: el dock mide lo que sus módulos (sin tope); si el header no alcanza,
  // los que no caben pasan a «Más módulos». Activo y «Agregar» nunca se recogen.
  const { cupo, geometria } = useCupoDelDock(navRef, `${active}|${candidatos.length}`);
  const { visibles: visibleItems, ocultos } = repartirDock(candidatos, active, cupo, geometria);
  const navigate = useNavigate();

  // La píldora activa se desliza al módulo nuevo (regla en transiciones-de-vista.css).
  function cambiarModulo(evento: MouseEvent<HTMLAnchorElement>, destino: string) {
    if (esClicConModificador(evento) || destino === active) return;
    evento.preventDefault();
    conTransicionDeVista("cambia-modulo", () => navigate(destino));
  }

  return (
    <nav
      ref={navRef}
      className="pulso-module-switcher"
      aria-label="Cambiar módulo"
      data-dock-destinos={candidatos.length + 1}
      data-dock-recogidos={ocultos.length}
    >
      <ul className="pulso-module-dock">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isCurrent = item.to === active;
          return (
            <li className="pulso-module-dock-item" key={item.to}>
              <NavLink
                to={item.to}
                aria-current={isCurrent ? "page" : undefined}
                aria-label={item.title}
                onClick={(evento) => cambiarModulo(evento, item.to)}
                // Nombre propio de transición: al cambiar de módulo cada ícono se desliza a su sitio.
                style={{ ...moduleChromeVars(item), ["--vt-dock" as string]: `pulso-dock-${item.slug}` } as CSSProperties}
                className={[
                  "pulso-module-tile",
                  isCurrent ? "is-current" : "",
                ].filter(Boolean).join(" ")}
              >
                <span className="pulso-module-tile-icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={2.25} />
                </span>
                {isCurrent ? (
                  <span className="pulso-module-tile-name" aria-hidden="true">{item.shortLabel}</span>
                ) : (
                  <span className="pulso-module-tile-label" aria-hidden="true">{item.shortLabel}</span>
                )}
              </NavLink>
            </li>
          );
        })}
        {ocultos.length > 0 && (
          <li className="pulso-module-dock-item">
            <ModuleDockOverflow items={ocultos} activo={active} />
          </li>
        )}
        <li className="pulso-module-dock-item">
          {/* `Link`, no `NavLink`: apunta a la ruta actual con `?agregar=1`, y
              un NavLink se marcaba activo y anunciaba «Agregar» como página
              actual junto al módulo de verdad. */}
          <Link
            to={{ pathname: location.pathname, search: withAgregar(location.search) }}
            className="pulso-module-tile pulso-module-tile-add"
            style={{ ["--vt-dock" as string]: "pulso-dock-agregar" } as CSSProperties}
            aria-label="Agregar módulo"
          >
            <span className="pulso-module-tile-icon" aria-hidden="true">
              <Plus size={16} strokeWidth={2.4} />
            </span>
            <span className="pulso-module-tile-label" aria-hidden="true">Agregar</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}

function siblingSourceTitle(base: EstudioBase | undefined) {
  const label = String(base?.source_alias || base?.source_title || base?.nombre || "").trim();
  return label && label !== "NA" ? label : "Base";
}

function siblingLabel(base: EstudioBase | undefined) {
  const label = siblingSourceTitle(base);
  const compact = label
    .replace(/^Acreditaci[oó]n\s+/i, "")
    .replace(/\s*[-–—]\s*Encuesta\s+Egresados.*$/i, "")
    .trim();
  return compact || label;
}

function statusOn(value: unknown) {
  return value === true;
}

/**
 * Visor de bases de la banda de Procesamiento.
 *
 * `SiblingWorkbenchSelector` tiene dos caras: cuando las bases son independientes
 * es un CONTROL —permite saltar de mesa—, y cuando están combinadas es un
 * `role="status"` que solo informa cuántas hay y en qué modo. Esa segunda cara
 * competía con el selector de base que las páginas publican en la zona de
 * contexto: dos cajas hablando del mismo conjunto, con el mismo número en las
 * dos, y 219px de banda gastados en repetirlo.
 *
 * Cuando la página ya publicó su selector, el estado se recoge: el modo pasó a ser
 * la cabecera del propio desplegable de bases, que es donde están las bases. El
 * control, en cambio, nunca se recoge — no tiene dónde replicarse.
 */
function VisorBases({
  visible,
  reportScope,
}: {
  visible: boolean;
  reportScope: "active" | "consolidated";
}) {
  const hayContexto = useHayRanura("contexto");

  return (
    <div className="pulso-base-workbench" role="group" aria-label="Visor de bases del procesamiento">
      <SiblingWorkbenchSelector
        visible={visible}
        placement="row"
        reportScope={reportScope}
        omitirResumen={hayContexto}
      />
      <MultibaseReportMenu />
    </div>
  );
}

function SiblingWorkbenchSelector({
  visible,
  placement = "floating",
  reportScope = "active",
  omitirResumen = false,
}: {
  visible: boolean;
  placement?: "floating" | "row";
  reportScope?: "active" | "consolidated";
  /**
   * Recoge SOLO la cara informativa (`role="status"`), nunca el selector: la
   * página ya dice cuántas bases hay y en qué modo, en el desplegable de su
   * propio selector de base.
   */
  omitirResumen?: boolean;
}) {
  const { state, refresh } = useSession();
  const [estudio, setEstudio] = useState<EstudioPayload | null>(null);
  const [switching, setSwitching] = useState(false);
  const [open, setOpen] = useState(false);
  const inRow = placement === "row";
  const baseCount = nBasesPrincipalesDeEstado(state);
  const baseScope = processingBaseScopePresentation(state?.estudio_processing_mode, baseCount);
  const independent = visible && baseScope.showBasePicker;
  const consolidated = independent && reportScope === "consolidated";
  const needsBasePicker = independent && !consolidated;

  async function load() {
    if (!needsBasePicker) return;
    try {
      setEstudio(await apiEstudioGet());
    } catch {
      setEstudio(null);
    }
  }

  useEffect(() => {
    void load();
    function onChanged() {
      void load();
    }
    window.addEventListener("pulso:active-base-changed", onChanged);
    window.addEventListener("pulso:session-changed", onChanged);
    return () => {
      window.removeEventListener("pulso:active-base-changed", onChanged);
      window.removeEventListener("pulso:session-changed", onChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsBasePicker, state?.active_base, state?.n_bases]);

  if (consolidated) {
    return (
      <div
        className="pulso-sibling-switcher is-row is-summary is-consolidated"
        aria-label={`Alcance del informe: todas las bases (${baseCount})`}
        title={`Informe compartido con ${baseCount} bases independientes`}
      >
        <div className="pulso-sibling-trigger pulso-sibling-trigger--summary" role="status">
          <span className="pulso-sibling-trigger-icon" aria-hidden="true">
            <Database size={14} />
          </span>
          <span className="pulso-sibling-trigger-copy">
            <strong>Todas las bases</strong>
          </span>
          <span className="pulso-sibling-trigger-progress" aria-hidden="true">{baseCount} fuentes</span>
        </div>
      </div>
    );
  }

  if (!needsBasePicker || !estudio) {
    if (omitirResumen) return null;
    if (inRow && visible && baseCount > 0) {
      const modeLabel = independent ? "Preparando selector" : baseScope.summaryLabel;
      return (
        <div
          className="pulso-sibling-switcher is-row is-summary"
          aria-label={`${modeLabel}: ${baseCount} ${baseCount === 1 ? "base" : "bases"}`}
          title={`${modeLabel}: ${baseCount} ${baseCount === 1 ? "base" : "bases"}`}
        >
          <div className="pulso-sibling-trigger pulso-sibling-trigger--summary" role="status">
            <span className="pulso-sibling-trigger-icon" aria-hidden="true">
              <Database size={14} />
            </span>
            <span className="pulso-sibling-trigger-copy">
              <strong>{baseCount} {baseCount === 1 ? "base" : "bases"}</strong>
            </span>
            <span className="pulso-sibling-trigger-progress" aria-hidden="true">{modeLabel}</span>
          </div>
        </div>
      );
    }
    return null;
  }
  const bases = Object.values(estudio.bases ?? {});
  const active = estudio.active_base || state?.active_base || bases[0]?.nombre || "";
  const activeBase = bases.find((base) => base.nombre === active) ?? bases[0];
  const s = activeBase?.status ?? {};
  const steps = [
    ["Carga", statusOn(s.imported)],
    ["Val", statusOn(s.validacion)],
    ["Cod", statusOn(s.codificacion)],
    ["Ana", statusOn(s.analitica)],
    ["Gráf", statusOn(s.graficos)],
  ] as const;
  const done = steps.filter(([, ok]) => ok).length;
  const activeBaseLabel = siblingLabel(activeBase);
  const progressLabel = `${done} de ${steps.length} etapas listas`;

  async function changeActive(next: string) {
    if (!next || next === active || switching) return;
    setSwitching(true);
    try {
      const result = await apiEstudioActiveBaseSet(next);
      setOpen(false);
      await refresh();
      window.dispatchEvent(new CustomEvent("pulso:active-base-changed", {
        detail: { active: result.active, processing_mode: result.processing_mode },
      }));
      void load();
    } finally {
      setSwitching(false);
    }
  }

  return (
    <Select.Root
      value={active}
      disabled={switching}
      open={open}
      onOpenChange={setOpen}
      onValueChange={(next) => void changeActive(next)}
    >
      <div
        className={`pulso-sibling-switcher ${inRow ? "is-row" : "is-compact"} is-progress-${done}${open ? " is-open" : ""}`}
        aria-label="Base activa"
        title={`Base activa: ${activeBaseLabel}, ${progressLabel}`}
        data-progress={`${done}/${steps.length}`}
      >
        <div className="pulso-sibling-switcher-top">
          <span>Base activa</span>
          <strong><CifraQueCuenta valor={done} alMontar="quieta" clave="procesamiento:base-activa:etapas-listas:cabecera" />/{steps.length}</strong>
        </div>
        <Select.Trigger
          className="pulso-sibling-trigger"
          disabled={switching}
          aria-label={`Seleccionar base activa: ${activeBaseLabel}. ${progressLabel}`}
          title="Cambiar base activa"
        >
          <span className="pulso-sibling-trigger-icon" aria-hidden="true">
            <Database size={14} />
          </span>
          <span className="pulso-sibling-trigger-copy">
            <strong>{activeBaseLabel}</strong>
          </span>
          <span className="pulso-sibling-trigger-progress" aria-hidden="true"><CifraQueCuenta valor={done} alMontar="quieta" clave="procesamiento:base-activa:etapas-listas:selector" />/{steps.length}</span>
          <Select.Icon asChild>
            <ChevronDown size={14} aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <span className="pulso-sibling-tooltip" role="tooltip">
          <strong>{activeBaseLabel}</strong>
          <span>{progressLabel}</span>
          <small>Clic para cambiar base</small>
        </span>
      </div>
      <Select.Portal>
        <Select.Content
          className="pulso-sibling-menu"
          position="popper"
          side={inRow ? "bottom" : "top"}
          align={inRow ? "end" : "start"}
          sideOffset={8}
          collisionPadding={10}
        >
          <Select.Viewport className="pulso-sibling-menu-viewport">
            {bases.map((base) => {
              const baseSteps = [
                ["Carga", statusOn(base.status?.imported)],
                ["Val", statusOn(base.status?.validacion)],
                ["Cod", statusOn(base.status?.codificacion)],
                ["Ana", statusOn(base.status?.analitica)],
                ["Gráf", statusOn(base.status?.graficos)],
              ] as const;
              const baseDone = baseSteps.filter(([, ok]) => ok).length;
              return (
                <Select.Item
                  key={base.nombre}
                  value={base.nombre}
                  textValue={siblingLabel(base)}
                  className="pulso-sibling-option"
                  title={siblingSourceTitle(base)}
                >
                  <span className="pulso-sibling-option-copy">
                    <Select.ItemText>
                      <strong>{siblingLabel(base)}</strong>
                    </Select.ItemText>
                    <small>{baseDone}/{baseSteps.length} etapas listas</small>
                  </span>
                  <span className="pulso-sibling-option-dots" aria-label={`${baseDone} de ${baseSteps.length} etapas listas`}>
                    {baseSteps.map(([label, ok]) => (
                      <i key={label} className={ok ? "is-done" : ""} title={label} />
                    ))}
                  </span>
                </Select.Item>
              );
            })}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export default function Layout() {
  const items = useNavItems();
  const location = useLocation();
  // Expone `window.__pulsoNav` para que el inspector visual navegue por
  // dirección en vez de adivinar clicks sobre etiquetas visibles.
  usePuenteNavegacion();
  const activeModule = PROSECNUR_PRIMARY_ACTIVE_MODULES.find(
    (item) => item.to === activeModuleRoute(location.pathname),
  );
  const showFases = isProcesamientoRoute(location.pathname);
  const isProcessing = isProcesamientoRoute(location.pathname);
  const marcas = useMarcasDeBaseActiva(showFases);
  const isHome = location.pathname === "/";
  const policy = routePolicy(location.pathname);
  const routeMotionKey = location.pathname;
  const reportScope = processingHeaderReportScope(location.pathname, location.search);
  const previousPathRef = useRef(location.pathname);
  const previousPhaseIndex = procesamientoIndex(previousPathRef.current);
  const currentPhaseIndex = procesamientoIndex(location.pathname);
  const routeMotion =
    previousPhaseIndex != null && currentPhaseIndex != null && previousPhaseIndex !== currentPhaseIndex
      ? currentPhaseIndex > previousPhaseIndex
        ? "forward"
        : "back"
      : "default";
  const projectShell = useOptionalProjectShell();

  useEffect(() => {
    previousPathRef.current = location.pathname;
  }, [location.pathname]);

  const projectIndicator = projectShell ? (
    <ProjectIndicator
      project={projectShell.project}
      onOpenProjectViewer={projectShell.openProjectViewer}
      onRequestSelector={projectShell.requestProjectSelector}
    />
  ) : null;

  const canvas = (
    <>
      <header className="pulso-app-header">
        <div className="pulso-nav-cluster" aria-label="Navegación principal">
          <Brand />
          <ModuleSwitcher />
        </div>
        <div className="pulso-app-header-spacer" />
        <div className="pulso-app-header-actions">
          {/* Lo generado en la sesión (ADR 0133, fase 4): aparece con la primera generación. */}
          {/* En Procesamiento la bandeja baja a su banda, como en el prototipo. */}
          {!showFases && <BandejaEntregables />}
          {projectIndicator}
          <SessionErrorChip />
        </div>
      </header>
      {/* Banda única de la familia Procesamiento. Sus secciones son rutas
          hermanas y comparten esta barra; las páginas publican su contexto en la
          ranura en vez de dibujar una segunda banda debajo. */}
      {showFases && (
        <ModuleCommandBar
          modulo="procesamiento"
          className="pulso-processing-phase-row"
          ariaLabel="Chrome de procesamiento"
          contexto={
            <>
              <ChromeSlotHost zona="contexto" />
              {/* Con el informe consolidado de Gráficos la cifra de una base no aplica. */}
              <CasosQueCuentanEnBanda visible={reportScope === "active"} />
              <CodigosSinAplicarEnBanda marcas={marcas} />
            </>
          }
          secciones={<ProcessingPhaseDock items={items} marcas={marcas} />}
          herramientas={
            <>
              <VisorBases visible={showFases} reportScope={reportScope} />
              <ChromeSlotHost zona="acciones" />
              <EstadoDelEstudioEnBanda />
              <BandejaEntregables />
            </>
          }
        />
      )}
      <main
        className={[
          "pulso-main",
          `pulso-main--${policy}`,
          isHome ? "pulso-main--home" : "",
          isProcessing ? "pulso-main--processing" : "",
        ].filter(Boolean).join(" ")}
        style={activeModule ? moduleChromeVars(activeModule) : undefined}
        data-route-policy={policy}
      >
        <div className="pulso-main-inner">
          {/* Procesamiento cambia su sección por su propia vista; el resto de los módulos
              recibe una banda encima que no desmonta la vista (cambios en pantalla). */}
          {!isProcessing && <AvisoSinMotor />}
          <div
            key={routeMotionKey}
            className="pulso-route-surface"
            data-route-motion={routeMotion}
          >
            <ModuleWarmupBoundary>
              <Suspense fallback={<RouteLoadingFallback />}>
                {/* Con el motor caído, Procesamiento dice la causa una vez en lugar de un error por pestaña. */}
                {isProcessing ? <GuardaDelMotor><Outlet /></GuardaDelMotor> : <Outlet />}
              </Suspense>
            </ModuleWarmupBoundary>
          </div>
        </div>
      </main>
    </>
  );

  return (
    <ModuleNavigationRuntimeProvider>
      {/* Envuelve el shell completo, no solo la banda: las páginas viven en el
          <Outlet/> y publican su contexto en la ranura desde ahí. */}
      <ModuleChromeSlotsProvider>
        <div className="pulso-shell">{canvas}</div>
      </ModuleChromeSlotsProvider>
      <ModulePickerHost />
      <ConfiguracionHost />
      <FichaDelEstudioHost />
      {/* Correo > Seguimiento: "Quién respondió" antes de cada envío programado, desde cualquier módulo. */}
      <AntesDeCadaEnvioHost />
      <PaletaDeComandosHost />
      <AvisosDeTareas />
      {/* Los portales (diálogos, sideovers, popovers) viven fuera del frame del
          módulo: heredan su acento desde lo que esto publica en <body>. */}
      <TonoDePortales modulo={activeModule} />
      {/* Host único del deck de toasts (ADR 0047). Sin Provider: quien emite
          importa `toast` de components/toasterStore. */}
      <Toaster />
      {/* El contenido que reemplaza a una espera entra con un fundido breve (llegadaDeDatos.ts). */}
      <ObservadorDeLlegadas />
    </ModuleNavigationRuntimeProvider>
  );
}
