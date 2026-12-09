import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PARAMS_DIRECCION } from "../../lib/navegacion/direccion";
import { toast } from "../../components/toasterStore";
import { pestanaPedidaNoDisponible } from "./pestanaNoDisponible";
import {
  BarChart2,
  Database,
  FileSpreadsheet,
} from "lucide-react";
import { apiAnaliticaPreparar } from "../../api/client";
import { useSession } from "../../lib/SessionContext";
import { Alert } from "../../components/Alert";
import { LoadingBlock } from "../../components/States";
import { PageFrame } from "../../components/PageFrame";
import { ChromeSlotPortal } from "../../app/ModuleChromeSlots";
import { ChromeBaseSelector } from "../../components/ChromeBaseSelector";
import { AdaptiveSplitView } from "../../components/AdaptiveSplitView";
import { ContextTabRail } from "../../components/ContextTabRail";
import {
  PROCESAMIENTO_PESTANAS,
  pestanasAnaliticaDisponibles,
  type AnaliticaTabId,
} from "../../lib/navegacion/catalogos/procesamiento";
import { useAnaliticaAutosave } from "./useAnaliticaAutosave";
import { AnaliticaHeader } from "./AnaliticaHeader";
import { FrecuenciasPane } from "./panes/FrecuenciasPane";
import { CrucesPane } from "./panes/CrucesPane";
import { OrdenCategoriasPane } from "./panes/OrdenCategoriasPane";
import { DataReviewPane } from "./panes/DataReviewPane";
import { MultibaseTablasPane } from "./panes/MultibaseTablasPane";
import { PanelBasePane } from "./panes/PanelBasePane";
import { PonderacionPane } from "./panes/PonderacionPane";
import { ComparativosPane } from "./panes/ComparativosPane";
import { comparativosDisponibles } from "./panes/comparativosModel";
import { PestanaEntrega } from "./entrega/PestanaEntrega";
import { PestanaIndicadores } from "./indicadores/PestanaIndicadores";
import { pestanaPedidaAnalitica, PESTANA_ANALITICA_POR_DEFECTO } from "./pestanaAnalitica";
import { ProcessingPrereqGate } from "../procesamiento/ProcessingPrereqGate";
import { ProcessingReleasePanel } from "./ProcessingReleasePanel";
import { PanelVariablesExcluidas } from "./PanelVariablesExcluidas";
import { PanelUniverso } from "./PanelUniverso";
import { useAnaliticaStore } from "./store";
import { CabeceraDeAnalitica } from "./cabecera/CabeceraDeAnalitica";
import { cabeceraPropia } from "./cabecera/cabeceraDeLaPestana";
import "./analitica-v2.css";
import { nBasesPrincipalesDeEstado } from "../../lib/tablasDependientes";

// Revisión de data primero; enumeradores vive en Monitoreo.
type Reporte = AnaliticaTabId;
type ReporteMeta = typeof PROCESAMIENTO_PESTANAS.analitica[number];
const REPORTES = PROCESAMIENTO_PESTANAS.analitica;

