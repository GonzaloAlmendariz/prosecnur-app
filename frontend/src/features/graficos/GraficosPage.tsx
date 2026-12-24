import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  apiGraficosPpt,
  apiGraficosPptConsolidado,
  apiGraficosConsolidadoPreflight,
  apiGraficosWord,
  apiGraficosValidar,
  type GraficosConsolidadoPreflight,
} from "../../api/client";
import type { EdicionInforme } from "../../api/graficosDatosInforme";
import { useSession } from "../../lib/SessionContext";
import { Alert } from "../../components/Alert";
import { panelAbiertoEn, usePanelDireccionable } from "../../lib/navegacion/paneles";
import { conNivel, normalizarToken } from "../../lib/navegacion/direccion";
import { PANEL_ATAJOS_GRAFICOS, PANEL_AVISOS_INFORME, PANEL_PLAN_PORTATIL, PANEL_SECCIONES_JSON } from "./panelesGraficos";
import { useAvisosExportacion } from "./avisosExportacion/avisosExportacionStore";
import { usePlanValidator } from "./usePlanValidator";
import { useBandejaEntregables } from "../../components/entregables/bandejaStore";
import { omitidaPorFallo, omitidasPorValidador, planSinOmitidas, renumerarAvisos, type LaminaOmitida } from "./salida/omisionExportacion";
import { motivoSinExportar } from "./exportarInformeRegla";
import { rotuloIrALamina } from "./avisosExportacion/avisosExportacionModel";
import { LoadingBlock } from "../../components/States";
import { ProcessingPrereqGate, VacioSinInsumos } from "../procesamiento/ProcessingPrereqGate";
import { graficosBodyLoadingLabel, graficosBodyState } from "./graficosBodyState";
import { fijarAvisosSiembraCompartido } from "./useDeclaracionAplicada";
import { PulsoButton } from "../../components/PulsoButton";
import { useGeneracion } from "../../components/entregables/useGeneracion";
import { PageFrame } from "../../components/PageFrame";
import { ChromeSlotPortal } from "../../app/ModuleChromeSlots";
import { ChromeBaseSelector } from "../../components/ChromeBaseSelector";
import { usePlanStore, type GraficosConfig } from "./store";
import { useGraficosAutosave } from "./useGraficosAutosave";
import { useGraficosShortcuts } from "./useGraficosShortcuts";
import { useDeshacerPorCampo } from "./useDeshacerPorCampo";
import { ShortcutsModal } from "./ShortcutsModal";
import {
  avisosDelResultado, describirFalloDeInforme, ErrorDeInforme, formatoDeExportacion, tituloDeExportacion,
  type FormatoInforme,
} from "./exportacionInforme";
import { useShortcutsV2 } from "./v2/shortcuts/useShortcutsV2";
import { buildGraficosConfigFromStore } from "./configSnapshot";
import { GraficosReportScopeProvider, parseGraficosReportScope } from "./reportScope";
import { shouldSeedSharedPlan } from "./sharedPlanSeed";
import {
  sharedReportPendingRequirements,
  type SharedReportPreflightStatus,
} from "./multibaseReportMenuModel";
import { GraficosLibrariesHost } from "./GraficosLibrariesHost";
import { AdaptiveSplitView } from "../../components/AdaptiveSplitView";
import { ContextTabRail } from "../../components/ContextTabRail";
import { LaminasWorkbench } from "./laminas/LaminasWorkbench";
import { BarraLaminas } from "./laminas/BarraLaminas";
import { lazyWithReload } from "../../lib/lazyWithReload";
// Estilos de piezas que siguen vivas (selector de variables, campos del registro, colores…) y que vivían con el editor
// anterior: al retirarlo (d5aa22564) dejaron de cargarse. Se cargan aquí, como cuando el editor estaba montado.
import "./v2/styles/editor-v2.css";
import "./graficosPestanas.css";
import "./filasPlanas.css";
import { searchConVistaEstructura } from "./laminas/vistaEstructura";
import { RUTA_ICONOS_PROPIOS, focoDeAliasGraficos, resolverPestanaGraficos, PESTANAS_GRAFICOS, type GraficosTabId } from "./pestanaGraficos";
import { useSeccion } from "../../lib/navegacion/useDireccion";
import { CargaDeModulo } from "../../components/CargaDeModulo";
const PestanaInforme = lazyWithReload(() => import("./informe/PestanaInforme"), "graficos-informe");
const PestanaEstilo = lazyWithReload(() => import("./estilo/PestanaEstilo"), "graficos-estilo");
const PestanaSalida = lazyWithReload(() => import("./salida/PestanaSalida"), "graficos-salida");

