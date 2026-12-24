import { esMetadato } from "./kit/tiposPregunta";
import { useElegidaTrasDeshacer } from "./state/useElegidaTrasDeshacer";
import { useFocoTrasDeshacer } from "./state/useFocoTrasDeshacer";
import { pedirFocoAlCrear, pedirFocoEnEstructura } from "./canvas/ficha/focoAlCrear";
import { ProveedorReglas } from "./kit";
import { alcanceDeLectura } from "./kit/alcanceLectura";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  ListChecks,
  Plus,
  X,
} from "lucide-react";
import { IconRedo, IconSearch, IconUndo } from "../../lib/icons";
import {
  apiEstudioProcessingSuggestions,
  apiUpload,
  apiXlsformEditorExport,
  apiXlsformEditorExportPdf,
  apiXlsformEditorExportWord,
  apiXlsformEditorImport,
  apiXlsformEditorImportMatrizPulso,
  isMatrizPulsoImport,
  apiXlsformEditorSmApplyLogic,
  apiXlsformEditorSmInterpretRule,
  apiXlsformEditorValidate,
  apiXlsformFormActivate,
  apiXlsformFormConfirmLogic,
  apiXlsformFormDelete,
  apiXlsformFormGet,
  apiXlsformFormPublishRevision,
  apiXlsformFormSave,
  apiXlsformFormsList,
  apiXlsformEditorImportInstrumentoEstudio,
  type InstrumentoDelEstudio,
  type LlaveDelCaso,
  normalizeXlsformFormSource,
  type ChoiceCodeMap,
  type Hallazgo,
  type SurveyMonkeyVisualLogicRule,
  type XlsformFormPublication,
  type XlsformFormSource,
} from "../../api/client";
import type { XlsformPaperExportOptions } from "../../api/xlsformEditor";
import { useExportacionImpresa, useExportacionXlsform } from "./entregas/useExportaciones";
import { apiLibroCodigos } from "../../api/formulariosIngesta";
import { useCerrarAlCambiarPestana } from "./entregas/useCerrarAlCambiarPestana";
import { conservarEnKobo, type CorreccionParaKobo } from "./opciones/conservarEnKobo";
import { avisoCodigoEnCitas, renombrarCodigoEnCitas } from "./opciones/renombrarCodigo";
import { useProjectShell } from "../project/ProjectShell";
import { ImportSurveyMonkeyDialog } from "./shell/ImportSurveyMonkeyDialog";
import { UbicarEncuestaDialog } from "./shell/UbicarEncuestaDialog";
import { UsoYKoboDialog } from "../formulariosConexion/UsoYKoboDialog";
import { direccionDeVuelta, moduloDeVuelta } from "./shell/formularioPorUsoDireccion";
import { useFormularioPorUso } from "./shell/useFormularioPorUso";
import { insertarUbicarEncuesta } from "./state/ubicarEncuesta";
import { MatrizPulsoDialog } from "./shell/MatrizPulsoDialog";
import { planMatrizPulsoForms } from "./shell/matrizPulso";
import { compileVisualLogicRules, RuleWizard, type ConfirmedRule } from "./shell/RuleWizard";
import {
  buildSurveyMonkeyLogicPack,
  importSurveyMonkeyLogicPack,
  type SurveyMonkeyLogicPackWarning,
} from "./shell/surveyMonkeyLogicPack";
import { HallazgosPanel } from "./shell/HallazgosPanel";
import { Panel } from "../../components/Panel";
import { PageFrame } from "../../components/PageFrame";
import { EmptyState, LoadingBlock } from "../../components/States";
import { ConfigIoButtons } from "../../components/ConfigIoButtons";
import { useSession } from "../../lib/SessionContext";
import { ESPERA_DE_GUARDADO_MS, reportarGuardado } from "../../lib/guardadoDeModulos";
import { registerPendingFlush } from "../../lib/pendingFlushRegistry";
import { editorFormIdFromSearch, editorRequestedFormExists, searchConFormId } from "./state/editorDeepLink";

// -----------------------------------------------------------------------------
// Tipos, parsing y helpers extraídos a submódulos durante el revamp Sub-PR 1.
// El comportamiento es idéntico al monolito previo; solo cambian los imports.
// -----------------------------------------------------------------------------
import type {
  AddMenuItem,
  BuilderDiagnostic,
  BuilderNode,
  BuilderSelection,
  BuilderStructure,
  XlsformEditorWorkbook,
} from "./types";
import { avisoDeIdiomas, cambiarIdiomaPrincipal } from "../../api/idiomasXlsform";
import { PAPER_COLUMNS } from "./types";
import {
  cloneWorkbook,
  createBlankWorkbook,
  deleteRow,
  ensureColumn,
  getCell,
  insertRecord,
  makeSheet,
  makeColumnName,
  replaceVarReferences,
  rowToRecord,
  setCell,
  SURVEY_COLUMNS_WITH_VAR_REFS,
  CHOICES_COLUMNS_WITH_VAR_REFS,
} from "./parsing/sheetUtils";
import { SheetsView } from "./sheets/SheetsView";
import { omitirSugerencia, revisarContenido } from "./contenido/reglasDeRedaccion";
import { crearManejadoresHojas } from "./state/manejadoresHojas";
import {
  buildType,
  cleanFilename,
  formatSource,
  formatSourceLong,
  parseType,
  slug,
} from "./parsing/parseType";
import {
  buildXlsformIndex,
  extractChoiceItems,
  getSiblingRows,
  parseBuilderStructure,
  previewKindLabel,
  resolveInsertionIndex,
  indiceParaSeccionNueva,
} from "./parsing/buildIndex";
import { conPendientes } from "./parsing/pendientes";
import { buildDiagnostics, expresionesLeidas, fusionarDiagnosticos } from "./parsing/diagnostics";
import { detectMatrixCandidates } from "./parsing/detectMatrixCandidates";
import { detectConsentQuestions } from "./parsing/detectConsentQuestions";
import {
  canRedoEditor,
  canUndoEditor,
  createInitialEditorState,
  editorReducer,
} from "./state/editorReducer";
import {
  clearSnapshot,
  clearSnapshotFromBackend,
  createPersistenceScheduler,
  scopeKey,
  guardarFormularioEnServidor,
  deleteForm,
  deriveFormName,
  getActiveForm,
  isFormLimitError,
  listForms,
  loadForm,
  loadSnapshot,
  MAX_FORMS,
  migrateLegacySingleForm,
  newFormId,
  reconcileSnapshotWithBackend,
  renameForm,
  saveForm,
  setActiveForm,
  syncFormToBackend,
  upsertLibraryEntry,
  type LibraryEntry,
  type PersistedSnapshot,
} from "./state/persistence";
import { FormsLibrary } from "./shell/FormsLibrary";
import {
  formSourceWithActorKey,
  instrumentActorOptions,
  type InstrumentActorOption,
} from "./shell/actorAssignmentModel";
import { useArchivoEnTraslado } from "../../lib/archivoEnTraslado";
import { BloqueErrorDelEditor, errorDeImportacion, type ErrorDelEditor } from "./shell/ErrorDelEditor";
import { ENLACE_CARGA_ARCHIVOS, instrumentActorLabel } from "./shell/formWorkflowView";
import { pdfDialogStorageKey } from "./shell/pdfExportPreference";
import { EditorPestanas } from "./shell/EditorPestanas";
import { usePestanaEditor } from "./shell/pestanaEditor";
import { PANEL_CATALOGOS, PANEL_IMPORTAR_SURVEYMONKEY, PANEL_LOGICA_SURVEYMONKEY } from "./shell/panelesEditor";
import { VistaCuestionario } from "./shell/VistaCuestionario";
import { deriveEditorHeaderStatus } from "./shell/editorHeaderStatus";
import { contextoResumen } from "./resumen/contextoResumen";
import { PestanaImpreso } from "./impreso/PestanaImpreso";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { FOCO_NUEVO_PARES, FOCO_PARES, FOCO_VINETAS, focoLista, focoRespaldo, focoVersiones, PestanaExperimentos } from "./pestanas/PestanaExperimentos";
import { paraPapel } from "./cuestionario/versionesEnPapel";
import { CONFIRMAR_FORMULARIO_NUEVO, seguirSiConfirma } from "./shell/confirmacionesDelEditor";
import { cabeceraDePestanaLista } from "./shell/cabeceraDePestanaLista";
import { itemAltaConjoint } from "./conjoint/altaConjoint";
import { leerConjoint } from "./conjoint/leerConjoint";
import { leerVinetas } from "./conjoint/leerVinetas";
import { leerVersiones } from "./conjoint/leerVersiones";
import { leerLista } from "./conjoint/leerLista";
import { leerRespaldo } from "./conjoint/leerRespaldo";
import { leerOrden } from "./conjoint/modeloOrden";
import { ToastDeck, useToastDeck } from "./shell/ToastDeck";
import { historialAlAbrir, recordarHistorial } from "./state/historialEntreModulos";
import { UsosEnModulosProvider } from "./usos/UsosEnModulos";
import { VersionNuevaDialog } from "./versiones/VersionNuevaDialog";
import { CompartidasProvider } from "./compartidas/Compartidas";
import { useVersionNueva, type ArchivoImportado } from "./versiones/useVersionNueva";
import { PegarPreguntasDialog } from "./pegado/PegarPreguntasDialog";
import { insertarPiezas, type PiezaRevisada } from "./pegado/modeloPegado";
import { stripMarkdown } from "./helpers/markdown";
import { insertarLectura, type Lectura } from "./state/lecturaEnunciado";
import { useAvisoDeEliminado } from "./state/useAvisoDeEliminado";
import { EditorCommandBar } from "./shell/EditorCommandBar";
import { EditorSmImportNotice } from "./shell/EditorSmImportNotice";
import { usePublicacionAlDia } from "./shell/usePublicacionAlDia";
import { useActivePublicationRefresh } from "./shell/useActivePublicationRefresh";
import { contarEscalasRepetidas, useListasOpcionesPanel } from "./listas";
import { buildSuiteMetrics } from "./shell/editorMetrics";
import { RestoreOfferBanner } from "./shell/RestoreOfferBanner";
import { AvisoCopiaDelEquipo } from "./shell/AvisoCopiaDelEquipo";
import { useCopiaDelEquipo } from "./state/useCopiaDelEquipo";
import { OfertaInstrumentoDelEstudio } from "./shell/OfertaInstrumentoDelEstudio";
import { ofrecerInstrumentoDelEstudio } from "./shell/instrumentoDelEstudio";
import { avisoLlaveDelCaso } from "./shell/llaveDelCaso";
import { avisosListaDelBanco } from "./shell/avisoListaDelBanco";
import { workbookDuplicado } from "./shell/duplicarFormulario";
import { LogicaExternaDialogo, LogicaExternaDisparador } from "./shell/LogicaExterna";
import { useLogicaExterna } from "./shell/useLogicaExterna";
import { CollapsibleSection } from "./shell/CollapsibleSection";
import {
  applyChoiceMove,
  deleteCatalog as deleteCatalogFromSheet,
} from "./catalogs/catalogUtils";
import { SurveyOutline, type AvisoFila } from "./outline/SurveyOutline";
import { TIPOS_INSERTABLES, itemsBloques } from "./outline/tiposInsertables";
import { insertarMetadatos, metadatosDeClave } from "./state/metadatos";
import { BASE_ORDENAR, CELDAS_ALTA_ORDEN, conVariablesDeOrden, migrarTextosOrden } from "./ordenTabla/modeloOrdenTabla";
import { subtituloEstructura, textoDestino } from "./outline/modeloEstructura";
import { moverDespuesDe } from "./state/moverDespuesDe";
import { ETIQUETA_PREGUNTA_NUEVA, PARAMETROS_ESCALA, ALTA_LIKERT, codigoNuevo, filaTrasEliminar, indiceAlFinal, indiceInsercion, insertarEn, referenciasRotasAlEliminar, type DestinoInsercion } from "./state/accionesConstructor";
import type { RowMovePlan } from "./outline/outlineUtils";
import { applyRowMove } from "./outline/outlineUtils";
import { FichaConstructor } from "./canvas/ficha/FichaConstructor";
import { accionesNuevasFicha } from "./canvas/ficha/accionesNuevasFicha";
import { iconForType } from "./helpers/icons";
import { paletteForType } from "./helpers/paletteForType";
import type {
  LogicCatalog,
  LogicScope,
  LogicVariable,
} from "./logic";
import { LogicCanvas } from "./canvas-graph/LogicCanvas";
import { ChoiceFiltersView } from "./choiceFilters/ChoiceFiltersView";
import { PestanaOpciones } from "./opciones/PestanaOpciones";
import { FormSimulator } from "./shell/FormSimulator";
import { FormSummaryView } from "./shell/FormSummaryView";
import "./styles/xlsformV2";
import "./styles/xf-logic.css";
import { PestanaRestricciones } from "./pestanas/PestanaRestricciones";
import { PestanaCalculos } from "./pestanas/PestanaCalculos";
import { aplicarArmado } from "./pestanas/armadorCalculo/aplicarArmado";
import { ListaLogica } from "./canvas-graph/ListaLogica";
import { workbookWithSurveyMonkeyLogic, refreshSurveyMonkeyAdvancedRules, extractExistingKoboLogic, visualActionCountForFooter, mergeAdvancedLogicRules, mergeVisualLogicRules, choiceCodeMapsWithOverrides, mergeChoiceCodeMaps, sectionIdForRow, findNextSiblingAfterSection, findLastDirectChildInSection, buildSectionBoundaryState } from "./state/editorHelpers";
import { SurveyMonkeyLogicPopup } from "./shell/SurveyMonkeyLogicPopup";
import { AddElementMenu } from "./shell/AddElementMenu";
import { esBloque } from "./state/bloquesListos";
import { destinoDeSeleccion, insertarBloque, type CableadoBloque } from "./state/insertarBloque";

/**
 * Posición 1-indexed de una fila dentro del outline, contando solo
 * preguntas reales (question/note/calculate). Si la fila es una sección o
 * un marcador begin/end, devuelve `undefined`.
 */
const SIN_DIAGNOSTICOS: BuilderDiagnostic[] = [];