export default function AnaliticaPage() {
  const { state, refresh } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  useAnaliticaAutosave();
  // La config de Analítica (exclusiones, etiquetas, secciones) llega por su
  // propio GET. Hasta entonces el store tiene los defaults: una pestaña que
  // pintara con ellos publicaría cifras falsas (U6: «Excluidas 0» durante la
  // espera, con la readiness ya en verde).
  const configHidratada = useAnaliticaStore((s) => s.hydrated);

  const prepOk = !!state?.analitica_prep_ok;
  // **Los prerequisitos son insumos UTILIZABLES, no archivos subidos.**
  //
  // Miraba `xlsform && data`, que valen `true` en cuanto hay ficheros en la
  // sesion, aunque nadie los haya parseado. Medido el 2026-08-23 sobre un
  // proyecto con los dos archivos y ningun paso corrido —`instrumento_parsed`
  // y `data_previewed` en `false`—: la compuerta «Carga los insumos del
  // estudio» NO se mostraba, Analitica lanzaba la preparacion igual y esta
  // fallaba con «faltan 119 de 119 variables esperadas».
  //
  // Tres superficies contando lo mismo de tres formas: Carga decia «Pendiente ·
  // Aun no hay datos», Analitica un error de 119 variables, y el estado
  // `data: true`. Las tres eran ciertas y ninguna se entendia junto a las
  // otras.
  //
  // `prepOk` sigue mandando: un proyecto que YA preparo no vuelve a la
  // compuerta porque sus flags de paso intermedio esten en otro sitio.
  const prereqOk = prepOk
    || (!!state?.instrumento_parsed && !!state?.data_previewed);
  const independentSiblings = state?.estudio_processing_mode === "independent_siblings";
  const reportes = pestanasAnaliticaDisponibles({
    multibaseDisponible: Boolean(state?.analitica_multibase_available),
    basesHermanasIndependientes: independentSiblings,
    comparativosDisponibles: comparativosDisponibles(nBasesPrincipalesDeEstado(state)),
  });

  // Preparar auto-on-mount. Antes era un paso manual; ahora se ejecuta
  // silenciosamente al entrar por primera vez si hay prereqs. El banner
  // de fuente en AnaliticaHeader muestra el resultado.
  const [prepBusy, setPrepBusy] = useState(false);
  const [prepError, setPrepError] = useState("");
  useEffect(() => {
    if (!prereqOk || prepOk || prepBusy) return;
    let cancelled = false;
    (async () => {
      setPrepBusy(true);
      setPrepError("");
      try {
        await apiAnaliticaPreparar();
        if (!cancelled) await refresh();
      } catch (e) {
        if (!cancelled) setPrepError((e as Error).message);
      } finally {
        if (!cancelled) setPrepBusy(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prereqOk, prepOk]);

  // Pestaña activa de la sección Analítica (cada reporte es una pestaña).
  // `?reporte=` y las claves retiradas por el ADR 0144 (`base_final`, `bases`,
  // `codebook`, `ficha`) se leen como alias en `pestanaAnalitica.ts`: abren
  // Entrega con su entregable y la dirección se corrige a la canónica.
  const pedido = pestanaPedidaAnalitica(location.search);
  const raw = pedido.pestana;
  const active: Reporte = (reportes.find((r) => r.key === raw)?.key) ?? PESTANA_ANALITICA_POR_DEFECTO;
  useEffect(() => {
    if (!pedido.foco && !pedido.renombrada) return;
    const sp = new URLSearchParams(location.search);
    sp.delete("reporte");
    if (pedido.foco) {
      sp.set(PARAMS_DIRECCION.pestana, "entrega");
      sp.set(PARAMS_DIRECCION.foco, pedido.foco);
    } else if (pedido.pestana) {
      sp.set(PARAMS_DIRECCION.pestana, pedido.pestana);
    }
    navigate({ pathname: location.pathname, search: `?${sp}` }, { replace: true });
  }, [pedido.foco, pedido.renombrada, pedido.pestana, location.pathname, location.search, navigate]);
  const activeMeta = reportes.find((r) => r.key === active) ?? reportes[0] ?? REPORTES[0];
  // Frecuencias, Cruces y Ponderación dibujan su propia cabecera, con sus cifras
  // y su acción (prototipo del rediseño): la página no pinta la suya y les pasa
  // la pestaña y la barra de fuente, que va a sus ajustes.
  // Variables, Categorías, Entrega, Indicadores y Comparativos también dibujan la suya
  // (prototipo "Analítica, Variables", "Categorías" y "Entrega").
  const propia = cabeceraPropia(activeMeta.key) || activeMeta.key === "datos" || activeMeta.key === "entrega" || activeMeta.key === "orden" || activeMeta.key === "indicadores" || activeMeta.key === "comparativos";
  const fuente = <AnaliticaHeader prepBusy={prepBusy} prepError={prepError} variant="panel" />;
  const encabezado = {
    titulo: activeMeta.label,
    icono: activeMeta.icon,
    pestanaN: reportes.findIndex((r) => r.key === activeMeta.key) + 1 || undefined,
    pestanaDe: reportes.length,
  };

  // Una dirección que pide una pestaña que este estudio no ofrece (p. ej.
  // Multibase con una sola base) no aterriza muda en Datos: se corrige la URL
  // y se dice por qué (L10).
  const noDisponible = state != null ? pestanaPedidaNoDisponible(raw, REPORTES, reportes) : null;
  useEffect(() => {
    if (!noDisponible) return;
    const params = new URLSearchParams(location.search);
    params.delete(PARAMS_DIRECCION.pestana);
    params.delete("reporte");
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : "" }, { replace: true });
    toast.info(`"${noDisponible.label}" no está en este estudio`, {
      detalle: "Se ofrece cuando el estudio tiene varias bases. Te dejamos en Variables.",
    });
  }, [noDisponible, location.pathname, location.search, navigate]);

  // Readiness del QA visual a nivel de sección. Analítica solo la declaraba en
  // una pestaña suelta (Orden de categorías), así que cualquier proyecto que
  // aterrizara aquí sin esa pestaña dejaba la ruta sin marca y el recorrido de
  // la matriz se cortaba con "sin-marca-de-readiness".
  // La marca se omite a propósito mientras corre la preparación automática —el
  // único tramo en que la sección todavía se está resolviendo— y se publica en
  // los tres estados terminales, incluido el vacío: una sección sin datos
  // también terminó de cargar (C3 del Contrato de Superficie).
  //
  // U6: tampoco hay marca mientras la config de Analítica no llega —el Libro de
  // códigos salía «listo» con el conteo de excluidas del default vacío—, ni
  // mientras el estado de la sesión no llega: sin él `prereqOk` vale false y la
  // sección se declaraba «vacía» con el proyecto cargado (medido en el QA de U5).
  const sesionLeida = state != null;
  const auditReady = !sesionLeida
    ? undefined
    : !prereqOk
    ? "analitica-vacio"
    : prepBusy
      ? undefined
      : !prepOk
        ? "analitica-preparacion"
        : !configHidratada
          ? undefined
          : activeMeta.readinessPropia
            ? undefined
            : `analitica-${active}`;

  function goReporte(next: Reporte) {
    const sp = new URLSearchParams(location.search);
    sp.delete("reporte");
    // El foco y el panel son de la pestaña que se deja.
    sp.delete(PARAMS_DIRECCION.foco);
    sp.delete(PARAMS_DIRECCION.panel);
    if (next === PESTANA_ANALITICA_POR_DEFECTO) sp.delete(PARAMS_DIRECCION.pestana);
    else sp.set(PARAMS_DIRECCION.pestana, next);
    navigate({ pathname: "/analitica", search: sp.toString() ? `?${sp}` : "" });
  }

  return (
    <PageFrame
      title="Fase 4 - Análisis y reportes"
      lead="Configura y genera los reportes estándar desde una sola mesa de trabajo."
      className="pulso-analitica-frame"
      density="compact"
      headerMode="sr-only"
      bodyMode="fill"
      layout="workbench"
      scrollOwner="panels"
      resetScrollKey={`${active}:${state?.active_base ?? ""}`}
      // El readiness NO se declara aquí a propósito: el shell se monta antes que
      // el panel activo, así que marcarlo en el PageFrame haría que la matriz
      // capturara la sección como lista mientras la pestaña todavía se resuelve.
      // Vive en el tabpanel, sobre la const `auditReady`, que además distingue
      // la pestaña activa y cede el turno a las que publican su propia marca.
      notices={sesionLeida && !prereqOk ? (
        <Alert kind="warn">
          Necesitas cargar el XLSForm y la base de datos en <strong>1. Carga</strong> antes de analizar.
        </Alert>
      ) : undefined}
    >
      {/* Selector de base en la banda del shell. Todas las secciones de
          Procesamiento lo llevan menos Carga, que en su lugar tiene el control de
          multibase porque es donde se dan de alta. */}
      <ChromeSlotPortal zona="contexto">
        <ChromeBaseSelector />
      </ChromeSlotPortal>

      <AdaptiveSplitView
        ariaLabel="Mesa de trabajo de analítica"
        railLabel="Pestañas de analítica"
        className={`pulso-analitica-shell pulso-context-tab-layout${!prereqOk ? " is-empty" : ""}`}
        rail={(
          <AnaliticaSidebar
            active={active}
            onChange={goReporte}
            disabled={!prereqOk || prepBusy || !prepOk}
            reportes={reportes}
          />
        )}
      >
        <main
          id="analitica-panel"
          className="pulso-analitica-content pulso-content-area"
          role="tabpanel"
          aria-labelledby={`analitica-tab-${active}`}
          data-audit-ready={auditReady}
          data-cabecera-propia={propia && prereqOk ? "" : undefined}
        >
          {/* Las cargas publican su marca en falso: mientras se leen el
              proyecto, la preparación o la config, ninguna otra marca da la vista por lista. */}
          {!sesionLeida ? (
            <div data-audit-ready="false"><LoadingBlock label="Leyendo el proyecto" /></div>
          ) : !prereqOk ? (
            <ProcessingPrereqGate
              eyebrow="Antes de analizar"
              title="Carga los insumos del estudio"
              copy="Analítica necesita el instrumento y la base para preparar tablas, frecuencias, cruces y libros de códigos."
              ctaLabel="Ir a Carga"
              note="La preparación se ejecuta automáticamente al entrar."
              steps={[
                {
                  label: "Formulario",
                  detail: "Estructura, etiquetas y tipos de pregunta.",
                  Icon: FileSpreadsheet,
                },
                {
                  label: "Base de datos",
                  detail: "Respuestas listas para lectura y tabulación.",
                  Icon: Database,
                },
                {
                  label: "Reportes",
                  detail: "Después se habilitan tablas, cruces y frecuencias.",
                  Icon: BarChart2,
                },
              ]}
            />
          ) : (
            <>
              {/* Las pestañas que no dibujan la suya llevan la cabecera común del kit
                  (plan 4.7): antetítulo "Analítica", título y la barra de fuente;
                  debajo, los casos que cuentan. */}
              {propia ? null : (
                <CabeceraDeAnalitica titulo={activeMeta.label} icono={activeMeta.icon} fuente={fuente} />
              )}

              {independentSiblings ? <ProcessingReleasePanel activeBase={state?.active_base} /> : null}

              <div className="pulso-analitica-panel-body">
                {/* La primera carga de la sección, con el panel todavía vacío, va centrada como en Validación;
                    la carga en línea queda para un bloque dentro de una vista ya pintada. La marca `false` retiene
                    la readiness. */}
                {prepBusy ? (
                  <div data-audit-ready="false"><LoadingBlock label="Preparando datos" /></div>
                ) : prepOk && !configHidratada ? (
                  <div data-audit-ready="false"><LoadingBlock label="Cargando la configuración de Analítica" /></div>
                ) : prepOk ? (
                  <>
                    {active === "datos"        && <DataReviewPane fuente={fuente} />}
                    {active === "ponderacion"  && <PonderacionPane datos={fuente} />}
                    {active === "frecuencias"  && <FrecuenciasPane encabezado={encabezado} datos={fuente} />}
                    {active === "multibase"    && <MultibaseTablasPane />}
                    {active === "comparativos" && <ComparativosPane />}
                    {active === "panel"        && <PanelBasePane />}
                    {active === "entrega"      && <PestanaEntrega fuente={fuente} />}
                    {active === "cruces"       && <CrucesPane encabezado={encabezado} datos={fuente} />}
                    {active === "orden"        && <OrdenCategoriasPane />}
                    {active === "indicadores"  && <PestanaIndicadores />}
                  </>
                ) : (
                  /* **«Aún no terminó» y «falló» no son el mismo estado, y el
                      dato para distinguirlos ya estaba aquí.**

                      El aviso decía las dos cosas a la vez —«aún no terminó o
                      falló»— y remataba con «Recarga la página», que es lo que
                      se hace cuando no se sabe qué pasa. `prepError` vive en
                      este mismo componente desde siempre y lo usa el header de
                      al lado; el aviso lo ignoraba.

                      Con error, se dice cuál y qué hacer. Sin error, la
                      preparación simplemente no ha corrido todavía: eso no
                      necesita que nadie recargue nada. */
                  prepError ? (
                    <Alert kind="error">
                      La preparación automática de datos falló: {prepError}. Vuelve a entrar a
                      Analítica para reintentarla; si se repite, revisa la base en Carga.
                    </Alert>
                  ) : (
                    <Alert kind="warn">
                      La preparación automática de datos todavía no ha corrido. Se lanza sola al
                      entrar a Analítica y sus resultados aparecen aquí.
                    </Alert>
                  )
                )}
              </div>
            </>
          )}
        </main>
      </AdaptiveSplitView>
      {/* Panel direccionable `?panel=excluidas`: vive a nivel de página para
          abrirse desde cualquier pestaña y desde un enlace de Carga. */}
      {prereqOk && prepOk ? <PanelVariablesExcluidas /> : null}
      {prereqOk && prepOk ? <PanelUniverso /> : null}
    </PageFrame>
  );
}

function AnaliticaSidebar({
  active,
  onChange,
  disabled,
  reportes,
}: {
  active: Reporte;
  onChange: (reporte: Reporte) => void;
  disabled: boolean;
  reportes: ReporteMeta[];
}) {
  return (
    <ContextTabRail
      ariaLabel="Pestañas de analítica"
      activeKey={active}
      items={reportes}
      panelId="analitica-panel"
      tabId={(key) => `analitica-tab-${key}`}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