export default function GraficosPage() {
  const location = useLocation();
  const direccion = useSeccion("procesamiento");
  const reportScope = parseGraficosReportScope(location.search);
  // F6: "Láminas" es la pestaña por defecto; el editor de siempre queda en "Editor anterior" mientras F6 se completa.
  const pestana = resolverPestanaGraficos(direccion.pestana);
  const { irA } = direccion;
  const irPestana = useCallback((key: GraficosTabId) => irA("pestana", key), [irA]);
  const navigate = useNavigate();
  // GI1: un enlace guardado con una clave vieja (`word`, `reglas`, `plantillas`, `vista-general`…) se lee como alias y la
  // dirección se reescribe una vez a la canónica, con la parte que le corresponde si no trae `foco`. El panel "Avisos del
  // informe" se juntó con la revisión previa de Salida (H20): `panel=avisos` abre esa parte.
  const pedida = direccion.pestana;
  const focoPedido = direccion.foco;
  const avisosPedidos = panelAbiertoEn(location.search, PANEL_AVISOS_INFORME);
  // El plan portátil y las secciones JSON dejaron sus diálogos: son la parte "Llevar el informe" de Informe.
  const llevarPedido = panelAbiertoEn(location.search, PANEL_PLAN_PORTATIL) || panelAbiertoEn(location.search, PANEL_SECCIONES_JSON);
  useEffect(() => {
    let siguiente = location.search;
    if (avisosPedidos) {
      siguiente = conNivel(conNivel(conNivel(siguiente, "panel", null), "pestana", "salida"), "foco", "revision");
    } else if (llevarPedido) {
      siguiente = conNivel(conNivel(conNivel(siguiente, "panel", null), "pestana", "informe"), "foco", "llevar");
    } else if (pedida && normalizarToken(pedida) !== normalizarToken(pestana)) {
      siguiente = normalizarToken(pedida) === normalizarToken("vista-general")
        ? searchConVistaEstructura(siguiente, "mosaico")
        : conNivel(siguiente, "pestana", pestana);
      const foco = focoDeAliasGraficos(pedida);
      if (foco && !focoPedido) siguiente = conNivel(siguiente, "foco", foco);
    }
    if (siguiente !== location.search) navigate({ pathname: location.pathname, search: siguiente }, { replace: true });
  }, [avisosPedidos, llevarPedido, pedida, focoPedido, pestana, location.pathname, location.search, navigate]);
  const isSharedReport = reportScope === "consolidated";
  const { state, refresh } = useSession();
  const plan = usePlanStore((s) => s.plan);
  const presets = usePlanStore((s) => s.presets);
  const wPresets = usePlanStore((s) => s.wPresets);
  const hydrated = usePlanStore((s) => s.hydrated);
  const hydrationRetrying = usePlanStore((s) => s.hydrationRetrying);

  // Autosave: hidrata al montar + guarda debounced 2s en cada cambio.
  const { saveConsolidatedNow, consolidatedDraftRevision, seedConsolidatedPlan } =
    useGraficosAutosave(reportScope);
  const dirty = usePlanStore((s) => s.dirty);
  // Atajos: Cmd/Ctrl+Z (undo), +Shift+Z (redo), +D (duplicar), ? (ayuda).
  const panelAtajos = usePanelDireccionable(PANEL_ATAJOS_GRAFICOS);
  useGraficosShortcuts({ onOpenHelp: panelAtajos.abrir });
  // H10: deshacer va por campo, no por letra.
  useDeshacerPorCampo();
  // Atajos V2: J/K (nav), / (búsqueda), V/T (modo), 1-4 (tabs)
  useShortcutsV2();

  const [warns, setWarns] = useState<string[]>([]);
  const select = usePlanStore((s) => s.select);
  // Avisos del motor tras el último export. Se limpian al empezar otro.
  const [avisosDelMotor, setAvisosDelMotor] = useState<string[]>([]);
  // Los avisos se leen en Salida › Revisión previa; la cabecera dice cuántos hay por revisar.
  const ponerMotor = useAvisosExportacion((st) => st.ponerMotor);
  const ponerPrevios = useAvisosExportacion((st) => st.ponerPrevios);
  const ponerUltima = useAvisosExportacion((st) => st.ponerUltima);
  const validator = usePlanValidator();
  useEffect(() => { ponerMotor(avisosDelMotor); }, [avisosDelMotor, ponerMotor]);
  useEffect(() => { ponerPrevios(warns); }, [warns, ponerPrevios]);
  // La exportación (validar, lanzar el job, seguirlo y entregar el archivo) va en el kit de entregables: su
  // contenedor cuelga del botón "Exportar" (ADR 0133, fase 4). Si un fallo nombra la lámina que lo provocó, el
  // contenedor ofrece ir a ella.
  const [laminaConError, setLaminaConError] = useState<{ id: string; label: string } | null>(null);
  const [faltaIcono, setFaltaIcono] = useState(false);
  // El plan que se mandó al motor (sin las omitidas): con él se lee qué lámina nombra un fallo.
  const planExportado = useRef<GraficosConfig["plan"] | null>(null);
  const falloDeLamina = useRef<{ id: string; causa: string } | null>(null);
  const exportacion = useGeneracion({
    titulo: "Informe",
    modulo: "Procesamiento",
    articulo: "el",
    describirError: (e) => {
      const fallo = describirFalloDeInforme(e, planExportado.current ?? usePlanStore.getState().plan);
      setLaminaConError(fallo.lamina);
      setFaltaIcono(fallo.faltaIcono);
      falloDeLamina.current = fallo.lamina ? { id: fallo.lamina.id, causa: fallo.legible.causa } : null;
      return fallo.legible;
    },
  });
  const cerrarExportacion = exportacion.cerrar;
  const [sharedPreflight, setSharedPreflight] = useState<GraficosConsolidadoPreflight | null>(null);
  const [sharedPreflightStatus, setSharedPreflightStatus] = useState<SharedReportPreflightStatus>("idle");
  const [sharedPreflightError, setSharedPreflightError] = useState("");
  const seededRef = useRef(false);
  const [seededSlideCount, setSeededSlideCount] = useState(0);

  const prepOk = !!state?.analitica_prep_ok;
  // La precedencia vive en `graficosBodyState`, no aquí: el estado "todavía no
  // hidrató" es inalcanzable desde el navegador una vez hidratado, así que la
  // decisión se prueba como función pura.
  const bodyState = graficosBodyState({ hydrated, hydrationRetrying, isSharedReport, prepOk });
  const sharedReady = sharedPreflightStatus === "ready" && sharedPreflight?.ready === true;
  const canExport = (isSharedReport ? sharedReady : prepOk) && plan.slides.length > 0 && hydrated;
  const pendingSharedRequirements = sharedReportPendingRequirements(sharedPreflight);

  const loadSharedPreflight = useCallback(async () => {
    setSharedPreflightStatus("loading");
    setSharedPreflightError("");
    try {
      // includePlan: el editor siembra sus diapositivas con este mismo plan, así el
      // conteo que promete el menú del conjunto y lo que aparece en el lienzo
      // salen del único cálculo que ya se paga aquí.
      const result = await apiGraficosConsolidadoPreflight({ includePlan: true });
      setSharedPreflight(result);
      setSharedPreflightStatus(result.ready ? "ready" : "blocked");
      return result;
    } catch (cause) {
      setSharedPreflight(null);
      setSharedPreflightStatus("error");
      setSharedPreflightError(cause instanceof Error ? cause.message : "No se pudo comprobar el informe compartido.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isSharedReport) return;
    void loadSharedPreflight();
    const reload = () => { void loadSharedPreflight(); };
    window.addEventListener("pulso:session-changed", reload);
    return () => window.removeEventListener("pulso:session-changed", reload);
  }, [isSharedReport, loadSharedPreflight, state?.session_id]);
  // Siembra del informe compartido: si el borrador nunca se guardó y el plan
  // está vacío, el lienzo aterriza con las diapositivas que el preflight propuso en
  // vez del estado "Sin láminas aún" que contradecía al menú del conjunto.
  useEffect(() => {
    const suggested = sharedPreflight?.plan;
    const suggestedSlides = Array.isArray(suggested?.slides) ? suggested.slides : [];
    if (!shouldSeedSharedPlan({
      scope: reportScope,
      hydrated,
      dirty,
      draftRevision: consolidatedDraftRevision,
      currentSlideCount: plan.slides.length,
      suggestedSlideCount: suggestedSlides.length,
      alreadySeeded: seededRef.current,
    })) return;
    seededRef.current = true;
    seedConsolidatedPlan(suggested as GraficosConfig["plan"]);
    setSeededSlideCount(suggestedSlides.length);
  }, [
    consolidatedDraftRevision, dirty, hydrated, plan.slides.length,
    reportScope, seedConsolidatedPlan, sharedPreflight,
  ]);

  // Los avisos de la siembra (sin matriz, bases excluidas…) van a "Avisos del informe" de Láminas; fuera del compartido
  // no hay siembra que avisar.
  useEffect(() => {
    fijarAvisosSiembraCompartido(isSharedReport ? sharedPreflight?.equivalencias?.avisos ?? [] : []);
  }, [isSharedReport, sharedPreflight]);

  // Una sesión nueva estrena su propio borrador: la semilla vuelve a estar
  // disponible.
  useEffect(() => {
    seededRef.current = false;
    setSeededSlideCount(0);
  }, [state?.session_id, reportScope]);

  // La última exportación es del informe que se exportó: otro proyecto, alcance o base no la hereda.
  const claveInforme = `${state?.session_id ?? ""}|${reportScope}|${state?.active_base ?? ""}`;
  const ultimaDe = useAvisosExportacion((st) => st.ultima?.informe ?? null);
  useEffect(() => {
    if (ultimaDe !== null && ultimaDe !== claveInforme) ponerUltima(null);
  }, [ultimaDe, claveInforme, ponerUltima]);

  useEffect(() => {
    function onActiveBaseChanged() {
      cerrarExportacion();
      setLaminaConError(null);
      setWarns([]);
      ponerUltima(null);
    }
    window.addEventListener("pulso:active-base-changed", onActiveBaseChanged);
    return () => window.removeEventListener("pulso:active-base-changed", onActiveBaseChanged);
  }, [reportScope, cerrarExportacion, ponerUltima]);

  // G14 (revamp aprobado el 2026-12-19): exportar no se detiene. Las láminas que el validador sabe que no se dibujan se
  // omiten antes de mandar el plan; si el motor igual falla en una lámina que nombra, se omite y se vuelve a intentar
  // (hasta dos veces). Al terminar, Salida dice qué salió y qué se omitió. El informe compartido exporta el borrador
  // guardado entero: ahí no se omite nada. Con `edicion` (G13) el motor filtra la base a esa edición.
  async function onExport(kind: FormatoInforme, edicion?: EdicionInforme) {
    if (isSharedReport && kind === "word") return;
    setWarns([]);
    setAvisosDelMotor([]);
    setLaminaConError(null);
    const completo = plan;
    const omitidas: LaminaOmitida[] = isSharedReport ? [] : omitidasPorValidador(completo.slides, validator.issues);
    for (let intento = 0; intento < 3; intento += 1) {
      const salida = planSinOmitidas(completo, omitidas);
      planExportado.current = salida;
      falloDeLamina.current = null;
      const antes = new Set(useBandejaEntregables.getState().entradas.map((e) => e.id));
      const r = await exportacion.ejecutar(async () => {
        if (isSharedReport) {
          const readiness = await loadSharedPreflight();
          if (!readiness?.ready) {
            throw new ErrorDeInforme({
              message: "El informe compartido todavía no está listo para exportarse.",
              hint: "Las láminas se pueden seguir configurando. Cada base se completa y aprueba en Analítica; luego se vuelve a comprobar.",
            });
          }
        }
        if (!salida.slides.length) {
          throw new ErrorDeInforme({
            message: "Ninguna lámina del informe se puede dibujar.",
            hint: "Cada una tiene su causa en Salida, en la revisión previa.",
          });
        }
        const v = await apiGraficosValidar(salida);
        // El validador numera "Lámina N" en el plan que se manda; la revisión previa lee el número del índice.
        setWarns(renumerarAvisos(v.warnings, salida.slides, completo.slides));
        if (!v.ok) throw new Error(v.errors.join("; "));
        const config = buildGraficosConfigFromStore();
        const sharedRevision = isSharedReport
          ? await saveConsolidatedNow(config)
          : null;
        return isSharedReport
          ? apiGraficosPptConsolidado(presets, sharedRevision ?? undefined)
          : kind === "ppt"
            ? apiGraficosPpt(salida, presets, wPresets, config, edicion?.id)
            : apiGraficosWord(salida, presets, wPresets, config, edicion?.id);
      }, { titulo: tituloDeExportacion(kind, isSharedReport, edicion?.rotulo), formato: formatoDeExportacion(kind) });
      if (r.ok) {
        // El motor toma decisiones automáticas al renderizar —achica la letra del eje cuando no cabe, apaga el Top 2 Box
        // en una escala de dos categorías— y las cuenta en `avisos`. Quien declaró 14 pt y vio 9,5 creía haberse
        // equivocado. Con omitidas, el número de lámina del archivo pasa a ser el del índice.
        setAvisosDelMotor(renumerarAvisos(avisosDelResultado(r.datos), salida.slides, completo.slides));
        ponerUltima({ formato: kind, laminas: salida.slides.length, omitidas: [...omitidas], informe: claveInforme });
        setLaminaConError(null);
        void refresh();
        return;
      }
      const fallo = falloDeLamina.current as { id: string; causa: string } | null;
      if (isSharedReport || !fallo || omitidas.some((o) => o.id === fallo.id)) return;
      const nueva = omitidaPorFallo(completo.slides, fallo.id, fallo.causa);
      // Sin más intentos el fallo queda a la vista, con su "Reintentar".
      if (!nueva || intento === 2) return;
      omitidas.push(nueva);
      // Se vuelve a intentar sin esa lámina: el fallo de este intento (y sólo ese: otra generación puede estar en curso)
      // no queda en la bandeja con un "Reintentar" que repetiría el plan que ya falló.
      const bandeja = useBandejaEntregables.getState();
      const formato = formatoDeExportacion(kind);
      for (const e of bandeja.entradas) {
        if (!antes.has(e.id) && e.estado.fase === "fallo" && e.estado.formato === formato) bandeja.quitar(e.id);
      }
    }
  }

  const pieDelFallo = faltaIcono ? (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="pulso-entregable-texto"
      onClick={() => {
        exportacion.cerrar();
        navigate(RUTA_ICONOS_PROPIOS);
      }}
    >
      Abrir Íconos propios
    </PulsoButton>
  ) : laminaConError ? (
    <PulsoButton
      variant="secondary"
      size="sm"
      className="pulso-entregable-texto"
      onClick={() => {
        select(laminaConError.id);
        exportacion.cerrar();
        setLaminaConError(null);
      }}
    >
      {rotuloIrALamina(laminaConError.label)}
    </PulsoButton>
  ) : undefined;

  return (
    <GraficosReportScopeProvider scope={reportScope}>
    <>
    <PageFrame
      title="Fase 5 - Reportes gráficos"
      lead={isSharedReport
        ? "Informe compartido editable con el catálogo de todas las fuentes."
        : "Editor bloque por bloque con autoguardado y exportación PPT/Word."}
      className="pulso-graficos-frame"
      headerMode="sr-only"
      bodyMode="fill"
      layout="workbench"
      scrollOwner="panels"
      auditReady={hydrated && (!isSharedReport || ["ready", "blocked"].includes(sharedPreflightStatus))
        ? isSharedReport ? "graficos-consolidado" : "graficos"
        : false}
      resetScrollKey={`${state?.active_base ?? ""}:${reportScope}`}
      toolbar={
        <>
          {isSharedReport && sharedPreflightStatus === "loading" && (
            <Alert kind="info">Comprobando las aprobaciones de todas las bases</Alert>
          )}

          {isSharedReport && seededSlideCount > 0 && !dirty && (
            <Alert kind="info">
              {seededSlideCount} láminas compuestas desde {sharedPreflight?.source_order.length ?? 0} bases
              aprobadas. Todavía no se guardan: quedan fijadas al editar o exportar.
            </Alert>
          )}

          {isSharedReport && sharedPreflightStatus === "blocked" && (
            <Alert kind="warn">
              <div className="pulso-graficos-shared-gate">
                <div>
                  <strong>Se puede diseñar el informe, pero todavía no exportarlo.</strong>
                  <span>
                    {pendingSharedRequirements.length
                      ? pendingSharedRequirements.map((item) => `${item.actor}: ${item.detail}`).join("; ")
                      : sharedPreflight?.blockers.map((blocker) => blocker.message).join("; ")}
                  </span>
                </div>
                <div className="pulso-graficos-shared-gate-actions">
                  <Link to="/analitica">Completar bases en Analítica</Link>
                  <button type="button" className="pulso-secondary" onClick={() => void loadSharedPreflight()}>
                    Volver a comprobar
                  </button>
                </div>
              </div>
            </Alert>
          )}

          {isSharedReport && sharedPreflightStatus === "error" && (
            <Alert kind="error">
              {sharedPreflightError || "No se pudo comprobar el informe compartido."}{" "}
              <button type="button" className="pulso-secondary" onClick={() => void loadSharedPreflight()}>
                Reintentar
              </button>
            </Alert>
          )}

          {/* Una sola barra, la de Láminas, también mientras carga: la barra del Editor anterior
              (`GraficosHeader`) ya no se monta. Con los datos sin preparar no hay informe que nombrar ni
              exportar ("0 láminas", "Cobertura 0/0"): la barra sale y queda el vacío de la sección (R18). */}
          {bodyState !== "prep-bloqueado" && <BarraLaminas
            pestana={pestana}
            onExportPpt={(edicion) => onExport("ppt", edicion)}
            onExportWord={(edicion) => onExport("word", edicion)}
            generacion={exportacion}
            pieDelFallo={pieDelFallo}
            canExport={canExport && bodyState === "editor"}
            isSharedReport={isSharedReport}
            prepBlocked={!isSharedReport && !prepOk}
          />}

        </>
      }
    >
      {/* Selector de base en la banda del shell. Todas las secciones de
          Procesamiento lo llevan menos Carga, que en su lugar tiene el control de
          multibase porque es donde se dan de alta.
          En el informe compartido no aparece: ese informe es de TODAS las bases a
          la vez, así que elegir una activa no significaría nada. */}
      {!isSharedReport && (
        <ChromeSlotPortal zona="contexto">
          <ChromeBaseSelector />
        </ChromeSlotPortal>
      )}

      {bodyState === "cargando" || bodyState === "reintentando" ? (
        <LoadingBlock label={graficosBodyLoadingLabel(bodyState)} />
      ) : bodyState === "editor" ? (
        <GraficosLibrariesHost>
          <AdaptiveSplitView
            ariaLabel="Mesa de trabajo de gráficos"
            railLabel="Pestañas de gráficos"
            className="pulso-graficos-pestanas pulso-context-tab-layout"
            rail={(
              <ContextTabRail
                ariaLabel="Pestañas de gráficos"
                activeKey={pestana}
                items={PESTANAS_GRAFICOS}
                panelId="graficos-panel"
                tabId={(key) => `graficos-tab-${key}`}
                onChange={irPestana}
              />
            )}
          >
            <div
              id="graficos-panel"
              className="pulso-graficos-pestana"
              role="tabpanel"
              aria-labelledby={`graficos-tab-${pestana}`}
            >
              {pestana === "informe"
                ? <Suspense fallback={<div data-audit-ready="false"><CargaDeModulo label="Cargando el informe" /></div>}><PestanaInforme /></Suspense>
                : pestana === "identidad"
                  ? <Suspense fallback={<div data-audit-ready="false"><CargaDeModulo label="Cargando el formato" /></div>}><PestanaEstilo /></Suspense>
                  : pestana === "salida"
                    ? (
                      <Suspense fallback={<div data-audit-ready="false"><CargaDeModulo label="Cargando la salida" /></div>}>
                        <PestanaSalida
                          onExportPpt={() => onExport("ppt")}
                          onExportWord={() => onExport("word")}
                          generacion={exportacion}
                          pieDelFallo={pieDelFallo}
                          isSharedReport={isSharedReport}
                          prepBlocked={!isSharedReport && !prepOk}
                          motivo={motivoSinExportar({ padrePermite: canExport, laminas: plan.slides.length, compartidoSinAprobar: isSharedReport && !sharedReady })}
                        />
                      </Suspense>
                    )
                    : <LaminasWorkbench />}
            </div>
          </AdaptiveSplitView>
        </GraficosLibrariesHost>
      ) : (
        state?.xlsform && state?.data ? (
          <ProcessingPrereqGate
            titulo="Falta preparar la base en Analítica"
            detalle="Gráficos lee las etiquetas, recodificaciones y cortes de la base que prepara Analítica."
            destino="analitica"
          />
        ) : (
          <VacioSinInsumos seccion="Gráficos" />
        )
      )}
    </PageFrame>

      {panelAtajos.abierto && <ShortcutsModal onClose={panelAtajos.cerrar} />}
    </>
    </GraficosReportScopeProvider>
  );
}