export default function XlsformEditorPage() {
  // Detecta si hay un .pulso abierto — al exportar, decide entre guardar
  // al directorio del proyecto (vía /api/fs/save-to-project) o usar la
  // descarga clásica del navegador.
  const { project } = useProjectShell();
  const { sessionId } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedFormId = editorFormIdFromSearch(location.search);
  const volverA = direccionDeVuelta(location.search);
  // Estado del workbook + dirty + lastSavedAt + history (undo/redo) en un
  // solo reducer para mantener consistencia transaccional. Las acciones
  // disponibles son SET (mutación normal), LOAD (importar/restaurar),
  // CLEAR (volver al espacio de formularios), UNDO/REDO y MARK_SAVED.
  const [editorState, dispatch] = useReducer(
    editorReducer,
    null,
    () => createInitialEditorState(null),
  );
  const { workbook, dirty, lastSavedAt, activeFormId } = editorState;
  const canUndo = canUndoEditor(editorState);
  const canRedo = canRedoEditor(editorState);

  // Biblioteca multi-formulario del proyecto: entradas ligeras (sin workbook)
  // que alimentan el conmutador rápido del toolbar y — en Oleada 3 — el hub.
  const [forms, setForms] = useState<LibraryEntry[]>([]);
  // El hub no se pinta hasta que el índice del backend contestó (o falló).
  //
  // Sin esto el usuario veía dos homepages seguidos: primero la biblioteca
  // sembrada desde localStorage —que en una máquina fresca está vacía, así que
  // salía la variante "welcome" con el hero de creación y el diagrama— y un
  // instante después la biblioteca real del .pulso. Y aun con localStorage
  // caliente, las tarjetas nacían sin su bloque de publicación y crecían al
  // llegar. Esperar una sola vez cuesta unos ms y entrega una sola superficie.
  const [libraryReady, setLibraryReady] = useState(false);
  // Hallazgo 12: el instrumento vinculado al estudio, que la biblioteca puede no traer todavía.
  const [instrumentoDelEstudio, setInstrumentoDelEstudio] = useState<InstrumentoDelEstudio | null>(null);
  const [llaveDelCaso, setLlaveDelCaso] = useState<LlaveDelCaso | null>(null);
  const [abriendoInstrumento, setAbriendoInstrumento] = useState(false);
  // El índice del proyecto no se pudo leer. Distinto de "no hay formularios":
  // afirmar el vacío sin saberlo es la misma mentira que producía el hero de
  // creación delante de un proyecto que sí tenía formularios.
  const [libraryError, setLibraryError] = useState(false);
  const [instrumentActorCatalog, setInstrumentActorCatalog] = useState<{
    status: "loading" | "ready" | "empty" | "error";
    options: InstrumentActorOption[];
  }>({ status: "loading", options: [] });
  const instrumentActors = instrumentActorCatalog.options;
  const [assigningActorFormId, setAssigningActorFormId] = useState<string | null>(null);
  // Estado remoto de publicación: nunca se mezcla con LibraryEntry ni se
  // persiste en localStorage. El backend es la única autoridad sobre hashes,
  // revisiones, bloqueos y protección de borrado.
  const [publicationUi, setPublicationUi] = useState<{
    byFormId: Record<string, XlsformFormPublication>;
    publishingFormId: string | null;
    confirmingLogicFormId: string | null;
    errorsByFormId: Record<string, string>;
  }>({ byFormId: {}, publishingFormId: null, confirmingLogicFormId: null, errorsByFormId: {} });
  // Ref al activeFormId para consultarlo desde callbacks async (switchToForm)
  // sin re-crear la callback en cada cambio.
  const activeFormIdRef = useRef<string | null>(activeFormId);
  useEffect(() => {
    activeFormIdRef.current = activeFormId;
  }, [activeFormId]);

  // Toda vista es enlazable: con un formulario abierto, la dirección lleva su
  // `form_id`. Sin esto, recargar `?pestana=impreso` caía en la biblioteca y
  // el enlace no llevaba a ningún formulario.
  const hayWorkbook = workbook != null;
  // El usuario pidió la biblioteca («Ver todos»): la apertura automática del
  // formulario activo no lo devuelve adentro hasta que abra uno.
  const hubElegidoRef = useRef(false);
  useEffect(() => {
    if (hayWorkbook) hubElegidoRef.current = false;
    if (!hayWorkbook || !activeFormId || requestedFormId === activeFormId) return;
    navigate(
      { pathname: location.pathname, search: searchConFormId(location.search, activeFormId) },
      { replace: true },
    );
  }, [hayWorkbook, activeFormId, requestedFormId, location.pathname, location.search, navigate]);

  const [selection, setSelection] = useState<BuilderSelection | null>(null);
  const recordarElegida = useRef<() => void>(() => {});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<ErrorDelEditor | null>(null);
  const [status, setStatus] = useState("Todavía no hay un formulario abierto.");
  // ADR 0133: el XLSForm y el impreso exportados van en el contenedor del kit de entregables.
  const exportacionXlsform = useExportacionXlsform();
  const exportacionImpresa = useExportacionImpresa();
  const cerrarExportXlsform = exportacionXlsform.cerrar;
  const cerrarExportImpreso = exportacionImpresa.cerrar;
  const [source, setSource] = useState<XlsformFormSource | null>(null);
  const [catalogFocus, setCatalogFocus] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [pegando, setPegando] = useState<{ destino: DestinoInsercion; texto: string } | null>(null);
  /** Pestaña del rail (Constructor, Hojas, Mapa de lógica, Impreso…): la
   *  dirección manda (`?pestana=`). Constructor y Hojas leen el mismo
   *  workbook, así que un cambio en una se ve en la otra. */
  const pestanaEditor = usePestanaEditor();
  const { pestana, ir: irPestana, irAPregunta, fijarFoco } = pestanaEditor; // ítem 50: una ficha abierta es el `foco`, sin apilar historial
  useCerrarAlCambiarPestana(pestana, exportacionXlsform.enCurso, cerrarExportXlsform);
  const fijarFocoEnSitio = useCallback((valor: string | null) => fijarFoco(valor, { replace: true }), [fijarFoco]);
  /** Editor de listas (ContextLens de catálogos): panel direccionable. */
  const catalogosPanel = usePanelDireccionable(PANEL_CATALOGOS);
  const catalogsLensOpen = catalogosPanel.abierto;
  // Los atajos de teclado se registran una vez: leen la pestaña por ref.
  const irPestanaRef = useRef(irPestana);
  irPestanaRef.current = irPestana;
	  /** Lógica de SurveyMonkey: borrador que se aplica o se descarta → panel. */
	  const smLogicPanel = usePanelDireccionable(PANEL_LOGICA_SURVEYMONKEY);
	  const smLogicDialogOpen = smLogicPanel.abierto;
	  // Los callbacks asíncronos (revisar la lógica tras cambiar de formulario)
	  // abren y cierran el panel con la dirección vigente, no con la de su cierre.
	  const smLogicPanelRef = useRef(smLogicPanel);
	  smLogicPanelRef.current = smLogicPanel;
	  const [logicReviewFormId, setLogicReviewFormId] = useState<string | null>(null);
	  const [smLogicRules, setSmLogicRules] = useState<ConfirmedRule[]>([]);
	  const [smVisualLogicRules, setSmVisualLogicRules] = useState<SurveyMonkeyVisualLogicRule[]>([]);
	  const [smLogicChoiceOverrides, setSmLogicChoiceOverrides] = useState<Record<string, string[]>>({});
  /** Importación SurveyMonkey vía API → panel direccionable. El .sav quedó
   *  como ruta legacy; el flujo abre siempre sin archivo. */
  const smImportPanel = usePanelDireccionable(PANEL_IMPORTAR_SURVEYMONKEY);
  // El cierre tras importar llega después de varios `await`: lee la dirección vigente.
  const smImportPanelRef = useRef(smImportPanel);
  smImportPanelRef.current = smImportPanel;
  /** Diálogo del importador de "Matriz PULSO IAC-CINDA". Se abre cuando el
   *  backend detecta que el .xlsx subido es una matriz por audiencia en vez de
   *  un XLSForm normal. */
  const [matrizPulsoDialog, setMatrizPulsoDialog] = useState<
    | { fileId: string; fileName: string; audiences: string[] }
    | null
  >(null);
  const [matrizPulsoSubmitting, setMatrizPulsoSubmitting] = useState(false);
  /**
   * Al exportar el .xlsx, por defecto NO se incluyen las columnas propias de
   * la plataforma (namespace `paper_*` + hojas `paper`/`diagnostico`): sirven
   * para el mapeo a PDF/Word dentro de la app, no para desplegar en Kobo/ODK.
   * Este switch permite conservarlas cuando el usuario sí las necesita.
   */
  const [includeAppColumns, setIncludeAppColumns] = useState(false);
  /** Hallazgos del validador empírico (devueltos por import-with-logic).
   *  Se renderizan en panel UI dedicado, NO se exportan al .xlsx. */
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([]);
  /** Snapshot del autosave detectado al montar; muestra UI de "continuar". */
  const [restoreOffer, setRestoreOffer] = useState<ReturnType<typeof loadSnapshot>>(null);
  const xlsInputRef = useRef<HTMLInputElement | null>(null);
  const addMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  // Notificaciones efímeras (importé X, exporté Y) — reemplazan al setStatus
  // sticky para mensajes de operaciones que cierran su ciclo en un evento.
  const toasts = useToastDeck();

  // Scheduler de autosave persistente. Se crea una sola vez por
  // montaje del componente; se reusa entre cambios.
  const persistenceRef = useRef<ReturnType<typeof createPersistenceScheduler> | null>(null);
  if (persistenceRef.current === null) {
    persistenceRef.current = createPersistenceScheduler((savedAt) => {
      dispatch({ type: "MARK_SAVED", savedAt });
    }, ESPERA_DE_GUARDADO_MS, () => {
      toasts.push({
        kind: "danger",
        title: "El último cambio no llegó al proyecto",
        detail: "Queda guardado en este equipo y se vuelve a enviar cada 5 segundos.",
        durationMs: 7000,
      });
    }, (avance, causa) => reportarGuardado("Formularios", avance, () => persistenceRef.current?.flushAndSync(), causa));
  }
  const persistence = persistenceRef.current;
  const avisarEliminado = useAvisoDeEliminado(workbook, toasts);

  // Guardar/duplicar proyecto esperan este flusher (G-13): sin él, un edit
  // hecho dentro de la ventana del debounce no llega al backend antes de que
  // build_pulso serialice y la copia nace sin el último workbook. Al
  // desmontar despachamos el pendiente y recién entonces des-registramos,
  // así un guardado inmediatamente posterior aún espera ese POST.
  useEffect(() => {
    const unregister = registerPendingFlush(async () => {
      await persistence.flushAndSync();
      if (persistence.sinEnviar()) throw new Error("El formulario no llegó al proyecto.");
    }, "Formularios");
    return () => {
      void persistence.flushAndSync().finally(() => {
        unregister();
        // Fuera del editor no se repite el envío: lo que no llegó se ofrece al volver a abrir el formulario.
        if (persistence.sinEnviar()) persistence.dejarDeRepetir();
      });
    };
  }, [persistence]);

  // Scope de persistencia: el path del .pulso activo (o null si no
  // hay proyecto). Determina el bucket de localStorage para que el
  // banner "Tenías un formulario abierto" sea independiente por proyecto.
  const projectScope = project.status.path ?? null;
  useEffect(() => {
    if (activeFormId) recordarHistorial(scopeKey(projectScope), activeFormId, editorState.history);
  }, [activeFormId, editorState.history, projectScope]);
  const projectScopeRef = useRef(projectScope);
  useEffect(() => {
    projectScopeRef.current = projectScope;
  }, [projectScope]);

  useEffect(() => {
    let cancelled = false;
    setInstrumentActorCatalog({ status: "loading", options: [] });
    void apiEstudioProcessingSuggestions()
      .then((result) => {
        if (cancelled) return;
        const options = instrumentActorOptions(result.groups);
        setInstrumentActorCatalog({
          status: options.length > 0 ? "ready" : "empty",
          options,
        });
      })
      .catch(() => {
        if (!cancelled) setInstrumentActorCatalog({ status: "error", options: [] });
      });
    return () => { cancelled = true; };
  }, [projectScope, sessionId]);

  // Refresca la lista ligera de formularios de la biblioteca del scope.
  const refreshForms = useCallback(() => {
    setForms(listForms(projectScope));
  }, [projectScope]);

  const refreshBackendFormIndex = useCallback(async () => {
    const backend = await apiXlsformFormsList();
    // Una respuesta del proyecto anterior nunca debe repintar la biblioteca
    // después de un cambio de .pulso.
    if (projectScopeRef.current !== projectScope) return backend;
    for (const entry of backend.forms) {
      const savedAtMs = typeof entry.saved_at === "number"
        ? entry.saved_at
        : Date.parse(entry.saved_at) || Date.now();
      upsertLibraryEntry(projectScope, {
        id: entry.id,
        name: entry.name,
        savedAt: savedAtMs,
        source: entry.source,
        nQuestions: entry.n_questions,
        nSections: entry.n_sections,
      });
    }
    setForms(listForms(projectScope));
    setInstrumentoDelEstudio(backend.instrumento_del_estudio);
    setLlaveDelCaso(backend.llave_del_caso);
    setPublicationUi((prev) => ({
      ...prev,
      byFormId: Object.fromEntries(
        backend.forms.map((entry) => [entry.id, entry.publication]),
      ),
    }));
    return backend;
  }, [projectScope]);
  // Llegada desde otro módulo con `panel=nuevo-control` o `nuevo-registro`: crea o abre ese formulario.
  useFormularioPorUso({
    habilitado: !!projectScope,
    refrescarBiblioteca: refreshBackendFormIndex,
    avisar: (a) => { toasts.push({ ...a, durationMs: 8000 }); },
  });

  // Tope de 6 formularios por proyecto (fuente de verdad en persistence).
  // `canCreate` gobierna el estado deshabilitado de las vías de creación en el
  // hub y el conmutador; el backend rechaza el 7º con E_FORM_LIMIT (red de
  // seguridad ante carreras entre ventanas/máquinas).
  const canCreateForm = forms.length < MAX_FORMS;

  // Nombre reactivo del formulario abierto: se deriva del workbook vivo (no del
  // índice `forms`, que se refresca en diferido), así el label del conmutador
  // se actualiza en cuanto cambia `form_title` o se renombra el activo.
  const activeFormName = useMemo(() => {
    if (!workbook) return source?.original_name ?? "Formulario activo";
    const idx = forms.findIndex((f) => f.id === activeFormId);
    // Un solo nombre en todo el módulo: el de la biblioteca. El form_title queda como dato secundario del Resumen (S18).
    const enBiblioteca = idx >= 0 ? forms[idx]?.name?.trim() : "";
    if (enBiblioteca) return enBiblioteca;
    const ordinal = idx >= 0 ? idx + 1 : forms.length + 1;
    return deriveFormName(workbook, source, ordinal);
  }, [workbook, source, forms, activeFormId]);

  // Renombra un formulario desde el hub. Persiste local (índice + form_title)
  // y sincroniza al backend en segundo plano. No toca el editor abierto — el
  // hub solo se muestra sin workbook activo.
  const onRenameForm = useCallback((id: string, name: string) => {
    const next = renameForm(projectScope, id, name);
    setForms(next.forms);
    const renamed = loadForm(projectScope, id);
    if (renamed) {
      void syncFormToBackend(id, renamed.workbook, {
        sourceKind: renamed.sourceKind,
        sourceName: renamed.sourceName,
        source: renamed.source,
        hallazgos: renamed.hallazgos,
      })
        .then(refreshBackendFormIndex)
        .catch(() => refreshBackendFormIndex().catch(() => undefined));
    } else {
      void refreshBackendFormIndex().catch(() => undefined);
    }
  }, [projectScope, refreshBackendFormIndex]);

  const onAssignFormActor = useCallback(async (id: string, actorKey: string) => {
    if (actorKey && !instrumentActors.some((actor) => actor.actor_key === actorKey)) return;
    setAssigningActorFormId(id);
    setPublicationUi((prev) => ({
      ...prev,
      errorsByFormId: { ...prev.errorsByFormId, [id]: "" },
    }));
    try {
      const local = loadForm(projectScope, id);
      const remote = local ? null : (await apiXlsformFormGet(id)).form;
      const snapshot = local ?? (remote ? {
        workbook: remote.workbook,
        savedAt: remote.saved_at,
        sourceName: remote.source?.original_name ?? null,
        sourceKind: remote.source?.kind ?? null,
        source: remote.source,
        hallazgos: remote.hallazgos,
      } : null);
      if (!snapshot) throw new Error("No se pudo abrir el formulario para asignar el actor.");
      const nextSource = formSourceWithActorKey(snapshot.source ?? null, actorKey);
      const savedAt = Date.now();
      await apiXlsformFormSave({
        id,
        name: deriveFormName(snapshot.workbook, nextSource),
        workbook: snapshot.workbook,
        source: nextSource,
        hallazgos: snapshot.hallazgos ?? [],
        saved_at: savedAt,
      });
      saveForm(projectScope, id, snapshot.workbook, {
        sourceKind: nextSource.kind,
        sourceName: nextSource.original_name,
        source: nextSource,
        hallazgos: snapshot.hallazgos,
      });
      setForms(listForms(projectScope));
      await refreshBackendFormIndex().catch(() => undefined);
      const actor = instrumentActors.find((option) => option.actor_key === actorKey);
      toasts.push({
        kind: "success",
        title: actor ? `Público asignado: ${instrumentActorLabel(actor)}` : "Asignación de público retirada",
        detail: publicationUi.byFormId[id]?.latest_revision
          ? "La revisión ya publicada sigue intacta. Publica el borrador para usar la nueva asignación."
          : "El público quedó guardado en el borrador del instrumento.",
        durationMs: 6000,
      });
    } catch {
      setPublicationUi((prev) => ({
        ...prev,
        errorsByFormId: {
          ...prev.errorsByFormId,
          [id]: "No se guardó el público. El formulario conserva su asignación anterior.",
        },
      }));
      toasts.push({
        kind: "danger",
        title: "No se pudo guardar el público",
        detail: "El formulario conserva su asignación anterior. Comprueba la sesión e inténtalo nuevamente.",
        durationMs: 6000,
      });
    } finally {
      setAssigningActorFormId((current) => current === id ? null : current);
    }
  }, [instrumentActors, projectScope, publicationUi.byFormId, refreshBackendFormIndex, toasts]);

  // Ref a switchToForm para invocarlo desde el hub y el efecto de scope sin
  // problemas de orden de declaración (la callback se define más abajo).
  const switchToFormRef = useRef<((id: string) => Promise<void>) | null>(null);

  // El backend decide primero: una revisión publicada no puede desaparecer
  // por una carrera entre dos ventanas. Solo tras confirmar el DELETE se
  // elimina la copia local y se actualiza el hub.
  const onDeleteForm = useCallback(async (id: string) => {
    try {
      await apiXlsformFormDelete(id);
      const next = deleteForm(projectScope, id);
      setForms(next.forms);
      setPublicationUi((prev) => {
        const { [id]: _removed, ...byFormId } = prev.byFormId;
        const { [id]: _removedError, ...errorsByFormId } = prev.errorsByFormId;
        return { ...prev, byFormId, errorsByFormId };
      });
      toasts.push({ kind: "info", title: "Formulario eliminado", durationMs: 4000 });
    } catch (err: unknown) {
      await refreshBackendFormIndex().catch(() => undefined);
      const detail = err instanceof Error ? err.message : "El motor rechazó la eliminación.";
      toasts.push({
        kind: "danger",
        title: "No se pudo eliminar el formulario",
        detail,
        durationMs: 6000,
      });
    }
  }, [projectScope, refreshBackendFormIndex, toasts]);

  const onPublishForm = useCallback(async (id: string) => {
    const publication = publicationUi.byFormId[id];
    if (!publication?.can_publish || !publication.draft_content_sha256) return;
    setPublicationUi((prev) => ({
      ...prev,
      publishingFormId: id,
      errorsByFormId: { ...prev.errorsByFormId, [id]: "" },
    }));
    try {
      const result = await apiXlsformFormPublishRevision(
        id,
        publication.draft_content_sha256,
      );
      await refreshBackendFormIndex();
      toasts.push({
        kind: result.created ? "success" : "info",
        title: result.created ? `Revisión ${result.revision.revision_no} publicada` : "Revisión ya vigente",
        detail: "El instrumento publicado quedó fijado para el procesamiento multibase.",
        durationMs: 5000,
      });
    } catch (err: unknown) {
      // Ante hash obsoleto (409), validación o cualquier rechazo, no hacemos
      // optimismo: recargamos el estado remoto y mostramos el error original.
      await refreshBackendFormIndex().catch(() => undefined);
      const detail = err instanceof Error ? err.message : "El motor rechazó la publicación.";
      setPublicationUi((prev) => ({
        ...prev,
        errorsByFormId: { ...prev.errorsByFormId, [id]: detail },
      }));
      toasts.push({
        kind: "danger",
        title: "No se pudo publicar la revisión",
        detail,
        durationMs: 7000,
      });
    } finally {
      setPublicationUi((prev) => ({
        ...prev,
        publishingFormId: prev.publishingFormId === id ? null : prev.publishingFormId,
      }));
    }
  }, [publicationUi.byFormId, refreshBackendFormIndex, toasts]);

  const openFormLogicReview = useCallback(async (id: string) => {
    const switchForm = switchToFormRef.current;
    if (!switchForm) return;
    await switchForm(id);
    setLogicReviewFormId(id);
    smLogicPanelRef.current.abrir();
  }, []);

  const persistAndConfirmFormLogic = useCallback(async (
    id: string,
    nextWorkbook: XlsformEditorWorkbook,
    nextSource: XlsformFormSource | null,
    nextHallazgos: Hallazgo[],
  ): Promise<boolean> => {
    setPublicationUi((prev) => ({
      ...prev,
      confirmingLogicFormId: id,
      errorsByFormId: { ...prev.errorsByFormId, [id]: "" },
    }));
    try {
      // El workbook revisado se guarda primero de forma explícita. Recién con
      // el hash que devuelve el índice refrescado confirmamos la metodología;
      // así nunca confirmamos por accidente el borrador anterior.
      await apiXlsformFormSave({
        id,
        name: deriveFormName(nextWorkbook, nextSource),
        workbook: nextWorkbook,
        source: nextSource,
        hallazgos: nextHallazgos,
        saved_at: Date.now(),
      });
      const localSavedAt = saveForm(projectScope, id, nextWorkbook, {
        sourceKind: nextSource?.kind ?? null,
        sourceName: nextSource?.original_name ?? null,
        source: nextSource,
        hallazgos: nextHallazgos,
      });
      setForms(listForms(projectScope));
      if (activeFormIdRef.current === id) {
        dispatch({ type: "SET", workbook: nextWorkbook });
        if (localSavedAt != null) dispatch({ type: "MARK_SAVED", savedAt: localSavedAt });
      }
      const indexed = await refreshBackendFormIndex();
      const refreshedPublication = indexed.forms.find((form) => form.id === id)?.publication;
      const refreshedHash = refreshedPublication?.draft_content_sha256;
      if (!refreshedHash) throw new Error("missing refreshed publication hash");
      const result = await apiXlsformFormConfirmLogic(
        id,
        refreshedHash,
      );
      const confirmedSource = result.source ?? nextSource;
      saveForm(projectScope, id, nextWorkbook, {
        sourceKind: confirmedSource?.kind ?? null,
        sourceName: confirmedSource?.original_name ?? null,
        source: confirmedSource,
        hallazgos: nextHallazgos,
      });
      setForms(listForms(projectScope));
      if (activeFormIdRef.current === id) setSource(confirmedSource);
      setPublicationUi((prev) => ({
        ...prev,
        byFormId: { ...prev.byFormId, [id]: result.publication },
      }));
      await refreshBackendFormIndex();
      toasts.push({
        kind: "success",
        title: "Lógica revisada y confirmada",
        detail: "La confirmación quedó ligada a este contenido. Publica la revisión cuando estés listo.",
        durationMs: 6000,
      });
      return true;
    } catch {
      await refreshBackendFormIndex().catch(() => undefined);
      const detail = "No se guardó la confirmación. El formulario sigue abierto para que puedas intentarlo nuevamente.";
      setPublicationUi((prev) => ({
        ...prev,
        errorsByFormId: { ...prev.errorsByFormId, [id]: detail },
      }));
      toasts.push({
        kind: "danger",
        title: "No se pudo confirmar la lógica",
        detail,
        durationMs: 7000,
      });
      return false;
    } finally {
      setPublicationUi((prev) => ({
        ...prev,
        confirmingLogicFormId: prev.confirmingLogicFormId === id
          ? null
          : prev.confirmingLogicFormId,
      }));
    }
  }, [projectScope, refreshBackendFormIndex, toasts]);

  // «La lógica y la limpieza se hicieron fuera»: misma ruta que la confirmación.
  const logicaExterna = useLogicaExterna({
    projectScope, activeFormIdRef, setForms, setSource, refreshBackendFormIndex, toasts,
    setPublication: (id, pub) => setPublicationUi((prev) => ({ ...prev, byFormId: { ...prev.byFormId, [id]: pub } })),
    flushPendiente: () => persistence.flushAndSync(),
    onDeclarada: () => { smLogicPanelRef.current.cerrar(); setLogicReviewFormId(null); },
  });

  // Al montar — y al cambiar de proyecto — sembramos la biblioteca
  // multi-formulario: migramos cualquier snapshot legacy mono-formulario,
  // fusionamos las entradas que el backend (.pulso) tenga y que aún no estén
  // en localStorage, y si hay un formulario activo lo hidratamos. Si no hay
  // ninguno, dejamos workbook=null (el espacio de formularios).
  const restoreKey = `${sessionId || "no-session"}::${projectScope ?? "no-project"}`;
  const lastScopeRef = useRef(restoreKey);
  useEffect(() => {
    const isProjectSwitch = lastScopeRef.current !== restoreKey;
    lastScopeRef.current = restoreKey;

    // Si fue un switch de proyecto y había un workbook cargado, lo
    // limpiamos — su snapshot está a salvo en su propio bucket.
    if (isProjectSwitch && workbookRef.current) {
      dispatch({ type: "CLEAR" });
    }
    setRestoreOffer(null);
    setLibraryReady(false);
    setLibraryError(false);
    setPublicationUi({
      byFormId: {},
      publishingFormId: null,
      confirmingLogicFormId: null,
      errorsByFormId: {},
    });

    // Migración legacy → biblioteca (idempotente) + primer listado local.
    const migrated = migrateLegacySingleForm(projectScope);
    setForms(migrated.forms);
    let localActive = migrated.activeFormId;
    let formCount = migrated.forms.length;
    let backendFormIds = new Set<string>();
    let instrumentoDelBackend: InstrumentoDelEstudio | null = null;

    let cancelled = false;
    void (async () => {
      // Fusionar formularios que existan en el backend (.pulso) pero cuyo
      // workbook aún no esté en esta máquina (localStorage fresco). El
      // workbook se baja on-demand al abrirlos (switchToForm reconcilia con
      // apiXlsformFormGet).
      try {
        const backend = await refreshBackendFormIndex();
        if (cancelled) return;
        setLibraryError(false);
        backendFormIds = new Set(backend.forms.map((form) => form.id));
        instrumentoDelBackend = backend.instrumento_del_estudio;
        if (backend.active_form_id && !localActive) {
          localActive = backend.active_form_id;
        }
        if (backend.forms.length > 0) {
          formCount = backend.forms.length;
        }
      } catch {
        // Sin backend / sin proyecto: seguimos con lo local, pero sin fingir
        // que la biblioteca está vacía — no lo sabemos.
        if (!cancelled) setLibraryError(true);
      }
      if (cancelled) return;
      // Con VARIOS formularios aterrizamos en el hub (workbook=null → FormsLibrary
      // muestra las tarjetas) para que el usuario elija; solo con UN formulario
      // entramos directo a editarlo. El activo queda apuntado para "Ver todos"
      // / el conmutador del toolbar.
      try {
        if (requestedFormId && requestedFormId === activeFormIdRef.current && workbookRef.current) {
          // La URL solo acaba de anotar el formulario que ya está abierto
          // (ver el efecto que escribe `form_id`): no hay nada que cambiar.
        } else if (requestedFormId) {
          const requestedExists = editorRequestedFormExists(
            requestedFormId,
            listForms(projectScope).map((form) => form.id),
            backendFormIds,
          ) || localActive === requestedFormId;
          if (requestedExists) {
            await switchToFormRef.current?.(requestedFormId);
            return;
          }
          toasts.push({
            kind: "danger",
            title: "No se encontró el formulario vinculado",
            detail: "El plan de ingreso apunta a un form_id que ya no está disponible en este proyecto.",
            durationMs: 6000,
          });
        } else if (
          localActive
          && !hubElegidoRef.current
          && (formCount <= 1 || new URLSearchParams(window.location.search).has("pestana"))
          // Con el instrumento del estudio fuera de la biblioteca se aterriza en ella, que lo ofrece:
          // entrar directo al borrador escondía el instrumento (hallazgo 12).
          && !ofrecerInstrumentoDelEstudio(instrumentoDelBackend, listForms(projectScope))
        ) {
          // Una dirección que pide una pestaña (`?pestana=impreso`) pide el
          // formulario, no la biblioteca: sin `form_id`, se abre el activo.
          await switchToFormRef.current?.(localActive);
        }
      } finally {
        // El hub ya puede pintarse: o tenemos el índice real, o el backend
        // falló y lo local es todo lo que habrá. Va en `finally` para que un
        // `return` temprano o un error de `switchToForm` no dejen el hub
        // atrapado en su estado de carga.
        if (!cancelled) setLibraryReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // workbookRef y switchToForm intencionalmente fuera de deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectScope, refreshBackendFormIndex, requestedFormId, restoreKey]);

  // Ref que sigue al workbook actual sin disparar el efecto de scope
  // cuando muta. Lo consultamos al detectar switch de proyecto.
  const workbookRef = useRef(workbook);
  // El cableado del render más reciente: un bloque que espera el catálogo de lugares escribe sobre el libro de ese
  // momento, no sobre el del clic.
  const cableadoBloqueRef = useRef<CableadoBloque | null>(null);
  // Fila donde cae el bloque "Ubicar la encuesta" mientras su diálogo está abierto.
  const [ubicarEn, setUbicarEn] = useState<number | null>(null);
  const [usoYKoboAbierto, setUsoYKoboAbierto] = useState(false);
  useEffect(() => {
    workbookRef.current = workbook;
  }, [workbook]);

  // Programar autosave después de cada edición. El scheduler debouncea 2s
  // — si el usuario sigue editando, se posterga; si se queda quieto, escribe
  // bajo la clave por-formulario del `activeFormId` en el bucket del proyecto.
  useEffect(() => {
    if (!workbook) return;
    if (!dirty) return;
    if (!activeFormId) return;
    persistence.schedule(
      activeFormId,
      workbook,
      {
        sourceKind: source?.kind ?? null,
        sourceName: source?.original_name ?? null,
        source,
      },
      projectScope,
    );
  }, [workbook, dirty, source, persistence, projectScope, activeFormId]);

  // Atajos de teclado del editor:
  //   Cmd/Ctrl+Z         → deshacer
  //   Cmd/Ctrl+Shift+Z   → rehacer
  //   Ctrl+Y             → rehacer (Windows)
  //   Cmd/Ctrl+N         → abrir selector de nueva pieza
  //
  // Undo/redo se ignoran si el foco está en un input/textarea/contentEditable
  // (el usuario espera que Cmd+Z deshaga su tipeo, no la última edición del
  // workbook). El selector de nueva pieza funciona siempre — incluso
  // tipeando — porque es una acción global del editor.
  useEffect(() => {
    function isTypingTarget(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (el.isContentEditable) return true;
      return false;
    }
    function onKey(event: KeyboardEvent) {
      const isMod = event.metaKey || event.ctrlKey;
      if (!isMod) return;
      const key = event.key.toLowerCase();

      // Cmd/Ctrl+N — abre el selector de piezas. PreventDefault es
      // crítico porque el navegador captura este shortcut para "nueva
      // ventana" — en Electron sí lo bloqueamos, en navegadores normales
      // puede que no.
      if (key === "n" && !event.shiftKey) {
        // Con un diálogo abierto el atajo no abre otro encima.
        if (!workbookRef.current || document.querySelector('.pulso-dialog[data-state="open"]')) return;
        event.preventDefault();
        irPestanaRef.current("constructor");
        setShowAddMenu(true);
        return;
      }

      // Undo/redo — respetan typing targets.
      if (isTypingTarget(event.target)) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault(); pedirFocoEnEstructura(); recordarElegida.current(); // la fila enfocada puede desmontarse
        dispatch({ type: "UNDO" });
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault(); pedirFocoEnEstructura(); recordarElegida.current();
        dispatch({ type: "REDO" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const xlsformIndex = useMemo(
    () => (workbook ? buildXlsformIndex(workbook) : null),
    [workbook]
  );
  const structure = xlsformIndex?.structure ?? null;
  const recordarPiezaElegida = useElegidaTrasDeshacer(structure, selection, setSelection);
  const recordarFoco = useFocoTrasDeshacer(structure, pestanaEditor.foco ?? null, fijarFocoEnSitio);
  recordarElegida.current = () => { recordarPiezaElegida(); recordarFoco(); };
  // Experimento de elección por pares ya escrito (C5): Estructura pliega el sorteo de cada par y lo abre en el panel.
  const lecturaPares = useMemo(() => leerConjoint(workbook), [workbook]);
  const lecturaVinetas = useMemo(() => leerVinetas(workbook), [workbook]);
  const lecturasVersiones = useMemo(() => leerVersiones(workbook), [workbook]);
  const lecturasLista = useMemo(() => leerLista(workbook), [workbook]);
  const lecturasRespaldo = useMemo(() => leerRespaldo(workbook), [workbook]);
  const lecturasOrden = useMemo(() => leerOrden(workbook), [workbook]);
  // Cálculos del sorteo de cada experimento: se pliegan en Estructura con su rótulo (C5, C10, C12, C14).
  const sorteoUnico = useMemo(() => {
    const m = new Map<number, string>();
    lecturasVersiones.forEach((l) => l.calculos.forEach((f) => m.set(f, "Asignación de la versión")));
    lecturasLista.forEach((l) => l.filas.slice(0, 2).forEach((f) => m.set(f, "Asignación del grupo")));
    lecturasRespaldo.forEach((l) => l.sorteo.forEach((f) => m.set(f, "Asignación del respaldo")));
    return m;
  }, [lecturasVersiones, lecturasLista, lecturasRespaldo]);
  const tareaDeSorteo = useMemo(
    () => (lecturaPares || lecturaVinetas || sorteoUnico.size
      ? (fila: number) => lecturaPares?.sorteo.get(fila) ?? lecturaVinetas?.sorteo.get(fila) ?? (sorteoUnico.has(fila) ? 1 : undefined)
      : undefined),
    [lecturaPares, lecturaVinetas, sorteoUnico],
  );
  const rotuloSorteo = useCallback(
    (fila: number, n: number) => sorteoUnico.get(fila) ?? (lecturaVinetas?.sorteo.has(fila) ? `Asignación de la viñeta ${n}` : `Asignación del par ${n}`),
    [lecturaVinetas, sorteoUnico],
  );
  // La tabla de un par y el escenario de una viñeta se nombran por lo que son, no por su texto con referencias (C11).
  const tituloFijo = useMemo(() => {
    const m = new Map<number, string>();
    lecturaPares?.pares.forEach((p) => m.set(p.tabla, `Tabla del par ${p.tarea}`));
    lecturaVinetas?.vinetas.forEach((v) => m.set(v.nota, `Escenario de la viñeta ${v.vineta}`));
    lecturasVersiones.forEach((l) => m.set(l.pregunta, `Pregunta con ${l.diseno.versiones.length} versiones`));
    lecturasLista.forEach((l) => {
      if (l.pagina != null) m.set(l.pagina, "Página de la lista");
      m.set(l.control, "Lista del grupo de control");
      m.set(l.tratamiento, "Lista con la afirmación sensible");
    });
    lecturasRespaldo.forEach((l) => l.politicas.forEach((p, k) => {
      if (p.pagina != null) m.set(p.pagina, `Política ${k + 1}`);
      m.set(p.politica, `Texto de la política ${k + 1}`);
      m.set(p.texto, "Frase con o sin respaldo");
      m.set(p.frase, `Frase de la política ${k + 1}`);
    }));
    lecturasOrden.forEach((l) => m.set(l.semilla, "Semilla del orden al azar"));
    return m.size ? (fila: number) => m.get(fila) : undefined;
  }, [lecturaPares, lecturaVinetas, lecturasVersiones, lecturasLista, lecturasRespaldo, lecturasOrden]);
  // Cada experimento lleva su cabecera en Estructura (C7 pares, C11 viñetas).
  const experimentosEstructura = useMemo(() => {
    const out: { filas: Set<number>; titulo: string; resumen: string; ranking?: boolean }[] = [];
    if (lecturaPares) {
      const filas = new Set(lecturaPares.pares.map((p) => p.grupo));
      if (lecturaPares.intro != null) filas.add(lecturaPares.intro);
      const n = lecturaPares.pares.length;
      out.push({ filas, titulo: "Experimento de elección por pares", resumen: `${n} ${n === 1 ? "par" : "pares"}, ${lecturaPares.diseno.atributos.length} atributos` });
    }
    if (lecturaVinetas) {
      const filas = new Set(lecturaVinetas.vinetas.map((v) => v.grupo));
      if (lecturaVinetas.intro != null) filas.add(lecturaVinetas.intro);
      const n = lecturaVinetas.vinetas.length;
      out.push({ filas, titulo: "Experimento de viñetas", resumen: `${n} ${n === 1 ? "viñeta" : "viñetas"}, ${lecturaVinetas.diseno.atributos.length} atributos` });
    }
    for (const l of lecturasVersiones) {
      out.push({ filas: new Set(l.filas), titulo: "Versiones al azar", resumen: `${l.diseno.pregunta}: ${l.diseno.versiones.length} versiones` });
    }
    for (const l of lecturasLista) {
      out.push({ filas: new Set(l.primerNivel), titulo: "Experimento de lista", resumen: `${l.diseno.controles.length} afirmaciones y 1 sensible` });
    }
    for (const l of lecturasRespaldo) {
      const p = l.diseno.politicas.length;
      const a = l.diseno.actores.length;
      out.push({ filas: new Set(l.primerNivel), titulo: "Experimento de respaldo", resumen: `${p} ${p === 1 ? "política" : "políticas"}, ${a} ${a === 1 ? "actor" : "actores"}` });
    }
    // Un ranking escrito fila por fila: sus filas técnicas van plegadas bajo su pregunta (ordenTabla/rankingExpandido).
    for (const nodo of structure?.outline ?? []) {
      const r = nodo.rankingExpandido;
      if (!r) continue;
      const filas = new Set(r.filasTecnicas.filter((i) => structure?.byRow.get(i)?.sectionId === nodo.sectionId));
      out.push({ filas, titulo: "Filas del ranking", resumen: `${r.filasTecnicas.length} filas`, ranking: true });
    }
    return out;
  }, [lecturaPares, lecturaVinetas, lecturasVersiones, lecturasLista, lecturasRespaldo, structure]);

  // Candidatos de matriz para el selector de exportación a PDF: runs contiguos
  // de select_one/select_multiple con misma lista dentro de la misma sección.
  const matrixCandidates = useMemo(
    () => (workbook ? detectMatrixCandidates(workbook) : []),
    [workbook],
  );

  // Preguntas candidatas a variable de consentimiento (select_one/acknowledge)
  // para el selector de la pestaña Impreso.
  const consentQuestions = useMemo(
    () => (workbook ? detectConsentQuestions(workbook) : []),
    [workbook],
  );

  const catalogs = xlsformIndex?.catalogs ?? [];
  const readyCatalogsCount = useMemo(
    () => catalogs.filter((catalog) => catalog.items.length > 0).length,
    [catalogs],
  );

  // Filas de CIERRE de sección (end_group/end_repeat). No están en
  // `structure.byRow` (el parser las consume para el span), pero SÍ son
  // filas reales del survey que el usuario puede seleccionar y borrar
  // desde el outline. Este set las hace "válidas" para la selección.
  const sectionEndRows = useMemo(() => {
    const rows = new Set<number>();
    if (structure) {
      for (const meta of structure.sections.values()) {
        if (meta.kind !== "root" && meta.endRowIndex != null) rows.add(meta.endRowIndex);
      }
    }
    return rows;
  }, [structure]);

  useEffect(() => {
    if (!workbook) {
      setSelection(null);
      return;
    }
    if (!selection) {
      if (structure?.firstSelectableRow != null) {
        setSelection({ kind: "survey", rowIndex: structure.firstSelectableRow });
      } else {
        setSelection({ kind: "settings" });
      }
      return;
    }
    if (
      selection.kind === "survey" &&
      !structure?.byRow.has(selection.rowIndex) &&
      !sectionEndRows.has(selection.rowIndex)
    ) {
      if (structure?.firstSelectableRow != null) {
        setSelection({ kind: "survey", rowIndex: structure.firstSelectableRow });
      } else {
        setSelection({ kind: "settings" });
      }
    }
  }, [selection, structure, workbook, sectionEndRows]);

  const selectBuilderFocus = useCallback((next: BuilderSelection) => {
    setExportadaConAbierta(null);
    setSelection(next);
  }, []);

  /** Desde otra pestaña (mapa, resumen, prueba, avisos): la fila queda elegida en el Constructor. */
  const irAFila = useCallback((rowIndex: number) => {
    selectBuilderFocus({ kind: "survey", rowIndex });
    irPestana("constructor");
  }, [irPestana, selectBuilderFocus]);

  // `?pestana=constructor&foco=<name>` (p. ej. desde Impreso › Papel por
  // pregunta): la pregunta queda elegida. Una sola vez por valor de `foco`: si
  // después se elige otra, editar no la devuelve a la del enlace.
  const focoPregunta = pestana === "constructor" && !pestanaEditor.panel ? pestanaEditor.foco : null;
  const focoAplicadoRef = useRef<string | null>(null);
  useEffect(() => {
    if (pestana !== "constructor") focoAplicadoRef.current = null;
  }, [pestana]);
  useEffect(() => {
    if (!focoPregunta || !structure || focoAplicadoRef.current === focoPregunta) return;
    const nodo = structure.outline.find((n) => n.name === focoPregunta);
    if (!nodo) return;
    focoAplicadoRef.current = focoPregunta;
    selectBuilderFocus({ kind: "survey", rowIndex: nodo.rowIndex });
  }, [focoPregunta, structure, selectBuilderFocus]);

  const selectedNode = selection?.kind === "survey"
    ? structure?.byRow.get(selection.rowIndex) ?? null
    : null;
  const selectedSection = selectedNode
    ? structure?.sections.get(selectedNode.kind === "section" || selectedNode.kind === "repeat"
        ? `section-${selectedNode.rowIndex}`
        : selectedNode.sectionId) ?? null
    : null;
  const selectedTypeInfo = selectedNode?.typeInfo ?? null;
  const selectedChoices = workbook && selectedTypeInfo?.listName
    ? extractChoiceItems(workbook.choices, selectedTypeInfo.listName)
    : [];
  // Cuando el editor de catálogos (`lens`) está abierto, `catalogFocus`
  // gana — el usuario lo está usando explícitamente para navegar entre
  // listas. Cuando el lens está cerrado, la lista de la pregunta
  // seleccionada en el lienzo da contexto.
  const activeCatalogName = catalogsLensOpen
    ? (catalogFocus || selectedTypeInfo?.listName || catalogs[0]?.listName || null)
    : (selectedTypeInfo?.listName || catalogFocus || catalogs[0]?.listName || null);
  // Cuántas preguntas usan cada catálogo: la ficha dice «la usan N preguntas» y avisa si un cambio de tipo la deja sin uso.
  const catalogUsage = useMemo(() => {
    const map = new Map<string, number>();
    if (!xlsformIndex) return map;
    xlsformIndex.questionsByCatalog.forEach((nodes, listName) => {
      map.set(listName, nodes.length);
    });
    return map;
  }, [xlsformIndex]);
  // Si el workbook tiene contenido editable (secciones o preguntas
  // reales, no solo auto-meta como _start/_end). Decide si mostramos el
  // empty state grande del lienzo o el contenido normal.
  const hasEditableContent = useMemo(() => {
    if (!structure) return false;
    return structure.outline.some(
      (n) =>
        n.kind === "section" ||
        n.kind === "repeat" ||
        ((n.kind === "question" || n.kind === "note" || n.kind === "calculate") &&
          !esMetadato(n.typeInfo.base)),
    );
  }, [structure]);
  // Diagnostics locales (cliente): integridad estructural calculada al vuelo
  // a partir del index. Se complementan con los diagnostics remotos (R) que
  // viajan via /api/xlsform-editor/validate.
  const localDiagnostics = useMemo(() => {
    const propios = buildDiagnostics(workbook, xlsformIndex);
    // La llave del caso de Material de campo, si el cuestionario no la pregunta (shell/llaveDelCaso.ts).
    const llaveAusente = avisoLlaveDelCaso(workbook, llaveDelCaso);
    // Lugares escritos a mano cuando el banco tiene su lista (shell/avisoListaDelBanco.ts).
    const lugares = avisosListaDelBanco(workbook);
    return [...propios, ...(llaveAusente ? [llaveAusente] : []), ...lugares];
  }, [workbook, xlsformIndex, llaveDelCaso]);

  // Diagnostics remotos (servidor R): balance estricto de begin/end, regex
  // de names, refs de catálogos, slug de form_id. Se invocan debounced ~1s
  // tras cualquier edición. Usamos un useRef + useEffect para debouncear
  // sin librerías extras.
  // Los remotos llevan el formulario del que vinieron: al abrir otro, los del anterior no se pegan a sus filas
  // mientras llega la respuesta nueva.
  const [remoteState, setRemoteState] = useState<{ formId: string | null; items: BuilderDiagnostic[] }>({ formId: null, items: [] });
  const setRemoteDiagnostics = useCallback(
    (items: BuilderDiagnostic[], formId: string | null = activeFormIdRef.current) => setRemoteState({ formId, items }),
    [],
  );
  const remoteDiagnostics = remoteState.formId === activeFormId ? remoteState.items : SIN_DIAGNOSTICOS;
  const validateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validateRequestIdRef = useRef(0);

  useEffect(() => {
    if (!workbook) {
      setRemoteDiagnostics([]);
      return;
    }
    if (validateTimerRef.current) clearTimeout(validateTimerRef.current);
    validateTimerRef.current = setTimeout(() => {
      const requestId = ++validateRequestIdRef.current;
      const formIdPedido = activeFormIdRef.current;
      apiXlsformEditorValidate(workbook, formIdPedido)
        .then((result) => {
          // Si llegó otro request mientras este iba en vuelo, descartamos.
          if (requestId !== validateRequestIdRef.current) return;
          const remote: BuilderDiagnostic[] = (result.diagnostics ?? []).map(
            (d): BuilderDiagnostic => ({
              id: d.id,
              level: d.level,
              title: d.title,
              detail: d.detail,
              rowIndex: d.rowIndex,
              catalogName: d.catalogName,
            }),
          );
          setRemoteDiagnostics(remote, formIdPedido);
        })
        .catch(() => {
          // Si el endpoint falla no rompemos la UI — los locales son suficientes.
          if (requestId === validateRequestIdRef.current) setRemoteDiagnostics([]);
        });
    }, 1000);
    return () => {
      if (validateTimerRef.current) clearTimeout(validateTimerRef.current);
    };
  }, [workbook, setRemoteDiagnostics]);

  // Una sola lista para el punto de la Estructura, el filtro «Con aviso» y la cabecera (I1): lo que el servidor
  // repite de lo local (con otra lectura de las listas o con otro id) no entra dos veces.
  // Lo que falta en la pregunta abierta en el Constructor es un pendiente hasta que se la deja o se exporta.
  const [exportadaConAbierta, setExportadaConAbierta] = useState<number | null>(null);
  const nodoAbierto = pestana === "constructor" && selection?.kind === "survey" && selection.rowIndex !== exportadaConAbierta
    ? structure?.byRow.get(selection.rowIndex) ?? null
    : null;
  const diagnostics = useMemo<BuilderDiagnostic[]>(
    () => conPendientes(fusionarDiagnosticos(localDiagnostics, remoteDiagnostics, expresionesLeidas(xlsformIndex)), nodoAbierto),
    [localDiagnostics, remoteDiagnostics, xlsformIndex, nodoAbierto],
  );
  // Marca de aviso en cada fila de la Estructura (C22). Contrato con la ficha: no cambiar la forma.
  const avisosPorFila = useMemo(() => {
    const out = new Map<number, AvisoFila[]>();
    for (const d of diagnostics) {
      if (d.rowIndex == null || (d.level === "info" && !d.pendiente)) continue;
      const lista = out.get(d.rowIndex) ?? [];
      lista.push({ nivel: d.pendiente || d.level === "info" ? "pendiente" : d.level, titulo: d.title });
      out.set(d.rowIndex, lista);
    }
    return out as ReadonlyMap<number, AvisoFila[]>;
  }, [diagnostics]);
  useActivePublicationRefresh(workbook ? activeFormId : null, lastSavedAt, refreshBackendFormIndex);
  const listasPanel = useListasOpcionesPanel();
  // 2026-10-16: el catálogo es la pestaña «Listas de opciones». Lo que abría el panel lateral o el diálogo lleva ahí,
  // y un enlace viejo con `?panel=catalogos` o `?panel=listas-opciones` aterriza en la pestaña.
  const abrirPestanaListas = useCallback(() => irPestana("opciones"), [irPestana]);
  // Pregunta desde cuya ficha se abrió Listas de opciones: vale mientras se esté ahí.
  const [preguntaDeLista, setPreguntaDeLista] = useState<string | null>(null);
  useEffect(() => {
    if (pestana === "constructor") setPreguntaDeLista(null);
  }, [pestana]);
  useEffect(() => {
    if (catalogosPanel.abierto || listasPanel.abierto) irPestana("opciones", { replace: true });
  }, [catalogosPanel.abierto, listasPanel.abierto, irPestana]);
  const escalasRepetidas = useMemo(() => contarEscalasRepetidas(workbook), [workbook]);
  // Cabecera de las pestañas de lista y detalle (auditoría estética F1, 2026-12-09): las de página completa la dibujan
  // ellas mismas porque llevan sus controles (Mapa, Probar, Vista, Resumen, Filtros, Versión impresa).
  const cabeceraDePagina = useMemo(
    () => cabeceraDePestanaLista(pestana, escalasRepetidas),
    [pestana, escalasRepetidas],
  );
  const suiteMetrics = useMemo(
    () => buildSuiteMetrics(structure, readyCatalogsCount, diagnostics),
    [structure, readyCatalogsCount, diagnostics],
  );
  // Lo que la cabecera anuncia, calculado una vez: Editor XLSForm, Cuestionario y Resumen leen el mismo estado.
  const publicacionActiva = activeFormId ? publicationUi.byFormId[activeFormId] ?? null : null;
  const revisionAlDia = usePublicacionAlDia(workbook, publicacionActiva, !dirty);
  const estadoCabecera = useMemo(
    () => deriveEditorHeaderStatus(diagnostics, publicacionActiva, source, { vacio: suiteMetrics.fields === 0, revisionAlDia }),
    [diagnostics, publicacionActiva, source, suiteMetrics.fields, revisionAlDia],
  );
  const movement = selection?.kind === "survey"
    ? getSiblingRows(structure, selection.rowIndex)
    : { prevRow: null as number | null, nextRow: null as number | null };
  const sectionBoundary = useMemo(
    () => buildSectionBoundaryState(structure, selectedNode),
    [structure, selectedNode],
  );

  useEffect(() => {
    if (!selectedTypeInfo?.listName) return;
    setCatalogFocus(selectedTypeInfo.listName);
  }, [selectedTypeInfo?.listName]);

  useEffect(() => {
    if (!catalogs.length) {
      setCatalogFocus(null);
      return;
    }
    if (catalogFocus && catalogs.some((catalog) => catalog.listName === catalogFocus)) return;
    setCatalogFocus(catalogs[0].listName);
  }, [catalogFocus, catalogs]);

  function resetMessages() {
    setError(null);
    setStatus("");
  }

  // Aplica un workbook como el formulario activo. Cuando `formId` viene dado
  // (switchToForm) reusa esa entrada; si no, crea una nueva con un uuid del
  // frontend. Con `register` (default para creaciones) registra el formulario
  // en el backend y lo activa; switchToForm pasa `register:false` porque ya
  // activó por su cuenta.
  const openWorkbookAsForm = useCallback(
    (
      next: XlsformEditorWorkbook,
      nextSource: XlsformFormSource,
      nextStatus: string,
      opts?: { formId?: string; register?: boolean; activate?: boolean; hallazgos?: Hallazgo[]; savedAt?: number },
    ): string => {
      // LOAD_FORM deja dirty=false. Sellamos (flush) cualquier
      // autosave pendiente del formulario ANTERIOR antes de cargar el nuevo —
      // así no perdemos sus últimas ediciones (persistence.cancel las perdería).
      persistence.flush();
      const formId = opts?.formId ?? newFormId();
      const loadedWorkbook = cloneWorkbook(next);
      // Rankings de un formulario anterior al 2026-12-03: sus textos de siempre pasan una vez a columnas propias.
      migrarTextosOrden(loadedWorkbook);
      const previo = historialAlAbrir(scopeKey(projectScope), formId, loadedWorkbook);
      dispatch({ type: "LOAD_FORM", formId, workbook: loadedWorkbook, historial: previo.historial, historialDescartado: previo.descartado });
      setSource(nextSource);
      cerrarExportXlsform();
      cerrarExportImpreso();
      setStatus(nextStatus);
      setRestoreOffer(null);
      // La pestaña no se resetea: es la dirección (un enlace a `?pestana=impreso`
      // abre el formulario restaurado en Impreso, no en el Constructor).
      setSmLogicRules(loadedWorkbook.surveyMonkeyLogic?.advanced_rules ?? loadedWorkbook.surveyMonkeyLogic?.rules ?? []);
      setSmVisualLogicRules(loadedWorkbook.surveyMonkeyLogic?.visual_rules ?? []);
      setSmLogicChoiceOverrides(loadedWorkbook.surveyMonkeyLogic?.choice_order_overrides ?? {});
      const sourceMeta = {
        sourceKind: nextSource.kind,
        sourceName: nextSource.original_name,
        source: nextSource,
      };
      // Un solo nombre: el de la biblioteca. `saveForm` lo re-deriva del form_title y, al abrir un
      // formulario existente, la cabecera mostraba ese otro nombre hasta que el índice del backend
      // lo devolvía segundos después. Al abrir se conserva el nombre que ya tenía la biblioteca.
      const nombreBiblioteca = opts?.register === false
        ? listForms(projectScope).find((f) => f.id === formId)?.name?.trim()
        : undefined;
      const savedAt = saveForm(projectScope, formId, loadedWorkbook, sourceMeta, opts?.savedAt);
      if (nombreBiblioteca) {
        const guardada = listForms(projectScope).find((f) => f.id === formId);
        if (guardada && guardada.name !== nombreBiblioteca) {
          upsertLibraryEntry(projectScope, { ...guardada, name: nombreBiblioteca });
        }
      }
      setActiveForm(projectScope, formId);
      // Abrir un formulario existente no es guardarlo: el chip queda en «Sin cambios»
      // hasta la primera edición. Solo una creación o un import sellan el guardado.
      if (savedAt != null && opts?.register !== false) {
        dispatch({ type: "MARK_SAVED", savedAt });
      }
      if (opts?.register !== false) {
        // Creación/import: registra el formulario en la colección del backend
        // y lo activa (re-deriva el espejo s$xlsform_state).
        void (async () => {
          try {
            await syncFormToBackend(formId, loadedWorkbook, {
              ...sourceMeta,
              hallazgos: opts?.hallazgos ?? [],
            });
            // En creación por lotes (Matriz PULSO con varias audiencias) NO se
            // activa cada formulario: eso dispara varias activaciones de fondo
            // que pueden sobrepasar al switchToForm final y dejar el espejo del
            // .pulso apuntando al formulario equivocado. El caller activa el
            // elegido al final (activate=false salta la activación aquí).
            if (opts?.activate !== false) {
              await apiXlsformFormActivate(formId);
            }
          } catch (err) {
            if (isFormLimitError(err)) {
              // Carrera contra el tope compartido: el guard cliente vio cupo
              // pero el backend ya estaba lleno (otra ventana/máquina). Revertimos
              // la creación local para no dejar un formulario fantasma y volvemos
              // al hub con un aviso amable en vez de un error crudo.
              const next = deleteForm(projectScope, formId);
              setForms(next.forms);
              dispatch({ type: "CLEAR" });
              resetMessages();
              toasts.push({
                kind: "info",
                title: `Límite de ${MAX_FORMS} formularios`,
                detail:
                  "Este proyecto ya alcanzó el máximo de formularios. Elimina uno para crear otro.",
                durationMs: 6000,
              });
              return;
            }
            // Resto de errores (red, sesión): lo local sigue intacto y
            // reintentará en el próximo autosave.
          }
        })();
      }
      setForms(listForms(projectScope));
      return formId;
    },
    [persistence, projectScope, dispatch, toasts, cerrarExportXlsform, cerrarExportImpreso],
  );

  // Wrapper retrocompatible: cada import/creación abre un formulario NUEVO.
  const loadWorkbook = useCallback(
    (
      next: XlsformEditorWorkbook,
      nextSource: XlsformFormSource,
      nextStatus: string,
      hallazgosForBackend?: Hallazgo[],
    ) => {
      openWorkbookAsForm(next, nextSource, nextStatus, { hallazgos: hallazgosForBackend });
    },
    [openWorkbookAsForm],
  );

  const { oferta: copiaDelEquipo, revisar: revisarCopia, cerrar: cerrarCopia } = useCopiaDelEquipo(projectScope);
  const recuperarCopia = useCallback(() => {
    // Entra como una edición: el autosave la lleva al motor y el proyecto queda sin guardar.
    if (copiaDelEquipo) dispatch({ type: "SET", workbook: cloneWorkbook(copiaDelEquipo.copia.workbook) });
    cerrarCopia();
  }, [cerrarCopia, copiaDelEquipo]);

  // Salta a otro formulario de la biblioteca: sella el actual (flush),
  // lo activa en el backend, baja su workbook (local + .pulso reconciliados)
  // y lo hidrata. El undo/redo del anterior se descarta (ya quedó persistido).
  const switchToForm = useCallback(
    async (id: string): Promise<void> => {
      if (!id || id === activeFormIdRef.current) return;
      persistence.flush();
      try {
        await apiXlsformFormActivate(id);
      } catch {
        // ignore — seguimos con lo local; la activación reintenta al reabrir.
      }
      const local = loadForm(projectScope, id);
      let remote: PersistedSnapshot | null = null;
      let remoteHallazgos: Hallazgo[] = [];
      try {
        const r = await apiXlsformFormGet(id);
        if (r.form) {
          remote = {
            workbook: r.form.workbook,
            savedAt: r.form.saved_at,
            sourceName: r.form.source?.original_name ?? null,
            sourceKind: r.form.source?.kind ?? null,
            source: r.form.source,
            hallazgos: r.form.hallazgos,
          };
          remoteHallazgos = r.form.hallazgos;
        }
      } catch {
        // ignore — reconciliamos solo con lo local.
      }
      const abreElProyecto = revisarCopia(id, local, remote);
      const reconciled = reconcileSnapshotWithBackend(abreElProyecto ? null : local, remote);
      if (!reconciled) {
        toasts.push({
          kind: "danger",
          title: "No se pudo abrir el formulario",
          detail: "No encontramos el contenido de ese formulario ni localmente ni en el proyecto.",
        });
        refreshForms();
        return;
      }
      setHallazgos(reconciled === remote ? remoteHallazgos : []);
      openWorkbookAsForm(
        reconciled.workbook,
        reconciled.source ?? {
          kind: reconciled.sourceKind,
          original_name: reconciled.sourceName,
        },
        "Cambiaste de formulario.",
        { formId: id, register: false, savedAt: reconciled.savedAt },
      );
    },
    [persistence, projectScope, openWorkbookAsForm, refreshForms, revisarCopia, toasts],
  );

  useEffect(() => {
    switchToFormRef.current = switchToForm;
  }, [switchToForm]);

  // Duplicar desde la tarjeta (E7, 2026-12-01): la copia es un formulario nuevo de la biblioteca y queda abierta.
  const onDuplicateForm = useCallback(
    async (id: string) => {
      if (blockUntilRestoreDecision("duplicar un formulario") || blockIfAtFormLimit()) return;
      persistence.flush();
      let snap = loadForm(projectScope, id);
      if (!snap) {
        try {
          const r = await apiXlsformFormGet(id);
          if (r.form) snap = { workbook: r.form.workbook, savedAt: r.form.saved_at, sourceName: r.form.source?.original_name ?? null, sourceKind: r.form.source?.kind ?? null, source: r.form.source };
        } catch {
          // sin copia remota: se avisa abajo.
        }
      }
      if (!snap) {
        toasts.push({ kind: "danger", title: "No se pudo duplicar el formulario", detail: "No encontramos su contenido ni localmente ni en el proyecto." });
        return;
      }
      const nombre = listForms(projectScope).find((f) => f.id === id)?.name ?? "";
      openWorkbookAsForm(
        workbookDuplicado(snap.workbook, nombre),
        snap.source ?? { kind: snap.sourceKind, original_name: snap.sourceName },
        "Formulario duplicado.",
      );
      refreshForms();
    },
    [blockUntilRestoreDecision, blockIfAtFormLimit, persistence, projectScope, openWorkbookAsForm, refreshForms, toasts],
  );

  const updateWorkbook = useCallback(
    (mutator: (draft: XlsformEditorWorkbook) => void) => {
      if (!workbook) return;
      const draft = cloneWorkbook(workbook);
      mutator(draft);
      dispatch({ type: "SET", workbook: draft });
      cerrarExportXlsform();
    },
    [workbook, cerrarExportXlsform],
  );

  const tieneRespuestas = useCallback((id: string) => publicationUi.byFormId[id]?.con_respuestas ?? true, [publicationUi.byFormId]);
  const alGuardarOtros = useCallback(() => {
    refreshForms();
    void refreshBackendFormIndex().catch(() => undefined);
  }, [refreshForms, refreshBackendFormIndex]);
  const versionNueva = useVersionNueva({
    forms,
    activo: { id: activeFormId, workbook },
    abrir: switchToForm,
    poner: (nuevo) => dispatch({ type: "SET", workbook: nuevo }),
    alTerminar: refreshForms,
    toasts,
  });

  // Descartar el snapshot ofrecido al montar y empezar de cero. Limpia
  // el bucket del proyecto actual — los snapshots de otros proyectos
  // quedan intactos.
  const dismissRestoreOffer = useCallback(() => {
    persistence.cancel();
    setRestoreOffer(null);
    clearSnapshot(projectScope);
    void clearSnapshotFromBackend();
  }, [persistence, projectScope]);

  // Aceptar el snapshot ofrecido y restaurarlo como workbook actual.
  const acceptRestoreOffer = useCallback(() => {
    const snap = restoreOffer;
    if (!snap) return;
    loadWorkbook(
      snap.workbook,
      snap.source ?? { kind: snap.sourceKind ?? null, original_name: snap.sourceName ?? null },
      "Continuamos con el formulario guardado en este proyecto.",
    );
  }, [restoreOffer, loadWorkbook]);

  function blockUntilRestoreDecision(actionLabel: string): boolean {
    if (!restoreOffer || workbook) return false;
    const detail =
      "Primero continúa el formulario guardado o descarta ese guardado. Así evitamos abrir otro flujo encima de una recuperación pendiente.";
    setStatus(detail);
    toasts.push({
      kind: "warn",
      title: `Antes de ${actionLabel}`,
      detail,
      durationMs: 7000,
    });
    return true;
  }

  function abrirImportado(importado: ArchivoImportado) {
    if (blockIfAtFormLimit()) return;
    loadWorkbook(
      importado.workbook,
      importado.source,
      `Abrimos ${importado.archivo} para trabajarlo como constructor de formulario dentro de Prosecnur.`
    );
    setSmLogicRules([]);
    setSmVisualLogicRules([]);
    setSmLogicChoiceOverrides({});
    toasts.push({
      kind: "success",
      title: "Borrador importado como nuevo",
      detail: `Abrimos ${importado.archivo} como un formulario nuevo. Revisa lógica y público antes de publicar.`,
    });
    const idiomas = avisoDeIdiomas(importado.workbook);
    if (idiomas) toasts.push({ kind: "info", title: "Cuestionario en varios idiomas", detail: idiomas });
  }

  async function onImportXls(file?: File) {
    if (!file) return;
    if (blockUntilRestoreDecision("importar otro XLSForm")) {
      if (xlsInputRef.current) xlsInputRef.current.value = "";
      return;
    }
    // Con el estudio lleno se puede actualizar un cuestionario, pero no agregar otro.
    if (!forms.length && blockIfAtFormLimit()) return;
    resetMessages();
    setBusy(`Importando ${file.name}…`);
    try {
      const up = await apiUpload(file, "xlsform");
      const out = await apiXlsformEditorImport(up.file_id);
      if (isMatrizPulsoImport(out)) {
        // No es un XLSForm: es una Matriz PULSO IAC-CINDA. En vez de cargar un
        // workbook, pedimos al usuario elegir audiencias y generamos un
        // formulario por cada una en el paso siguiente.
        if (blockIfAtFormLimit()) return;
        if (out.audiences.length === 0) {
          const detail = "Detectamos una matriz PULSO pero sin columnas de audiencia reconocibles.";
          setError({ titulo: "Matriz PULSO sin audiencias", detalle: detail });
          toasts.push({ kind: "warn", title: "Matriz PULSO sin audiencias", detail });
          return;
        }
        setMatrizPulsoDialog({
          fileId: up.file_id,
          fileName: out.original_name ?? file.name,
          audiences: out.audiences,
        });
        return;
      }
      const importado = { workbook: out.workbook, source: out.source, archivo: file.name };
      if (await versionNueva.buscar(importado)) return;
      abrirImportado(importado);
    } catch (e: unknown) {
      setError(errorDeImportacion(file, e));
    } finally {
      setBusy("");
      if (xlsInputRef.current) xlsInputRef.current.value = "";
    }
  }

  async function onAbrirInstrumentoDelEstudio() {
    if (!instrumentoDelEstudio || blockUntilRestoreDecision("abrir el instrumento del estudio") || blockIfAtFormLimit()) return;
    resetMessages();
    setAbriendoInstrumento(true);
    try {
      const out = await apiXlsformEditorImportInstrumentoEstudio();
      const nombre = instrumentoDelEstudio.nombre || "el instrumento del estudio";
      loadWorkbook(out.workbook, out.source, `Abrimos ${nombre}, el instrumento del estudio.`);
      toasts.push({ kind: "success", title: "Instrumento del estudio abierto", detail: `${nombre} queda en la biblioteca como un formulario más.` });
    } catch (e: unknown) {
      setError({ titulo: "No se pudo abrir el instrumento del estudio", detalle: (e as Error).message });
    } finally {
      setAbriendoInstrumento(false);
    }
  }

  function onImportSurveyMonkey() {
    if (blockUntilRestoreDecision("traducir SurveyMonkey")) return;
    if (blockIfAtFormLimit()) return;
    resetMessages();
    smImportPanel.abrir();
  }

  // Confirmación del diálogo de Matriz PULSO: por cada audiencia elegida pide al
  // backend el workbook y lo registra como formulario propio en la biblioteca.
  // Respeta el tope del proyecto (crea hasta el cupo libre) y activa el primero.
  async function onMatrizPulsoConfirm(selectedAudiences: string[]) {
    const dialog = matrizPulsoDialog;
    if (!dialog) return;
    const plan = planMatrizPulsoForms(selectedAudiences, forms.length, MAX_FORMS);
    if (plan.toCreate.length === 0) {
      toasts.push({
        kind: "warn",
        title: `Límite de ${MAX_FORMS} formularios`,
        detail:
          "Este proyecto ya alcanzó el máximo de formularios. Elimina uno para generar los de la matriz.",
        durationMs: 6000,
      });
      return;
    }
    setMatrizPulsoSubmitting(true);
    resetMessages();
    setBusy(`Generando ${plan.toCreate.length} formulario(s) de la matriz PULSO…`);
    const createdIds: string[] = [];
    const scaleNotes: string[] = [];
    const failed: string[] = [];
    try {
      for (const audience of plan.toCreate) {
        try {
          const res = await apiXlsformEditorImportMatrizPulso(dialog.fileId, audience);
          const formId = openWorkbookAsForm(
            res.workbook,
            { kind: "matriz_pulso", original_name: `${dialog.fileName} (${audience})` },
            `Generamos el formulario de ${audience} desde la matriz PULSO.`,
            // Guarda cada formulario sin activarlo; el switchToForm de abajo
            // activa solo el primero, evitando la carrera de activaciones.
            { activate: false },
          );
          createdIds.push(formId);
          const detailParts: string[] = [];
          if (res.summary.n_acuerdo != null) detailParts.push(`${res.summary.n_acuerdo} de acuerdo`);
          if (res.summary.n_satisfaccion != null) detailParts.push(`${res.summary.n_satisfaccion} de satisfacción`);
          if (res.summary.scale_inferred || detailParts.length > 0) {
            scaleNotes.push(
              `${audience}: escala inferida${detailParts.length ? ` — ${detailParts.join(", ")}` : ""}`,
            );
          }
        } catch {
          failed.push(audience);
        }
      }
    } finally {
      setMatrizPulsoSubmitting(false);
      setBusy("");
    }
    // Activa el primero generado para dejar al usuario dentro de un formulario.
    if (createdIds.length > 0) {
      await switchToForm(createdIds[0]);
    }
    setSmLogicRules([]);
    setSmVisualLogicRules([]);
    setSmLogicChoiceOverrides({});
    setMatrizPulsoDialog(null);
    if (createdIds.length > 0) {
      toasts.push({
        kind: "success",
        title: `Matriz PULSO: ${createdIds.length} formulario${createdIds.length === 1 ? "" : "s"}`,
        detail: `Generamos ${plan.toCreate.slice(0, createdIds.length).join(", ")} desde ${dialog.fileName}.`,
      });
    }
    if (scaleNotes.length > 0) {
      toasts.push({
        kind: "info",
        title: "Escala inferida — revísala",
        detail: `${scaleNotes.join("; ")}. Revisa las preguntas antes de publicar.`,
        durationMs: 8000,
      });
    }
    if (plan.capped) {
      toasts.push({
        kind: "warn",
        title: `Límite de ${MAX_FORMS} formularios`,
        detail: `Sin generar: ${plan.skipped.join(", ")}. Elimina formularios para generar el resto.`,
        durationMs: 7000,
      });
    }
    if (failed.length > 0) {
      toasts.push({
        kind: "danger",
        title: "Algunas audiencias fallaron",
        detail: `No pudimos generar: ${failed.join(", ")}.`,
      });
    }
  }

  // Callback del modal cuando completa con éxito (ya con o sin reglas aplicadas)
  async function onSurveyMonkeyImportComplete(payload: {
    workbook: XlsformEditorWorkbook;
    source: XlsformFormSource;
    hallazgos: Hallazgo[];
    surveyMonkeyRules?: ConfirmedRule[];
    surveyMonkeyVisualRules?: SurveyMonkeyVisualLogicRule[];
    surveyMonkeyChoiceOverrides?: Record<string, string[]>;
    surveyMonkeyChoiceCodeMaps?: ChoiceCodeMap[];
  }) {
    const fileName = payload.source.original_name ?? "SurveyMonkey API";
    const choiceCodeMaps = payload.surveyMonkeyChoiceCodeMaps ?? payload.workbook.surveyMonkeyLogic?.choice_code_maps ?? [];
    const workbookDraft = workbookWithSurveyMonkeyLogic(
      payload.workbook,
      payload.surveyMonkeyRules ?? [],
      payload.surveyMonkeyVisualRules ?? [],
      payload.surveyMonkeyChoiceOverrides ?? {},
      choiceCodeMaps,
    );
    const refreshedRules = await refreshSurveyMonkeyAdvancedRules(
      payload.surveyMonkeyRules ?? [],
      workbookDraft,
      payload.surveyMonkeyChoiceOverrides ?? {},
    );
    const workbookWithLogic = workbookWithSurveyMonkeyLogic(
      payload.workbook,
      refreshedRules,
      payload.surveyMonkeyVisualRules ?? [],
      payload.surveyMonkeyChoiceOverrides ?? {},
      choiceCodeMaps,
    );
    smImportPanelRef.current.cerrar();
    setHallazgos(payload.hallazgos);
    loadWorkbook(
      workbookWithLogic,
      payload.source,
      payload.hallazgos.length > 0
        ? `Tradujimos ${fileName} y aplicamos tu lógica. Hay ${payload.hallazgos.length} hallazgo(s) para revisar.`
        : `Tradujimos ${fileName} a un constructor editable.`,
      payload.hallazgos,
    );
    toasts.push({
      kind: "success",
      title: "Traducción completada",
      detail:
        payload.hallazgos.length > 0
          ? `${fileName} traducido — revisa los hallazgos del validador.`
          : `${fileName} ahora es un XLSForm editable.`,
    });
  }

  async function applySurveyMonkeyLogicFromEditor() {
    if (!workbook || !activeFormId) return;
    const isReviewConfirmation = logicReviewFormId === activeFormId;
    const visualText = compileVisualLogicRules(smVisualLogicRules);
    const advancedText = smLogicRules.map((r) => r.texto).join("\n");
    const reglasText = [visualText, advancedText].filter((part) => part.trim()).join("\n");
    if (!reglasText.trim() && !isReviewConfirmation) {
      toasts.push({
        kind: "warn",
        title: "Sin lógica configurada",
        detail: "Configura al menos un salto visual o una regla avanzada antes de aplicar.",
      });
      return;
    }
    setBusy(isReviewConfirmation ? "Guardando la revisión de lógica…" : "Aplicando lógica SurveyMonkey…");
    try {
      let nextWorkbook = workbook;
      let refreshedRules = smLogicRules;
      if (reglasText.trim()) {
        const choiceCodeMaps = choiceCodeMapsWithOverrides(
          workbook,
          smLogicChoiceOverrides,
          workbook.surveyMonkeyLogic?.choice_code_maps ?? [],
        );
        const result = await apiXlsformEditorSmApplyLogic(
          workbook,
          reglasText,
          {},
          smLogicChoiceOverrides,
          source?.original_name ?? "XLSForm actual",
          choiceCodeMaps,
          true,
        );
        refreshedRules = await refreshSurveyMonkeyAdvancedRules(
          smLogicRules,
          workbookWithSurveyMonkeyLogic(result.workbook, smLogicRules, smVisualLogicRules, smLogicChoiceOverrides, choiceCodeMaps),
          smLogicChoiceOverrides,
        );
        nextWorkbook = workbookWithSurveyMonkeyLogic(
          result.workbook,
          refreshedRules,
          smVisualLogicRules,
          smLogicChoiceOverrides,
          choiceCodeMaps,
        );
      }
      setSmLogicRules(refreshedRules);
      if (isReviewConfirmation) {
        const confirmed = await persistAndConfirmFormLogic(
          activeFormId,
          nextWorkbook,
          source,
          hallazgos,
        );
        if (!confirmed) return;
        setLogicReviewFormId(null);
      } else {
        dispatch({ type: "SET", workbook: nextWorkbook });
        cerrarExportXlsform();
        toasts.push({
          kind: "success",
          title: "Lógica SurveyMonkey recalculada",
          detail: "Los saltos del modal reemplazaron la lógica previa en los destinos afectados.",
        });
      }
      smLogicPanelRef.current.cerrar();
    } catch {
      toasts.push({
        kind: "danger",
        title: "No se pudo aplicar la lógica",
        detail: "Revisa la sesión del proyecto e inténtalo nuevamente. Tus cambios siguen abiertos en el editor.",
      });
    } finally {
      setBusy("");
    }
  }

  function updateSurveyMonkeyLogicDraft(
    nextRules: ConfirmedRule[],
    nextVisualRules = smVisualLogicRules,
    nextOverrides = smLogicChoiceOverrides,
    nextChoiceCodeMaps = workbook?.surveyMonkeyLogic?.choice_code_maps ?? [],
  ) {
    setSmLogicRules(nextRules);
    setSmVisualLogicRules(nextVisualRules);
    setSmLogicChoiceOverrides(nextOverrides);
    if (!workbook) return;
    dispatch({
      type: "SET",
      workbook: workbookWithSurveyMonkeyLogic(workbook, nextRules, nextVisualRules, nextOverrides, nextChoiceCodeMaps),
    });
    cerrarExportXlsform();
  }

  function updateSurveyMonkeyOverridesDraft(nextOverrides: Record<string, string[]>, nextChoiceCodeMaps?: ChoiceCodeMap[]) {
    const choiceCodeMaps = nextChoiceCodeMaps ?? workbook?.surveyMonkeyLogic?.choice_code_maps ?? [];
    updateSurveyMonkeyLogicDraft(smLogicRules, smVisualLogicRules, nextOverrides, choiceCodeMaps);
    if (!workbook || smLogicRules.length === 0) return;

    const workbookForRefresh = workbookWithSurveyMonkeyLogic(
      workbook,
      smLogicRules,
      smVisualLogicRules,
      nextOverrides,
      choiceCodeMaps,
    );
    void refreshSurveyMonkeyAdvancedRules(smLogicRules, workbookForRefresh, nextOverrides).then((refreshedRules) => {
      if (JSON.stringify(refreshedRules) === JSON.stringify(smLogicRules)) return;
      updateSurveyMonkeyLogicDraft(refreshedRules, smVisualLogicRules, nextOverrides, choiceCodeMaps);
    });
  }

  function updateSurveyMonkeyVisualRulesDraft(nextVisualRules: SurveyMonkeyVisualLogicRule[]) {
    updateSurveyMonkeyLogicDraft(smLogicRules, nextVisualRules, smLogicChoiceOverrides);
  }

  function pdfFilenameFromSource(name: string | null | undefined): string {
    return cleanFilename(name)
      .replace(/_editado\.xlsx$/i, "_papel.pdf")
      .replace(/\.xlsx$/i, ".pdf");
  }

  function wordFilenameFromSource(name: string | null | undefined): string {
    return cleanFilename(name)
      .replace(/_editado\.xlsx$/i, "_papel.docx")
      .replace(/\.xlsx$/i, ".docx");
  }

  // ADR 0133: el export va por el kit de entregables. El motor nombra el archivo y, si el catálogo lo permite, lo
  // copia en `Entregables\Formularios`; si no, el kit lo descarga. El resultado (o el fallo) sale en el contenedor
  // anclado bajo "Exportar": sin panel "Procesando", sin panel "XLSForm listo" y sin avisos con "Descargar".
  async function onExport() {
    if (!workbook) return;
    resetMessages();
    if (selection?.kind === "survey") setExportadaConAbierta(selection.rowIndex);
    const exportableWorkbook = { ...workbook, diagnostico: null };
    const resultado = await exportacionXlsform.ejecutar(() => apiXlsformEditorExport(
      exportableWorkbook,
      cleanFilename(source?.original_name),
      normalizeXlsformFormSource(source),
      { include_app_columns: includeAppColumns },
    ));
    if (!resultado.ok) return;
    // Exportar no espera los 2 s del autosave. Queda como guardado cuando el motor lo confirme.
    persistence.flush();
  }

  // El impreso (PDF o Word) es un job: el kit lo sigue y pinta su avance en el bloque de la pestaña Impreso.
  async function onExportForm(
    format: "pdf" | "word" = "pdf",
    exportOptions: XlsformPaperExportOptions = {},
  ) {
    if (!workbook) return;
    resetMessages();
    // El papel lleva las versiones de cada experimento al azar y cada par de conjoint con un sorteo de ejemplo (E8c).
    const exportableWorkbook = paraPapel({ ...workbook, diagnostico: null });
    const isWord = format === "word";
    const exportFn = isWord ? apiXlsformEditorExportWord : apiXlsformEditorExportPdf;
    const filename = isWord
      ? wordFilenameFromSource(source?.original_name)
      : pdfFilenameFromSource(source?.original_name);
    await exportacionImpresa.exportar(format, () => exportFn(exportableWorkbook, filename, exportOptions));
  }

  // Vuelve al hub (biblioteca de formularios) sin perder la colección: sella
  // el formulario abierto y despacha CLEAR. El conmutador del toolbar y —en
  // Oleada 3— el hub usan esto para "Ver todos".
  function onBackToHub() {
    const formId = activeFormIdRef.current;
    hubElegidoRef.current = true;
    // La biblioteca no es una pestaña del formulario: se quitan su `form_id`,
    // su `pestana` y su `foco`, o recargar reabriría el formulario.
    const hub = new URLSearchParams(searchConFormId(location.search, null));
    hub.delete("pestana");
    hub.delete("foco");
    const hubSearch = hub.toString() ? `?${hub.toString()}` : "";
    if (hubSearch !== location.search) {
      navigate({ pathname: location.pathname, search: hubSearch }, { replace: true });
    }
    const currentWorkbook = workbookRef.current;
    persistence.flush();
    resetMessages();
    dispatch({ type: "CLEAR" });
    refreshForms();
    if (formId && currentWorkbook) {
      void syncFormToBackend(formId, currentWorkbook, {
        sourceKind: source?.kind ?? null,
        sourceName: source?.original_name ?? null,
        source,
        hallazgos,
      })
        .then(refreshBackendFormIndex)
        .catch(() => refreshBackendFormIndex().catch(() => undefined));
    } else {
      void refreshBackendFormIndex().catch(() => undefined);
    }
  }

  // Guard del tope de 6: avisa con un toast amable y bloquea la creación. Se
  // llama al inicio de cada vía (nuevo en blanco / importar XLSForm / traducir
  // SurveyMonkey). Devuelve `true` si ya no hay cupo.
  function blockIfAtFormLimit(): boolean {
    if (canCreateForm) return false;
    // Queda a la vista hasta cerrarlo: la importación no siguió y la salida está en la biblioteca.
    toasts.push({
      kind: "info",
      title: `${forms.length} de ${MAX_FORMS} formularios`,
      detail: "Elimina uno para agregar otro.",
      durationMs: 0,
      ...(workbook ? { action: { label: "Ir a la biblioteca", onClick: onBackToHub } } : {}),
    });
    return true;
  }

  async function onNewWorkbook() {
    if (blockUntilRestoreDecision("empezar otro formulario")) return;
    if (blockIfAtFormLimit()) return;
    if (!(await seguirSiConfirma(dirty, CONFIRMAR_FORMULARIO_NUEVO))) return;
    resetMessages();
    loadWorkbook(
      createBlankWorkbook(),
      { kind: null, original_name: null },
      "Creamos una base limpia para diseñar el formulario desde una interfaz guiada."
    );
  }

  function updateSurveyField(rowIndex: number, field: string, value: string) {
    updateWorkbook((draft) => {
      // Si se está renombrando una pregunta (`name`), debemos también
      // actualizar TODAS las referencias `${oldName}` que existan en
      // las columnas con expresiones (relevant/constraint/calculation/
      // choice_filter/default/label/hint/repeat_count/...). Sin esto
      // un rename rompe lógica silenciosamente — bug latente que el
      // usuario reportó como crítico.
      //
      // El refactor solo se aplica cuando el rename es VÁLIDO (regex
      // de XLSForm name) y no es un duplicado, para no propagar
      // estados intermedios mientras el usuario está tipeando. Heurística
      // pragmática: si el nuevo valor matchea regex y el viejo también,
      // se aplica.
      if (field === "name") {
        const oldName = getCell(draft.survey, rowIndex, "name");
        const newName = value;
        const NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
        if (
          oldName &&
          newName &&
          oldName !== newName &&
          NAME_RE.test(oldName) &&
          NAME_RE.test(newName)
        ) {
          // Antes de aplicar el rename, propagamos referencias.
          const cellsChanged = replaceVarReferences(
            draft.survey,
            oldName,
            newName,
            [...SURVEY_COLUMNS_WITH_VAR_REFS],
          ) + replaceVarReferences(draft.choices, oldName, newName, [...CHOICES_COLUMNS_WITH_VAR_REFS]);
          if (cellsChanged > 0) {
            // El toast se dispara fuera del updater (no dentro del
            // callback de immer). Lo guardamos para post-dispatch.
            queueMicrotask(() => {
              toasts.push({
                kind: "info",
                title: "Referencias actualizadas",
                detail: `${cellsChanged} ${cellsChanged === 1 ? "celda" : "celdas"} con \${${oldName}} → \${${newName}}.`,
              });
            });
          }
        }
      }
      setCell(draft.survey, rowIndex, field, value);
    });
  }

  function updateSurveyFields(rowIndex: number, updates: Record<string, string>) {
    updateWorkbook((draft) => {
      for (const [field, value] of Object.entries(updates)) {
        setCell(draft.survey, rowIndex, field, value);
      }
    });
  }

  function updateSettingsField(field: string, value: string) {
    updateWorkbook((draft) => {
      if (!draft.settings.rows.length) {
        draft.settings.rows.push(new Array(draft.settings.columns.length).fill(""));
      }
      if (field === "default_language") cambiarIdiomaPrincipal(draft, value);
      setCell(draft.settings, 0, field, value);
    });
  }

  // Editor XLSForm: celdas, filas y columnas en bruto (state/manejadoresHojas.ts).
  function avisarCodigoEnCitas(cambiadas: number, viejo: string, nuevo: string) {
    toasts.push({ kind: "info", ...avisoCodigoEnCitas(cambiadas, viejo, nuevo) });
  }
  const deshacer = () => { recordarElegida.current(); dispatch({ type: "UNDO" }); };
  const sugerencias = useMemo(
    () => (workbook ? revisarContenido(workbook, publicacionActiva?.con_respuestas ?? true) : []),
    [workbook, publicacionActiva?.con_respuestas],
  );
  const contenido = {
    sugerencias,
    onAplicar: updateWorkbook,
    onOmitir: (clave: string) => updateWorkbook((draft) => omitirSugerencia(draft, clave)),
    onIrAFila: irAFila,
  };
  const { sheetsUpdateCell, sheetsUpdateCells, aplicarArreglo, sheetsAddRow, sheetsDeleteRow, sheetsMoveRow, sheetsAddColumn, sheetsDeleteColumn } = crearManejadoresHojas(
    updateWorkbook,
    (cambiadas, anterior, nuevo) =>
      toasts.push({
        kind: "info",
        title: "Referencias actualizadas",
        detail: `${cambiadas} ${cambiadas === 1 ? "celda" : "celdas"} con \${${anterior}} → \${${nuevo}}.`,
      }),
    avisarCodigoEnCitas,
  );

  function updateQuestionType(rowIndex: number, nextBaseType: string) {
    updateWorkbook((draft) => {
      const record = rowToRecord(draft.survey, rowIndex);
      const currentType = parseType(record.type ?? "");
      const nextListName = (nextBaseType === "select_one" || nextBaseType === "select_multiple")
        ? (currentType.listName || `lista_${slug(record.name || record.label || "opcion")}`)
        : "";
      setCell(draft.survey, rowIndex, "type", buildType(nextBaseType, nextListName, currentType.orOther));
    });
  }

  function assignCatalogToQuestion(rowIndex: number, listName: string) {
    updateWorkbook((draft) => {
      const record = rowToRecord(draft.survey, rowIndex);
      const currentType = parseType(record.type ?? "");
      const base = currentType.base === "select_multiple" ? "select_multiple" : "select_one";
      setCell(draft.survey, rowIndex, "type", buildType(base, listName, currentType.orOther));
    });
    setCatalogFocus(listName);
  }

  function createCatalog(assignToSelected = false) {
    if (!workbook) return;
    const baseName = slug(selectedNode?.name || selectedNode?.label || "catalogo", "catalogo");
    let nextName = `cat_${baseName}`;
    let i = 2;
    const existing = new Set(catalogs.map((catalog) => catalog.listName));
    while (existing.has(nextName)) {
      nextName = `cat_${baseName}_${i}`;
      i += 1;
    }

    updateWorkbook((draft) => {
      if (!assignToSelected) {
        insertRecord(draft.choices, draft.choices.rows.length, {
          list_name: nextName,
          name: "opcion_1",
          label: "Nueva opción 1",
        });
      }
      if (assignToSelected && selection?.kind === "survey") {
        const record = rowToRecord(draft.survey, selection.rowIndex);
        const currentType = parseType(record.type ?? "");
        const base = currentType.base === "select_multiple" ? "select_multiple" : "select_one";
        setCell(draft.survey, selection.rowIndex, "type", buildType(base, nextName, currentType.orOther));
      }
    });

    setCatalogFocus(nextName);
  }

  function renameCatalog(oldListName: string, nextListNameRaw: string) {
    const nextListName = slug(nextListNameRaw, "catalogo");
    if (!nextListName || nextListName === oldListName) return;
    if (catalogs.some((catalog) => catalog.listName === nextListName)) {
      setError({ titulo: "No se creó la lista", detalle: `Ya existe una lista llamada "${nextListName}".` });
      return;
    }
    setError(null);
    updateWorkbook((draft) => {
      const listCol = ensureColumn(draft.choices, "list_name");
      draft.choices.rows = draft.choices.rows.map((row) => {
        const next = [...row];
        if ((next[listCol] ?? "") === oldListName) next[listCol] = nextListName;
        return next;
      });
      const typeCol = ensureColumn(draft.survey, "type");
      draft.survey.rows = draft.survey.rows.map((row) => {
        const next = [...row];
        const typeInfo = parseType(next[typeCol] ?? "");
        if (typeInfo.listName === oldListName && (typeInfo.base === "select_one" || typeInfo.base === "select_multiple")) {
          next[typeCol] = buildType(typeInfo.base, nextListName, typeInfo.orOther);
        }
        return next;
      });
    });
    setCatalogFocus(nextListName);
    // La lista abierta se lee del `foco` de la dirección: si no sigue al nombre nuevo, la pestaña cae en la primera lista.
    if (pestanaEditor.foco === oldListName) fijarFocoEnSitio(nextListName);
  }

  function updateSectionKind(rowIndex: number, nextKind: "begin_group") {
    // Convierte una fila en apertura de sección SIN crear el cierre
    // automáticamente: el cierre es una pieza que el usuario coloca donde
    // decide (add "Cerrar sección"). Si la fila ya pertenecía a una sección
    // con cierre, ese cierre se mantiene tal cual.
    updateWorkbook((draft) => {
      setCell(draft.survey, rowIndex, "type", nextKind);
    });
  }

  function toggleRequired(rowIndex: number, nextChecked: boolean) {
    updateWorkbook((draft) => {
      setCell(draft.survey, rowIndex, "required", nextChecked ? "yes" : "");
    });
  }

  function addQuestion(
    nextBaseType = "text",
    afterRowIndex?: number | null,
    reuseListName?: string,
    indiceFijo?: number,
    /** Celdas con las que nace la fila (el texto de un ejemplo de Cálculos): van en la misma escritura. */
    celdas?: Record<string, string>,
  ): string | null {
    if (!workbook) return null;
    // "Ordenar opciones" nace como tabla de lugares: selección múltiple con `pulso_orden = tabla` (ordenTabla/).
    const orden = nextBaseType === BASE_ORDENAR;
    if (orden) nextBaseType = "select_multiple";
    // Si nos pasan un override (ej. desde el AddBetween del lienzo único),
    // calculamos el índice como si la selección fuera ese row — eso lleva
    // la inserción justo después, respetando límites de sección.
    const overrideSelection: BuilderSelection | null =
      afterRowIndex != null ? { kind: "survey", rowIndex: afterRowIndex } : selection;
    const insertionIndex = indiceFijo ?? resolveInsertionIndex(structure, overrideSelection, workbook.survey);
    // Un cálculo se nombra como cálculo (M5): `pregunta_N` no dice nada en la base ni en la pestaña Cálculos.
    const nextName = codigoNuevo(workbook, structure, nextBaseType);
    const isSelect = nextBaseType === "select_one" || nextBaseType === "select_multiple";
    // Para selects: si el usuario eligió "reusar lista existente" desde
    // el AddBetween, vinculamos la pregunta a ese listName. Si no,
    // generamos una lista nueva vacía con nombre único basado en la
    // pregunta; las opciones se agregan explícitamente desde el lienzo o
    // el editor de catálogos, sin filas placeholder en `choices`.
    let listName = "";
    if (isSelect) {
      const existing = new Set(catalogs.map((c) => c.listName));
      if (reuseListName && existing.has(reuseListName)) {
        listName = reuseListName;
      } else {
        let candidate = `lista_${nextName}`;
        let i = 2;
        while (existing.has(candidate)) {
          candidate = `lista_${nextName}_${i}`;
          i += 1;
        }
        listName = candidate;
      }
    }
    updateWorkbook((draft) => {
      insertRecord(draft.survey, insertionIndex, {
        type: buildType(nextBaseType, listName),
        name: nextName,
        label: ETIQUETA_PREGUNTA_NUEVA,
        hint: "",
        required: "",
        relevant: "",
        constraint: "",
        calculation: "",
        choice_filter: "",
        appearance: "",
        ...(orden ? CELDAS_ALTA_ORDEN : {}),
        ...(nextBaseType === "range" ? { parameters: PARAMETROS_ESCALA } : {}),
        ...celdas,
      });
    });
    if (isSelect) setCatalogFocus(listName);
    // La ficha abre con el cursor en el texto, que nace vacío (un cálculo abre en su fórmula; un oculto no tiene texto).
    if (nextBaseType !== "calculate" && nextBaseType !== "hidden" && !celdas?.label) pedirFocoAlCrear(nextName);
    setSelection({ kind: "survey", rowIndex: insertionIndex });
    return nextName;
  }

  /** «+» de la Estructura (C18): inserta la pieza en el lugar exacto y la deja elegida. */
  // Datos automáticos desde "Añadir pieza": al comienzo del formulario, sin repetir los que ya están (state/metadatos.ts).
  function agregarMetadatos(base: string) {
    if (!workbook) return;
    let r: ReturnType<typeof insertarMetadatos> | null = null;
    updateWorkbook((draft) => {
      r = insertarMetadatos(draft, metadatosDeClave(base));
    });
    const hecho = r as ReturnType<typeof insertarMetadatos> | null;
    if (!hecho) return;
    if (!hecho.agregados.length) toasts.push({ kind: "info", title: "Ya estaba en el formulario" });
    selectBuilderFocus({ kind: "survey", rowIndex: hecho.rowIndex });
  }

  /** Agrega la pregunta leída de un enunciado, en el "+" de la Estructura o debajo de la elegida. */
  function agregarLectura(lectura: Lectura, destino?: DestinoInsercion) {
    if (!workbook) return;
    const indice = destino && structure ? indiceInsercion(structure, destino, workbook.survey.rows.length) : resolveInsertionIndex(structure, selection, workbook.survey);
    let creada = { name: "", listName: "" };
    updateWorkbook((draft) => { creada = insertarLectura(draft, indice, lectura); });
    if (creada.listName) setCatalogFocus(creada.listName);
    if (lectura.enunciado) pedirFocoEnEstructura();
    else pedirFocoAlCrear(creada.name);
    selectBuilderFocus({ kind: "survey", rowIndex: indice });
  }

  function agregarPegadas(piezas: PiezaRevisada[]) {
    if (!workbook || !pegando) return;
    const indice = structure ? indiceInsercion(structure, pegando.destino, workbook.survey.rows.length) : workbook.survey.rows.length;
    updateWorkbook((draft) => { insertarPiezas(draft, indice, piezas); });
    setPegando(null);
    pedirFocoEnEstructura();
    selectBuilderFocus({ kind: "survey", rowIndex: indice });
  }

  function insertarDesdeEstructura(destino: DestinoInsercion, baseType: string) {
    if (!workbook || !structure) return;
    if (esBloque(baseType)) { void insertarBloque(cableadoBloque, baseType, destino); return; }
    let resultado: ReturnType<typeof insertarEn> | null = null;
    updateWorkbook((draft) => {
      resultado = insertarEn(draft, structure, destino, baseType, { listasExistentes: catalogs.map((c) => c.listName) });
    });
    const r = resultado as ReturnType<typeof insertarEn> | null;
    if (!r) return;
    if (r.listName) setCatalogFocus(r.listName);
    // Igual que "Añadir pieza" y Ctrl N: lo que se escribe enseguida va al texto de la pieza nueva.
    if (baseType !== "calculate" && baseType !== "hidden") pedirFocoAlCrear(r.name);
    selectBuilderFocus({ kind: "survey", rowIndex: r.rowIndex });
  }

  /**
   * Crea una sección: inserta el `begin_group` y su `end_group` como par
   * (ambos filas visibles del outline). El cierre NO es un ente oculto y
   * automático como antes: es una pieza propia que el usuario puede mover
   * (arrastrar, sin cruzar antes de su begin) o eliminar. Así la sección
   * nace válida y el autor ajusta su alcance después.
   */
  function addSection(afterRowIndex?: number | null, base = "begin_group") {
    if (!workbook) return;
    const overrideSelection: BuilderSelection | null =
      afterRowIndex != null ? { kind: "survey", rowIndex: afterRowIndex } : selection;
    const insertionIndex = indiceParaSeccionNueva(structure, overrideSelection, workbook.survey);
    // Código por cuántas secciones (o repeticiones) hay, no por número de filas: la tercera es `seccion_3` (D10).
    const nextName = codigoNuevo(workbook, structure, base);
    updateWorkbook((draft) => {
      insertRecord(draft.survey, insertionIndex, {
        type: base,
        name: nextName,
        label: base === "begin_repeat" ? "Nueva repetición" : "Nueva sección",
        relevant: "",
      });
      insertRecord(draft.survey, insertionIndex + 1, { type: base === "begin_repeat" ? "end_repeat" : "end_group" });
    });
    // La ficha abre con el título seleccionado: lo primero que se hace con una sección nueva es nombrarla.
    pedirFocoAlCrear(nextName);
    setSelection({ kind: "survey", rowIndex: insertionIndex });
  }

  /**
   * Inserta un cierre de sección (`end_group`) como pieza independiente.
   * Espejo de `addSection`: el autor decide dónde cierra el grupo abierto
   * más cercano. Si no hay ninguna sección abierta por delante, el aviso
   * de "cierre sin apertura previa" (`unmatchedEndRows`) lo señala.
   */
  function addSectionClose(afterRowIndex?: number | null) {
    if (!workbook) return;
    const overrideSelection: BuilderSelection | null =
      afterRowIndex != null ? { kind: "survey", rowIndex: afterRowIndex } : selection;
    const insertionIndex = resolveInsertionIndex(structure, overrideSelection, workbook.survey);
    updateWorkbook((draft) => {
      insertRecord(draft.survey, insertionIndex, { type: "end_group" });
    });
    setSelection({ kind: "survey", rowIndex: insertionIndex });
  }

  /**
   * Aplica un plan de drag-drop calculado por el outline. El plan ya valida
   * que el destino sea legal (ver `outline/modeloEstructura.ts::planMoverA`)
   * y trae el rango fuente, count y posición de inserción ajustada.
   */
  function mapSurveyRowAfterMove(rowIndex: number, plan: RowMovePlan): number {
    const fromEnd = plan.fromStart + plan.count;
    if (rowIndex >= plan.fromStart && rowIndex < fromEnd) {
      return plan.insertAt + (rowIndex - plan.fromStart);
    }

    if (plan.insertAt < plan.fromStart) {
      if (rowIndex >= plan.insertAt && rowIndex < plan.fromStart) {
        return rowIndex + plan.count;
      }
      return rowIndex;
    }

    const rawInsertAt = plan.insertAt + plan.count;
    if (rowIndex >= fromEnd && rowIndex < rawInsertAt) {
      return rowIndex - plan.count;
    }
    return rowIndex;
  }

  function applyOutlineMove(plan: RowMovePlan) {
    if (!workbook) return;
    const previousSelection = selection;
    updateWorkbook((draft) => {
      applyRowMove(draft.survey, plan);
    });
    // Reordenar no debe navegar el editor. Conservamos la selección actual y
    // solo remapeamos su índice si el movimiento cambió su posición.
    if (previousSelection?.kind === "survey") {
      setSelection({
        kind: "survey",
        rowIndex: mapSurveyRowAfterMove(previousSelection.rowIndex, plan),
      });
    }
  }

  /** Mueve la fila elegida (o `rowIndex`, desde el teclado de la Estructura) un lugar entre sus hermanas. */
  function moveSelection(direction: "up" | "down", rowIndex?: number) {
    if (!workbook || !structure) return;
    if (rowIndex == null && (!selection || selection.kind !== "survey")) return;
    const currentRow = rowIndex ?? (selection?.kind === "survey" ? selection.rowIndex : -1);
    const currentSpan = structure.spans.get(currentRow);
    const vecinas = rowIndex == null ? movement : getSiblingRows(structure, currentRow);
    const targetRow = direction === "up" ? vecinas.prevRow : vecinas.nextRow;
    const targetSpan = targetRow != null ? structure.spans.get(targetRow) : null;
    if (!currentSpan || !targetSpan || targetRow == null) return;

    const blockLength = currentSpan.end - currentSpan.start + 1;
    const nextStart = direction === "up"
      ? targetSpan.start
      : targetSpan.end - blockLength + 1;

    updateWorkbook((draft) => {
      const block = draft.survey.rows.slice(currentSpan.start, currentSpan.end + 1);
      draft.survey.rows.splice(currentSpan.start, blockLength);
      const insertAt = direction === "up"
        ? targetSpan.start
        : targetSpan.end - blockLength + 1;
      draft.survey.rows.splice(insertAt, 0, ...block);
    });

    setSelection({ kind: "survey", rowIndex: nextStart });
  }

  function moveSectionBoundary(rowIndex: number, direction: "include-next" | "release-last") {
    if (!workbook) return;
    updateWorkbook((draft) => {
      const draftStructure = parseBuilderStructure(draft.survey);
      const section = draftStructure.sections.get(sectionIdForRow(rowIndex));
      if (!section || section.endRowIndex == null) return;

      const target = direction === "include-next"
        ? findNextSiblingAfterSection(draftStructure, rowIndex)
        : findLastDirectChildInSection(draftStructure, rowIndex);
      if (!target) return;

      const targetSpan = draftStructure.spans.get(target.rowIndex);
      if (!targetSpan) return;

      const [closingRow] = draft.survey.rows.splice(section.endRowIndex, 1);
      if (!closingRow) return;

      let insertAt = direction === "include-next"
        ? targetSpan.end + 1
        : targetSpan.start;
      if (section.endRowIndex < insertAt) insertAt -= 1;
      draft.survey.rows.splice(insertAt, 0, closingRow);
    });
    setSelection({ kind: "survey", rowIndex });
  }

  function includeNextInSelectedSection() {
    if (!selectedNode || (selectedNode.kind !== "section" && selectedNode.kind !== "repeat")) return;
    moveSectionBoundary(selectedNode.rowIndex, "include-next");
  }

  function releaseLastFromSelectedSection() {
    if (!selectedNode || (selectedNode.kind !== "section" && selectedNode.kind !== "repeat")) return;
    moveSectionBoundary(selectedNode.rowIndex, "release-last");
  }

  function abrirListaDePregunta(lista: string) {
    setPreguntaDeLista(selectedNode?.name || null);
    pestanaEditor.irConFoco("opciones", lista);
  }

  function deleteCurrentSelection() {
    if (!workbook || !selection || selection.kind !== "survey") return;
    const currentRow = selection.rowIndex;
    const currentNode = structure?.byRow.get(currentRow) ?? null;
    // Caso especial: fila de CIERRE de sección (no está en byRow). Se borra
    // como fila simple; deja la sección abierta (el aviso lo señala) y el
    // usuario decide dónde poner el nuevo cierre.
    if (!currentNode) {
      if (!sectionEndRows.has(currentRow)) return;
      // La confirmación vive en el propio botón de la ficha («¿Eliminar?», E11b): aquí ya se confirmó.
      const nextRow = currentRow > 0 ? currentRow - 1 : null;
      updateWorkbook((draft) => {
        deleteRow(draft.survey, currentRow);
      });
      setSelection(nextRow != null ? { kind: "survey", rowIndex: nextRow } : { kind: "settings" });
      return;
    }
    // La confirmación vive en el propio botón de la ficha: «¿Eliminar?» y, si la pieza está citada en otras filas,
    // cuántas referencias rompe (E11b). Antes era un window.confirm.
    const rotas = referenciasRotasAlEliminar(workbook.survey, structure, currentRow);
    updateWorkbook((draft) => {
      const draftStructure = parseBuilderStructure(draft.survey);
      if (currentNode.kind === "section" || currentNode.kind === "repeat") {
        const section = draftStructure.sections.get(`section-${currentRow}`);
        const end = section?.endRowIndex ?? currentRow;
        draft.survey.rows.splice(currentRow, Math.max(end - currentRow + 1, 1));
      } else {
        deleteRow(draft.survey, currentRow);
      }
    });
    avisarEliminado(currentNode.label || currentNode.name || previewKindLabel(currentNode), rotas, () => {
      pedirFocoEnEstructura();
      dispatch({ type: "UNDO" });
      setSelection({ kind: "survey", rowIndex: currentRow });
    });
    const destino = filaTrasEliminar(structure, currentRow);
    setSelection(destino != null ? { kind: "survey", rowIndex: destino } : { kind: "settings" });
  }

  function addChoice() {
    if (!workbook || !selectedTypeInfo?.listName || !selectedNode) return;
    const listName = selectedTypeInfo.listName;
    const choiceCount = selectedChoices.length + 1;
    updateWorkbook((draft) => {
      insertRecord(draft.choices, draft.choices.rows.length, {
        list_name: listName,
        name: `opcion_${choiceCount}`,
        label: `Opción ${choiceCount}`,
      });
    });
  }

  function addCatalogChoice(listName: string) {
    if (!workbook || !listName) return;
    const current = catalogs.find((catalog) => catalog.listName === listName);
    const choiceCount = (current?.items.length ?? 0) + 1;
    updateWorkbook((draft) => {
      insertRecord(draft.choices, draft.choices.rows.length, {
        list_name: listName,
        name: `opcion_${choiceCount}`,
        label: `Opción ${choiceCount}`,
      });
    });
    setCatalogFocus(listName);
  }

  function updateChoiceFields(rowIndex: number, next: { label: string; name: string }) {
    updateWorkbook((draft) => {
      const viejo = getCell(draft.choices, rowIndex, "name");
      const citas = renombrarCodigoEnCitas(draft, getCell(draft.choices, rowIndex, "list_name").trim(), viejo, next.name, rowIndex);
      if (citas > 0) queueMicrotask(() => avisarCodigoEnCitas(citas, viejo, next.name));
      setCell(draft.choices, rowIndex, "label", next.label);
      setCell(draft.choices, rowIndex, "name", next.name);
    });
  }

  function removeChoice(rowIndex: number) {
    updateWorkbook((draft) => {
      deleteRow(draft.choices, rowIndex);
    });
  }

  /**
   * Reordena una opción dentro de un catálogo. `from`/`to` son rowIndex
   * globales en `choices`. Inserta la fila origen INMEDIATAMENTE ANTES
   * de la fila destino — el handler de drag-drop sigue la convención de
   * "soltar antes de" la fila bajo el cursor.
   */
  function moveChoice(_listName: string, fromRowIndex: number, toRowIndex: number) {
    if (!workbook) return;
    if (fromRowIndex === toRowIndex) return;
    updateWorkbook((draft) => {
      applyChoiceMove(draft.choices, fromRowIndex, toRowIndex, true);
    });
  }

  /**
   * Borra el catálogo completo de la hoja `choices`. Solo se invoca desde
   * la UI cuando el catálogo NO tiene preguntas que lo usen — el
   * `CatalogWorkspace` solo muestra el botón en ese caso.
   */
  function deleteCatalogAction(listName: string) {
    if (!workbook || !listName) return;
    updateWorkbook((draft) => {
      deleteCatalogFromSheet(draft.choices, listName);
    });
    if (catalogFocus === listName) setCatalogFocus(null);
    toasts.push({
      kind: "info",
      title: "Lista borrada",
      detail: `Eliminamos "${listName}" de la hoja choices.`,
    });
  }

  const settingsRecord = workbook ? rowToRecord(workbook.settings, 0) : null;

  // Scope de lógica que el workspace pasa al LogicBuilder. Variables son
  // todas las preguntas del outline excepto la actual (no tiene sentido
  // que una pregunta dependa de sí misma), y excepto secciones/repeats
  // (esos no producen valores comparables). Los catálogos se indexan por
  // listName para lookup O(1) en el ValueInput.
  // Foco de la lista de lógica → fila a enfocar en el mapa: «seccion:<fila>» o el nombre de la variable.
  const filaFocoLogica = useMemo(() => {
    const foco = pestana === "logica" ? pestanaEditor.foco : null;
    if (!foco || !structure) return null;
    if (foco.startsWith("seccion:")) return Number(foco.slice(8));
    return structure.outline.find((n) => n.name === foco)?.rowIndex ?? null;
  }, [pestana, pestanaEditor.foco, structure]);
  const logicScope = useMemo<LogicScope>(() => {
    const variables: LogicVariable[] = (structure?.outline ?? [])
      .filter(
        // Todas las variables: este alcance lo usan las pestañas (Hojas, Mapa de lógica, Restricciones, Cálculos), no la
        // ficha del Constructor. Antes quitaba la pregunta elegida en el Constructor y, con `start` elegida, Cálculos
        // leía "los minutos entre start y Fin".
        (entry) => entry.name && entry.kind !== "section" && entry.kind !== "repeat",
      )
      .map((entry) => ({
        rowIndex: entry.rowIndex,
        name: entry.name,
        label: entry.label,
        baseType: entry.typeInfo.base,
        listName: entry.typeInfo.listName || undefined,
      }));
    const catalogsByListName = new Map<string, LogicCatalog>();
    for (const catalog of catalogs) {
      catalogsByListName.set(catalog.listName, {
        listName: catalog.listName,
        items: catalog.items,
      });
    }
    return { variables: conVariablesDeOrden(variables, structure, catalogsByListName), catalogsByListName, allowCurrent: false };
  }, [structure, catalogs]);
  const alcanceLectura = useMemo(() => alcanceDeLectura(structure, catalogs), [structure, catalogs]);
  // Helper local — construye el icono del menú "+" reusando el mismo
  // mapping (iconForType + paletteForType) que el outline. Así el usuario
  // ve idéntico el "tipo" cuando lo agrega y cuando lo navega después.
  const addMenuIcon = (baseType: string) => {
    const Ico = iconForType(baseType);
    const accent = paletteForType(baseType);
    return <Ico size={16} color={accent} />;
  };

  // Un solo catálogo de tipos (outline/tiposInsertables.ts) para este menú y el «+» de la Estructura; aquí se suma
  // el cierre suelto de sección, que en la Estructura no existe (el cierre es el borde de la sección).
  // "Uso y Kobo" publica la copia del servidor: antes se guarda el borrador y, si el guardado falla, no se abre.
  async function guardarParaPublicar(formId: string): Promise<boolean> {
    await persistence.flushAndSync();
    // El libro de este momento, no el del clic: durante la espera el autosave pudo enviar uno más nuevo, y volver a
    // enviar el del clic lo pisaría en el servidor.
    if (activeFormIdRef.current !== formId) return false;
    const actual = workbookRef.current;
    if (actual) {
      try {
        await guardarFormularioEnServidor(formId, actual, { sourceKind: source?.kind ?? null, sourceName: source?.original_name ?? null, source });
      } catch (e) {
        toasts.push({ kind: "warn", title: "No se pudo guardar el formulario", detail: `Antes de publicar hay que guardar el último cambio. ${e instanceof Error ? e.message : ""}`.trim(), durationMs: 8000 });
        return false;
      }
    }
    return true;
  }

  async function abrirUsoYKobo(formId: string) {
    if (await guardarParaPublicar(formId)) setUsoYKoboAbierto(true);
  }

  // Una corrección pedida desde la comparación con Kobo: se escribe en el editor y se guarda antes de comparar otra vez.
  async function corregirParaKobo(formId: string, correccion: CorreccionParaKobo): Promise<boolean> {
    let hecha = false;
    flushSync(() => updateWorkbook((draft) => { hecha = conservarEnKobo(draft, correccion); }));
    return hecha && guardarParaPublicar(formId);
  }

  const cableadoBloque: CableadoBloque = {
    workbook, structure, updateWorkbook, seleccionar: selectBuilderFocus, formId: activeFormId,
    avisar: (title: string, message?: string) => { toasts.push({ kind: "warn", title, detail: message, durationMs: 6000 }); },
    ahora: () => cableadoBloqueRef.current,
    abrirUbicarEncuesta: setUbicarEn,
  };
  cableadoBloqueRef.current = cableadoBloque;
  const addMenuItems: AddMenuItem[] = [
    ...itemsBloques((clave) => { void insertarBloque(cableadoBloque, clave, destinoDeSeleccion(selection)); }),
    ...TIPOS_INSERTABLES.map((t): AddMenuItem => ({
      key: t.key,
      label: t.label,
      hint: t.hint,
      icon: addMenuIcon(t.key === ALTA_LIKERT ? "select_one" : t.base),
      action: t.key === "section" || t.key === "repeat"
        ? () => addSection(undefined, t.base)
        : t.key === ALTA_LIKERT ? () => insertarDesdeEstructura(destinoDeSeleccion(selection), ALTA_LIKERT)
        : metadatosDeClave(t.base).length
          ? () => agregarMetadatos(t.base)
          : () => addQuestion(t.base),
      group: t.group,
    })),
    itemAltaConjoint(() => pestanaEditor.irConFoco("experimentos", FOCO_NUEVO_PARES)),
    {
      key: "section_end",
      label: "Cerrar sección",
      hint: "Termina una sección en este punto.",
      icon: addMenuIcon("end_group"),
      action: addSectionClose,
      group: "logic",
    },
  ];

  return (
    <PageFrame
      title="Formularios"
      lead="Constructor visual, hojas técnicas y exportación XLSForm en un mismo workbench."
      className="pulso-xlsform-frame"
      headerMode="sr-only"
      auditReady={workbook ? "xlsform-editor" : undefined /* el hub: lo decide FormsLibrary */}
      resetScrollKey={`${workbook ? "workbook" : "empty"}:${pestana}`}
      chrome={workbook ? (
        <EditorCommandBar
          pestana={pestana}
          switcher={{
            forms,
            activeFormId,
            activeName: activeFormName,
            canCreate: canCreateForm,
            onSwitch: (id) => { void switchToForm(id); },
            onNew: onNewWorkbook,
            onViewAll: onBackToHub,
          }}
          metrics={{
            fields: suiteMetrics.fields,
            sections: suiteMetrics.sections,
            catalogs: catalogs.length,
            readyCatalogs: readyCatalogsCount,
          }}
          source={source}
          dirty={dirty}
          lastSavedAt={lastSavedAt}
          canUndo={canUndo}
          canRedo={canRedo}
          historialDescartado={editorState.historialDescartado}
          onUndo={deshacer}
          onRedo={() => { recordarElegida.current(); dispatch({ type: "REDO" }); }}
          diagnostics={diagnostics}
          onArreglar={aplicarArreglo}
          nombreDeFila={(fila) => structure?.byRow.get(fila)?.name ?? ""}
          contenido={contenido}
          publication={activeFormId ? publicationUi.byFormId[activeFormId] ?? null : null}
          revisionAlDia={revisionAlDia}
          selection={selection}
          onSelectRow={irAFila}
          onFocusCatalog={(name) => {
            setCatalogFocus(name);
            irPestana("opciones");
          }}
          onReviewLogic={activeFormId ? () => { void openFormLogicReview(activeFormId); } : undefined}
          logicaExterna={activeFormId ? { formId: activeFormId, acciones: logicaExterna } : undefined}
          canCreate={canCreateForm}
          maxForms={MAX_FORMS}
          onNewBlank={onNewWorkbook}
          onImportXlsform={() => xlsInputRef.current?.click()}
          onImportSurveyMonkey={onImportSurveyMonkey}
          includeAppColumns={includeAppColumns}
          onIncludeAppColumnsChange={setIncludeAppColumns}
          onExport={onExport}
          exportacion={exportacionXlsform}
          onOpenDocument={() => irPestana("impreso")}
          onExportLibroCodigos={(formato) => {
            if (!workbook) return;
            resetMessages();
            void exportacionXlsform.ejecutar(() => apiLibroCodigos(workbook, formato), {
              titulo: "Libro de códigos", articulo: "el", formato,
            });
          }}
          volver={volverA ? { modulo: moduloDeVuelta(volverA), onVolver: () => navigate(volverA) } : null}
          // Publicar lee el formulario guardado en el servidor: antes se sube lo último que se editó.
          onUsoYKobo={activeFormId ? () => { void abrirUsoYKobo(activeFormId); } : undefined}
          busy={!!busy || exportacionXlsform.enCurso}
        />
      ) : undefined}
    >
      {/*
        El frame mantiene el header del editor fijo dentro del viewport.
        Las zonas pesadas (outline, canvas, inspector, hojas y overlays)
        siguen controlando su propio scroll interno.
      */}
      {error ? (
        <BloqueErrorDelEditor
          error={error}
          hayCuestionario={!!workbook}
          onCerrar={() => setError(null)}
          onElegirOtro={() => xlsInputRef.current?.click()}
          onAbrirEnCarga={(archivo) => {
            useArchivoEnTraslado.getState().dejar(archivo);
            navigate(ENLACE_CARGA_ARCHIVOS);
          }}
        />
      ) : null}
      {workbook && copiaDelEquipo && copiaDelEquipo.formId === activeFormId ? (
        <AvisoCopiaDelEquipo savedAt={copiaDelEquipo.copia.savedAt} onRecuperar={recuperarCopia} onDescartar={cerrarCopia} />
      ) : null}

      {/* Input file oculto para "Importar XLSForm" — disponible siempre,
          tanto desde el espacio de formularios como desde la barra del
          editor con workbook. */}
      <input
        ref={xlsInputRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: "none" }}
        onChange={(e) => void onImportXls(e.target.files?.[0])}
      />

      {/* Sin workbook abierto, el módulo muestra su único homepage: el
          espacio de formularios. Una sola composición para 0..6 formularios
          —encabezado, grilla y pie no cambian con los datos— con las tres vías
          de creación dentro de su celda. */}
      {!workbook && (
        <FormsLibrary
          forms={forms}
          loading={!libraryReady}
          loadFailed={libraryError}
          onRetryLoad={() => {
            setLibraryError(false);
            setLibraryReady(false);
            void refreshBackendFormIndex()
              .then(() => setLibraryError(false))
              .catch(() => setLibraryError(true))
              .finally(() => setLibraryReady(true));
          }}
          activeFormId={getActiveForm(projectScope)}
          scope={projectScope}
          onOpen={(id) => { void switchToForm(id); }}
          onDelete={onDeleteForm}
          onRename={onRenameForm}
          onDuplicate={(id) => { void onDuplicateForm(id); }}
          onVersionAnterior={(id) => { void versionNueva.volver(id); }}
          publications={publicationUi.byFormId}
          llaveDelCaso={llaveDelCaso}
          publishingFormId={publicationUi.publishingFormId}
          confirmingLogicFormId={publicationUi.confirmingLogicFormId}
          publicationErrors={publicationUi.errorsByFormId}
          onPublish={(id) => { void onPublishForm(id); }}
          onConfirmLogic={(id) => { void openFormLogicReview(id); }}
          logicaExterna={logicaExterna}
          actorOptions={instrumentActors}
          actorCatalogStatus={instrumentActorCatalog.status}
          assigningActorFormId={assigningActorFormId}
          onActorChange={(id, actorKey) => { void onAssignFormActor(id, actorKey); }}
          onNewBlank={onNewWorkbook}
          onImportXls={() => {
            if (blockUntilRestoreDecision("importar otro XLSForm")) return;
            xlsInputRef.current?.click();
          }}
          onImportSurveyMonkey={onImportSurveyMonkey}
          onCampaignsChanged={() => { void refreshBackendFormIndex().catch(() => undefined); }}
          resumeBanner={
            restoreOffer ? (
              <RestoreOfferBanner
                snapshot={restoreOffer}
                onAccept={acceptRestoreOffer}
                onDismiss={dismissRestoreOffer}
              />
            ) : instrumentoDelEstudio && ofrecerInstrumentoDelEstudio(instrumentoDelEstudio, forms) ? (
              <OfertaInstrumentoDelEstudio
                instrumento={instrumentoDelEstudio}
                abriendo={abriendoInstrumento}
                puedeCrear={canCreateForm}
                onAbrir={() => { void onAbrirInstrumentoDelEstudio(); }}
              />
            ) : null
          }
        />
      )}

      {/* Importar y aplicar lógica muestran aquí su trabajo en curso. Los exports no: su avance y su archivo van en el
          contenedor del kit de entregables (anclado bajo "Exportar", o en bloque en la pestaña Impreso). */}
      {busy && pestanaEditor.pestana !== "impreso" && (
        <Panel title="Procesando" hint={busy}>
          <LoadingBlock label={busy} variant="inline" minHeight={88} />
        </Panel>
      )}

      {/* El espacio de formularios de arriba ya cubre el caso "sin workbook".
          Antes había un `EmptyState` duplicado aquí que repetía las mismas 3
          acciones — eliminado para no doblar el mensaje. */}

      {workbook && (
        <UsosEnModulosProvider formId={activeFormId} workbook={workbook} toasts={toasts} onDeshacer={deshacer}>
        <CompartidasProvider scope={projectScope} formId={activeFormId} workbook={workbook} forms={forms} conRespuestas={tieneRespuestas} alGuardar={alGuardarOtros} toasts={toasts}>
          {/* Antes acá iba `BuilderToolsDeck` con catálogos + diagnostics +
              índice en una grilla de 3 columnas que competía por ancho con
              el constructor. En el revamp Sub-PR 4b:
                - Catálogos → botón "Catálogos" en este header → ContextLens.
                - Diagnostics → ícono colapsable (DiagnosticsBadge) en este
                  header → popover floating al click.
                - Índice → CollapsibleSection abajo, no en columna lateral. */}

          <EditorPestanas pestana={pestana} onCambiar={(destino) => irPestana(destino)} listasRepetidas={escalasRepetidas} cabecera={cabeceraDePagina}>
            {(pestana === "constructor" || pestana === "hojas") && (
                <EditorSmImportNotice
                  formId={activeFormId}
                  source={source}
                  repetidas={escalasRepetidas}
                  onOpenListas={abrirPestanaListas}
                />
            )}
            {pestana === "hojas" && (
              <SheetsView
                workbook={workbook}
                scope={logicScope}
                structure={structure}
                diagnostics={estadoCabecera.revision}
                onArreglar={aplicarArreglo}
                onUpdateCell={sheetsUpdateCell}
                onUpdateCells={(hoja, cambios, omitidas) => {
                  sheetsUpdateCells(hoja, cambios);
                  if (omitidas > 0) toasts.push({ kind: "info", title: "Rango pegado en parte", detail: omitidas === 1 ? "1 celda quedó a la derecha de la última columna visible y no se pegó." : `${omitidas} celdas quedaron a la derecha de la última columna visible y no se pegaron.` });
                }}
                onAddRow={sheetsAddRow}
                onDeleteRow={sheetsDeleteRow}
                onMoveRow={sheetsMoveRow}
                onAddColumn={sheetsAddColumn}
                onDeleteColumn={sheetsDeleteColumn}
              />
            )}
            {pestana === "constructor" && (
              <ProveedorReglas structure={structure} scope={alcanceLectura} survey={workbook?.survey ?? null}>
              <div className="pulso-builder-grid">
                <div className="pulso-xlsform-workbench-column pulso-xlsform-workbench-column--outline">
                  <Panel
                    className="pulso-xlsform-sidebar-panel"
                    noPadding
                  >
                    <div className="pulso-xlsform-outline-chrome">
                      <div>
                        <strong>Estructura</strong>
                        <small>{subtituloEstructura(suiteMetrics.fields, suiteMetrics.sections)}</small>
                      </div>
                      <div className="pulso-xlsform-outline-actions" style={{ position: "relative" }}>
                        <button
                          ref={addMenuButtonRef}
                          type="button"
                          className="pulso-icon"
                          onClick={(e) => {
                            addMenuButtonRef.current = e.currentTarget;
                            setShowAddMenu((value) => !value);
                          }}
                          title="Añadir pieza (Cmd/Ctrl+N)"
                          aria-label="Añadir pieza"
                        >
                          <Plus size={14} />
                        </button>
                        {showAddMenu && (
                          <AddElementMenu
                            items={addMenuItems}
                            anchorElement={addMenuButtonRef.current}
                            onClose={() => setShowAddMenu(false)}
                            onEnunciado={(l) => agregarLectura(l)}
                            onPegar={(texto) => setPegando({ destino: selection?.kind === "survey" ? destinoDeSeleccion(selection) : { despuesDeFila: structure?.outline.filter((n) => n.sectionId === "root").at(-1)?.rowIndex ?? null, seccionFila: null }, texto })}
                          />
                        )}
                      </div>
                    </div>
                      <SurveyOutline
                        structure={structure}
                        selection={selection}
                        onSelect={selectBuilderFocus}
                        onMoveUp={() => moveSelection("up")}
                        onMoveDown={() => moveSelection("down")}
                        onApplyMove={applyOutlineMove}
                        avisosPorFila={avisosPorFila}
                        onInsertar={insertarDesdeEstructura}
                        onEnunciado={(destino, l) => agregarLectura(l, destino)}
                        onPegar={(destino, texto) => setPegando({ destino, texto })}
                        onMoverFila={(rowIndex, direccion) => moveSelection(direccion, rowIndex)}
                        formularioId={activeFormId}
                        tareaDeSorteo={tareaDeSorteo}
                        experimentos={experimentosEstructura}
                        rotuloSorteo={rotuloSorteo}
                        tituloFijo={tituloFijo}
                        onAbrirPares={(fila) => {
                          const vs = fila == null ? undefined : lecturasVersiones.find((l) => l.filas.includes(fila));
                          const ls = fila == null ? undefined : lecturasLista.find((l) => l.filas.includes(fila));
                          const rs = fila == null ? undefined : lecturasRespaldo.find((l) => l.filas.includes(fila));
                          if (rs) {
                            pestanaEditor.irConFoco("experimentos", focoRespaldo(rs.diseno.prefijo));
                            return;
                          }
                          if (ls) {
                            pestanaEditor.irConFoco("experimentos", focoLista(ls.diseno.prefijo));
                            return;
                          }
                          const vin = fila != null && lecturaVinetas && (lecturaVinetas.sorteo.has(fila) || lecturaVinetas.filas.includes(fila));
                          pestanaEditor.irConFoco("experimentos", vs ? focoVersiones(vs.diseno.pregunta) : vin ? FOCO_VINETAS : FOCO_PARES);
                        }}
                        accionVacio={
                          <button
                            type="button"
                            className="pulso-primary"
                            onClick={(e) => {
                              addMenuButtonRef.current = e.currentTarget;
                              setShowAddMenu((value) => !value);
                            }}
                          >
                            <Plus size={14} aria-hidden="true" /> Añadir pieza
                          </button>
                        }
                        accionBarra={
                          // En pantallas bajas la cabecera «Estructura» se esconde para dar alto a la lista (I2) y
                          // «Añadir pieza» pasa a la barra de búsqueda.
                          <button
                            type="button"
                            className="xfe-barra__icono xfe-barra__solo-bajo"
                            onClick={(e) => {
                              addMenuButtonRef.current = e.currentTarget;
                              setShowAddMenu((value) => !value);
                            }}
                            title="Añadir pieza (Cmd/Ctrl+N)"
                            aria-label="Añadir pieza"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        }
                        limiteSeccion={
                          sectionBoundary
                            ? {
                                puedeIncluir: sectionBoundary.canIncludeNext,
                                puedeSacar: sectionBoundary.canReleaseLast,
                                onIncluirSiguiente: includeNextInSelectedSection,
                                onSacarUltima: releaseLastFromSelectedSection,
                              }
                            : undefined
                        }
                      />
                  </Panel>
                </div>

                <div className="pulso-xlsform-workbench-column pulso-xlsform-workbench-column--workspace">
                  <FichaConstructor
                    workbook={workbook}
                    structure={structure}
                    selection={selection}
                    node={selectedNode}
                    settingsRecord={settingsRecord}
                    choices={selectedChoices}
                    catalogs={catalogs}
                    usosPorLista={catalogUsage}
                    diagnostics={diagnostics}
                    acciones={{
                      campo: (field, value) => selectedNode && updateSurveyField(selectedNode.rowIndex, field, value),
                      tipo: (base) => selectedNode && updateQuestionType(selectedNode.rowIndex, base),
                      obligatoria: (si) => selectedNode && toggleRequired(selectedNode.rowIndex, si),
                      asignarLista: (lista) => selectedNode && assignCatalogToQuestion(selectedNode.rowIndex, lista),
                      ...accionesNuevasFicha({ structure, workbook, selection, updateWorkbook, seleccionar: selectBuilderFocus, irALista: abrirListaDePregunta }),
                      eliminar: () => { pedirFocoEnEstructura(); deleteCurrentSelection(); },
                      seleccionarFila: (rowIndex) => selectBuilderFocus({ kind: "survey", rowIndex }),
                      // Sin filtro, "Crear en Filtros de opciones" abre "Nuevo filtro" con la pregunta elegida (B9).
                      irPestana: (p, foco) => (p === "opciones" && foco ? abrirListaDePregunta(foco) : p === "filtros" && foco && !selectedNode?.choiceFilter ? pestanaEditor.irANuevoFiltro(foco) : pestanaEditor.irConFoco(p, foco)),
                      ajuste: updateSettingsField,
                      arreglar: aplicarArreglo,
                      editarFormulario: updateWorkbook,
                    }}
                  />

                </div>
              </div>
              </ProveedorReglas>
            )}
            {pestana === "cuestionario" && (
              <VistaCuestionario
                workbook={workbook}
                structure={structure}
                logicaPendiente={estadoCabecera.logicStepPending}
                onIrAlConstructor={() => pestanaEditor.ir("constructor")}
                onRevisarLogica={activeFormId ? () => { void openFormLogicReview(activeFormId); } : undefined}
                abierta={pestanaEditor.foco}
                onAbrir={fijarFocoEnSitio}
                onEditar={irAPregunta}
                onTitular={(fila, texto) => updateSurveyField(fila, "label", texto)}
              />
            )}
            {/* El mapa queda montado aunque se cambie de pestaña: conserva zoom y
                encuadre entre visitas (como hacía el overlay). */}
            <div className={pestana === "logica" ? "xfl-logica" : "xfl-logica is-oculta"}>
              {pestana === "logica" && (
                <ListaLogica structure={structure} scope={logicScope} seleccionada={pestanaEditor.foco} onSeleccionar={fijarFocoEnSitio} />
              )}
              <LogicCanvas
                embebido
                seleccionFila={filaFocoLogica}
                open={pestana === "logica"}
                structure={structure}
                catalogs={catalogs}
                onEditarEnConstructor={irAFila}
                onIrAlConstructor={() => pestanaEditor.ir("constructor")}
                acciones={source?.kind === "surveymonkey" || smLogicRules.length > 0 || smVisualLogicRules.length > 0 ? (
                  <button
                    type="button"
                    className="pulso-graph-allbutton"
                    onClick={() => {
                      setLogicReviewFormId(null);
                      smLogicPanel.abrir();
                    }}
                    title="Editar, agregar o reutilizar reglas de salto de SurveyMonkey sin regenerar el XLSForm"
                  >
                    Lógica de SurveyMonkey
                  </button>
                ) : undefined}
                onSetRelevant={(rowIndex, expression) => {
                  // El canvas declara/edita/elimina relaciones de visibilidad
                  // (relevant). Una expresión vacía ELIMINA la condición (el
                  // elemento pasa a mostrarse siempre); una no vacía la crea/edita.
                  // El aviso lo da el mapa junto a la acción ("Conexión creada", "Condición quitada"). Aquí se decidía
                  // por la expresión y, al quitar una rama de una condición compuesta, decía "Conexión creada" (2026-12-09).
                  updateSurveyField(rowIndex, "relevant", expression);
                }}
              />
            </div>
            {pestana === "restricciones" && (
              <PestanaRestricciones structure={structure} scope={logicScope} seleccionada={pestanaEditor.foco} onSeleccionar={fijarFocoEnSitio} onEditar={irAFila} onCampo={updateSurveyField} onCampos={updateSurveyFields} catalogs={catalogs} raizFormulario={settingsRecord?.name} onIrCon={pestanaEditor.irConFoco} />
            )}
            {pestana === "experimentos" && workbook && (
              <PestanaExperimentos workbook={workbook} structure={structure} selection={selection} updateWorkbook={updateWorkbook} seleccionada={pestanaEditor.foco} onSeleccionar={fijarFocoEnSitio} onEditar={irAFila} />
            )}
            {pestana === "calculos" && (
              <PestanaCalculos structure={structure} survey={workbook?.survey ?? null} scope={logicScope} seleccionada={pestanaEditor.foco} onSeleccionar={fijarFocoEnSitio} onEditar={irAFila} onCampo={updateSurveyField} catalogs={catalogs} raizFormulario={settingsRecord?.name} onIrCon={pestanaEditor.irConFoco}
                onNuevo={workbook ? (despues, celdas) => { const nombre = addQuestion("calculate", null, undefined, despues != null && structure ? indiceInsercion(structure, { despuesDeFila: despues, seccionFila: null }, workbook.survey.rows.length) : indiceAlFinal(workbook), celdas); if (nombre) fijarFocoEnSitio(nombre); return nombre; } : undefined}
                onMover={structure ? (fila, despues) => updateWorkbook((d) => { const filas = moverDespuesDe(d.survey.rows, structure, fila, despues); if (filas) d.survey.rows = filas; }) : undefined}
                onArmar={(fila, formula, aux) => { let motivo: string | null = null; updateWorkbook((d) => { const r = aplicarArmado(d, fila, formula, aux); if (!r.ok) motivo = r.motivo; }); return motivo; }} />
            )}
            {pestana === "opciones" && workbook && (
              <PestanaOpciones
                workbook={workbook}
                onWorkbookChange={(next) => { dispatch({ type: "SET", workbook: next }); cerrarExportXlsform(); }}
                structure={structure}
                catalogs={catalogs}
                seleccionada={pestanaEditor.foco ?? activeCatalogName}
                onSeleccionar={(name) => { setCatalogFocus(name); fijarFocoEnSitio(name); }}
                onCrear={() => createCatalog(false)}
                onRename={renameCatalog}
                onAddChoice={addCatalogChoice}
                onChoiceChange={updateChoiceFields}
                onChoiceRemove={removeChoice}
                onChoiceMove={moveChoice}
                onDeleteCatalog={deleteCatalogAction}
                onIrAPregunta={irAPregunta}
                preguntaDeOrigen={preguntaDeLista}
                onFiltrar={pestanaEditor.irANuevoFiltro}
              />
            )}
            {pestana === "filtros" && (
              <ChoiceFiltersView
                open
                structure={structure}
                choicesColumns={workbook.choices.columns}
                choicesRows={workbook.choices.rows}
                seleccionada={pestanaEditor.foco}
                onSeleccionar={fijarFocoEnSitio}
                onEditar={irAFila}
                onProbar={(n) => pestanaEditor.irConFoco("probar", n)}
                workbook={workbook}
                catalogs={catalogs}
                onWorkbookChange={(next) => { dispatch({ type: "SET", workbook: next }); cerrarExportXlsform(); }}
              />
            )}
            {pestana === "probar" && (
              <FormSimulator
                workbook={workbook}
                structure={structure}
                pregunta={pestanaEditor.foco}
                onEditRow={irAFila}
                onIrAlConstructor={() => pestanaEditor.ir("constructor")}
              />
            )}
            {pestana === "resumen" && (
              <FormSummaryView
                nombre={activeFormName}
                workbook={workbook}
                structure={structure}
                diagnostics={diagnostics}
                onSelectRow={irAFila}
                seccionAbierta={pestanaEditor.foco}
                onSeccionAbierta={fijarFocoEnSitio}
                contenido={contenido}
                contexto={contextoResumen(
                  estadoCabecera,
                  {
                    formId: activeFormId,
                    escalasRepetidas,
                    onRevisarLogica: activeFormId ? () => { void openFormLogicReview(activeFormId); } : undefined,
                    onAbrirListas: abrirPestanaListas,
                    onIrAPregunta: irAPregunta,
                    onIrImpreso: () => irPestana("impreso"),
                  },
                )}
              />
            )}
            {pestana === "impreso" && (
              <PestanaImpreso
                key={`${projectScope ?? "no-project"}::${activeFormId ?? "no-form"}`}
                formId={activeFormId}
                workbook={workbook}
                structure={structure}
                storageKey={pdfDialogStorageKey(projectScope, activeFormId)}
                candidatas={matrixCandidates}
                consentimiento={consentQuestions}
                nombrePdf={pdfFilenameFromSource(source?.original_name)} nombreDelFormulario={activeFormName}
                parte={pestanaEditor.foco}
                onParte={(parte) => pestanaEditor.fijarFoco(parte)}
                onExportar={(formato, opciones) => { void onExportForm(formato, opciones); }}
                entrega={exportacionImpresa}
                onIrAPregunta={irAPregunta}
                onCampoPapel={updateSurveyField}
                ocupado={Boolean(busy) || exportacionImpresa.enCurso}
              />
            )}
          </EditorPestanas>

          {/* "Índice del instrumento" eliminado — la información que ofrece
              (variables, dependencias, referencias faltantes) ya está
              disponible en el Mapa de lógica y los avisos. */}
        </CompartidasProvider>
        </UsosEnModulosProvider>
      )}



      {versionNueva.version ? (
        <VersionNuevaDialog
          version={versionNueva.version}
          ocupado={versionNueva.ocupado}
          puedeAparte={canCreateForm}
          onAparte={() => { const v = versionNueva.version!; versionNueva.cerrar(); abrirImportado(v); }}
          onActualizar={() => { void versionNueva.actualizar(); }}
          onCerrar={versionNueva.cerrar}
        />
      ) : null}

      <LogicaExternaDialogo control={logicaExterna} formName={forms.find((f) => f.id === logicaExterna.formId)?.name ?? null} />
	      {smLogicDialogOpen && workbook ? createPortal((
	        <SurveyMonkeyLogicPopup
	          workbook={workbook}
	          sourceName={source?.original_name ?? null}
	          rules={smLogicRules}
	          visualRules={smVisualLogicRules}
	          existingKoboLogic={extractExistingKoboLogic(workbook)}
	          overrides={smLogicChoiceOverrides}
	          busy={Boolean(busy)}
	          reviewConfirmation={logicReviewFormId === activeFormId}
	          alternativa={activeFormId && logicReviewFormId === activeFormId ? <LogicaExternaDisparador formId={activeFormId} acciones={logicaExterna} /> : null}
	          onLogicDraftChange={updateSurveyMonkeyLogicDraft}
	          onRulesChange={(nextRules) => updateSurveyMonkeyLogicDraft(nextRules)}
	          onVisualRulesChange={updateSurveyMonkeyVisualRulesDraft}
	          onOverridesChange={updateSurveyMonkeyOverridesDraft}
	          onClose={() => {
	            smLogicPanel.cerrar();
	            setLogicReviewFormId(null);
	          }}
	          onApply={applySurveyMonkeyLogicFromEditor}
	        />
	      ), document.body) : null}

      {/* Toasts deslizables: mensajes efímeros de operaciones (import/export).
          El deck se monta una sola vez y se mantiene a nivel del editor —
          fuera del flujo Panel para que los toasts queden anclados a la
          esquina inferior-derecha sin romper el layout. */}
      <ToastDeck items={toasts.items} onDismiss={toasts.dismiss} />

      {usoYKoboAbierto && activeFormId ? (
        <UsoYKoboDialog formId={activeFormId} abierto onCerrar={() => setUsoYKoboAbierto(false)} onCambio={() => { void refreshBackendFormIndex().catch(() => undefined); }} onCorregir={(c) => corregirParaKobo(activeFormId, c)} />
      ) : null}

      {pegando ? (
        <PegarPreguntasDialog
          inicial={pegando.texto}
          destino={structure ? textoDestino(structure, pegando.destino, (n) => (esMetadato(n.typeInfo.base) ? "" : stripMarkdown(n.label)) || previewKindLabel(n)) : "Se agrega al inicio del formulario"}
          onAgregar={agregarPegadas}
          onCerrar={() => setPegando(null)}
        />
      ) : null}

      {ubicarEn != null && workbook ? (
        <UbicarEncuestaDialog
          formIdActivo={activeFormId}
          control={workbook}
          onCerrar={() => setUbicarEn(null)}
          onInsertar={(op) => {
            const donde = Math.min(ubicarEn, workbook.survey.rows.length);
            setUbicarEn(null);
            // Se prueba sobre una copia: un error no marca el borrador como cambiado ni deja un paso vacío al deshacer.
            const prueba = insertarUbicarEncuesta(structuredClone(workbook), donde, op);
            if ("error" in prueba) { toasts.push({ kind: "warn", title: "No se agregó el bloque", detail: prueba.error, durationMs: 6000 }); return; }
            updateWorkbook((d) => { insertarUbicarEncuesta(d, donde, op); });
            selectBuilderFocus({ kind: "survey", rowIndex: prueba.rowIndex });
          }}
        />
      ) : null}

      {/* Diálogo de importación SurveyMonkey vía API. */}
      {smImportPanel.abierto ? (
        <ImportSurveyMonkeyDialog
          fileId={null}
          fileName="SurveyMonkey API"
          onCancel={smImportPanel.cerrar}
          onComplete={onSurveyMonkeyImportComplete}
          onCampaignDeclared={({ formName }) => {
            smImportPanel.cerrar();
            void refreshBackendFormIndex().catch(() => undefined);
            toasts.push({ kind: "success", title: "Campaña agregada", detail: `Quedó declarada en "${formName}".`, durationMs: 6000 });
          }}
        />
      ) : null}

      {/* Diálogo del importador de Matriz PULSO IAC-CINDA (por audiencia). */}
      {matrizPulsoDialog ? (
        <MatrizPulsoDialog
          fileName={matrizPulsoDialog.fileName}
          audiences={matrizPulsoDialog.audiences}
          existingCount={forms.length}
          maxForms={MAX_FORMS}
          submitting={matrizPulsoSubmitting}
          onCancel={() => {
            if (matrizPulsoSubmitting) return;
            setMatrizPulsoDialog(null);
          }}
          onConfirm={onMatrizPulsoConfirm}
        />
      ) : null}

      {/* Panel de hallazgos del validador empírico — drawer flotante a la
          derecha. Aparece tras un import-with-logic con resultados. Click en
          un hallazgo navega al inspector de la pregunta target. */}
      {hallazgos.length > 0 && workbook ? (
        <HallazgosPanel
          hallazgos={hallazgos}
          onSelectTarget={(target) => {
            const surveyRows = workbook.survey?.rows ?? [];
            const surveyColumns = workbook.survey?.columns ?? [];
            const nameIdx = surveyColumns.findIndex((c) => c.toLowerCase() === "name");
            if (nameIdx < 0) return;
            const rowIndex = surveyRows.findIndex((row) => (row[nameIdx] ?? "") === target);
            if (rowIndex >= 0) setSelection({ kind: "survey", rowIndex });
          }}
          onClose={() => setHallazgos([])}
        />
      ) : null}
    </PageFrame>
  );
}

