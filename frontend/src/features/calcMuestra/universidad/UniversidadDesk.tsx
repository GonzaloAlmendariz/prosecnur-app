/**
 * Mesa universitaria "Muestra de aulas": orquesta las cinco secciones del rail
 * (Definición, Marco, Cálculo, Aulas y Salidas) montando la pestaña local
 * activa de cada una. Movida desde CalcMuestraPage (antes
 * OpinionUniversitariaDeskRevamp) con el mismo contrato de props; el estado de
 * navegación (sección, pestaña local y pestaña del laboratorio) sigue viviendo
 * en la página contenedora.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import {
  normalizeCalcMuestraCertificacionFacultad,
  normalizeCalcMuestraReferenciaCriterios,
  normalizeCalcMuestraSexoPorFacultad,
  type CalcMuestraAulasState,
  type CalcMuestraAlumnosPorChDecision,
  type CalcMuestraComponente,
  type CalcMuestraEstrato,
  type CalcMuestraEstudio,
  type CalcMuestraReferenciaAsistencia,
  type CalcMuestraWorkspace,
  type CalcMuestraWorkspaceAulasConfig,
  type CalcMuestraWorkspaceSourceBinding,
} from "../../../api/client";
import { rowsFrom, safeNumber, type ComponentePatch } from "../sharedCore";
import {
  UNIVERSITY_FACULTY_COMPONENT_ID,
  UNIVERSITY_TOTAL_COMPONENT_ID,
  type ClassroomLabTab,
} from "./shared/constants";
import { frameAuditNumber, marcoCriteriosDesactualizado } from "./shared/frame";
import { facultadesDesdeFrame } from "../dominio";
import { conDivisorDelMarco } from "./marco/divisorDelMarco";
import {
  componentFormulaBase,
  estratosDesdeFrame,
  materializeUniversityAulasTarget,
  normalizeUniversityAulasConfig,
  prepareUniversityStudyForCalculation,
  universityComponentForScenario,
  universityComponents,
  universityDefaultWorkspace,
  universityWorkspace,
  type UniversityAulasScenario,
} from "./shared/study";
import { universitySidebarTabs } from "./universidadTabs";
import { DefBasesTab, DefConsistenciaTab, DefEstudioTab, DefVariablesTab } from "./definicion";
import { AlumnosPorChMarcoTab, CursosHorarioMarcoTab, MarcoAulasTab, MarcoPoblacionTab } from "./marco";
import { ExploradorBasesTab } from "./definicion/ExploradorBasesTab";
import { DefHistoricoTab } from "./definicion/DefHistoricoTab";
import { useHistoricoStore, useHistoricoVigente } from "./historico/historicoStore";
import { applyAlumnosPorChDecision } from "./marco/alumnosPorChDecisionHandoff";
import { CriteriosMarcoTab } from "./criterios";
import { type CriterioGeneralFila } from "./criterios/CriteriosGeneralesCard";
import { criteriosGeneralesDeEstudio } from "./criterios/criteriosGeneralesModel";
import { criteriosMarcoDeEstudio } from "./criterios/criteriosMarcoModel";
import { SalidasCoincidenciaTab } from "./salidas/SalidasCoincidenciaTab";
import { claveFicha, fichaDeFacultad, filasParaFichas } from "./criterios/fichaFacultadModel";
import { CalculoCertezaTab, CalculoCursosHorarioFacultadTab, CalculoDisenoTab, CalculoDistribucionTab, CalculoPropuestasTab, type CertezaEstratoPayload } from "./calculo";
import { DistribucionElegiblesCard } from "./calculo/DistribucionElegiblesCard";
import { MuestraOperativaCard } from "./calculo/MuestraOperativaCard";
import { TasaEfectividadFacultadCard } from "./calculo/TasaEfectividadFacultadCard";
import { FuenteEfectividadCard } from "./calculo/FuenteEfectividadCard";
import { contarTauManuales, declararTauGlobal, tauReseteados } from "./shared/efectividadFuente";
import {
  AulasAuditoriaTab,
  AulasMetodoTab,
  AulasObjetivoTab,
  AulasReemplazosTab,
  AulasSeleccionTab,
  AulasSolidezTab,
  AulasPerfilTab,
  AulasSimulacionTab,
  buildClassroomLabModel,
} from "./aulas";
import { RelatoTab } from "./aulas/relato/RelatoTab";
import { conRerandomizacionDelEstudio } from "./aulas/criterioRerandomizacion";
import { AulasRerandomizacionTab } from "./aulas/AulasRerandomizacionTab";
import { conAfijacionDelEstudio } from "./aulas/afijacionTargets";
import { estratosConAjusteAula, estratosConAulaExtra, estratosConAulasFijadas, estratosConMinimosCertificados, estratosConNotaOperativa, estratosDelComponente } from "./aulas/certificacionAcciones";
import { declararEscenarioEscribe, escenarioEnVigor } from "./shared/escenarioEnVigor";
import {
  SalidasCierreTab,
  SalidasEntregablesTab,
  SalidasMonitoreoTab,
  SalidasResultadosTab,
} from "./salidas";
import type { EntregaEnPantalla, PaqueteDefensaEntregas } from "../entregas/modeloEntrega";
import type { MotorEfectivo } from "../motor/usePerfilEfectivo";
import { useMotorStore } from "../store";
import { TabCobertura } from "../motor/pestanas/TabCobertura";
import { UniversityTabHeader } from "./ui/UniversityTabHeader";
import { pasosDeAulas, pestanaDelPaso } from "./ui/pasosAulas";
import { universityFrameSourceBindings } from "./shared/categorias";
import { CambiarTipoEstudio } from "../general/CambiarTipoEstudio";

export function universityContextTabId(section: string, key: string) {
  return `cmv2-context-tab-${section}-${key}`;
}

/** El rótulo de cada sección en la barra de arriba (lib/modules.ts): el antetítulo de la pestaña lo repite. */
const ROTULO_SECCION: Record<string, string> = {
  definicion: "Datos",
  marco: "Marco",
  calculo: "Cálculo",
  aulas: "Selección",
  salidas: "Entrega",
};

export function UniversidadDesk({
  estudio,
  workspace,
  aulasState: aulasStatePagina,
  aulasStateComprobado = true,
  motorPideRefirmarAlumnosCh = false,
  referenciaAsistencia: referenciaPagina,
  motor,
  busy,
  activeSection,
  activeLocalTab,
  activeFocus,
  activeLabTab,
  onTitulo,
  onContexto,
  onWorkspace,
  onComponente,
  onSetComponentes,
  onInvalidateAulasArtifacts,
  onCalcular,
  onCompararAulas,
  onSeleccionarAulas,
  onMedirCerteza,
  midiendoCerteza = false,
  onSimularReemplazos,
  onSourceUpload,
  onSourceBuild,
  onReferenceSheetChange,
  uploadingSourceId,
  calculando,
  onGenerarReporte,
  reporteDisponible,
  reporteStale,
  reporteEntrega,
  onExportarAulas,
  anexoEntrega,
  onGenerarPaqueteDefensa,
  paqueteEnCurso,
  paqueteEntregas,
  onNavigate,
  onPatchEstudio,
  onCambiarTipo,
}: {
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  /** ¿La página ya consultó el estado de aulas? Sin esto, `aulasState: null`
   *  se lee como «no hay marco» cuando significa «aún no pregunté». */
  aulasStateComprobado?: boolean;
  /** F36 · El motor rechazó comparar por `decision_stale`; reabre la refirma. */
  motorPideRefirmarAlumnosCh?: boolean;
  referenciaAsistencia: CalcMuestraReferenciaAsistencia | null;
  motor: MotorEfectivo;
  busy: string | null;
  activeSection: string;
  activeLocalTab: string;
  activeFocus: string | null;
  activeLabTab: ClassroomLabTab;
  onGenerarReporte: (formato: "html" | "pdf") => void;
  reporteDisponible: boolean;
  reporteStale: boolean;
  /** Reporte, anexo y paquete por el kit de entregables (ADR 0133): estado y cierre de cada contenedor. */
  reporteEntrega: EntregaEnPantalla;
  onExportarAulas: () => void;
  anexoEntrega: EntregaEnPantalla;
  onGenerarPaqueteDefensa: (formato: "html" | "pdf") => void;
  paqueteEnCurso: boolean;
  paqueteEntregas: PaqueteDefensaEntregas;
  onTitulo: (titulo: string) => void;
  onContexto: (campo: "cliente" | "tipo_cliente" | "descripcion_libre", valor: string) => void;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
  onComponente: (id: string, patch: ComponentePatch) => void;
  onSetComponentes: (componentes: CalcMuestraComponente[]) => void;
  onInvalidateAulasArtifacts: () => void;
  onCalcular: (estudioOverride?: CalcMuestraEstudio) => void | Promise<void>;
  onCompararAulas: (config: CalcMuestraWorkspaceAulasConfig, simulationRuns: number) => void | Promise<void>;
  onSeleccionarAulas: (config: CalcMuestraWorkspaceAulasConfig, methodId?: string) => void | Promise<void>;
  onMedirCerteza: (payload: { estratos: CertezaEstratoPayload[]; nivel: number }) => void | Promise<void>;
  midiendoCerteza?: boolean;
  onSimularReemplazos: (config: CalcMuestraWorkspaceAulasConfig) => void | Promise<void>;
  onSourceUpload: (binding: CalcMuestraWorkspaceSourceBinding, file: File) => void | Promise<void>;
  onSourceBuild: (workspace: CalcMuestraWorkspace) => void | Promise<void>;
  onReferenceSheetChange: (
    binding: CalcMuestraWorkspaceSourceBinding,
    workspace: CalcMuestraWorkspace,
  ) => void | Promise<void>;
  uploadingSourceId: string | null;
  calculando: boolean;
  /** Navegación del Recorrido: cambia de sección del rail y/o de pestaña local. */
  onNavigate: (section: string, tab?: string) => void;
  /** Cierra el diseño (`modo_trabajo`). Sin esto la pestaña Cierre no puede
   *  sacar al estudio de «propuesta preliminar» y su reporte se titula así
   *  para siempre. */
  onPatchEstudio?: (patch: Partial<CalcMuestraEstudio>) => void;
  /** Vuelve al selector de tipo. Como en Muestra general y Acreditación, vive
   *  en la ficha del estudio: aulas no tenía salida a otro tipo. */
  onCambiarTipo?: () => void;
}) {
  // ADR 0146: tras cambiar el histórico, la referencia y el estado de aulas
  // vigentes son los de la respuesta, hasta que la página traiga otros.
  const { referencia: referenciaAsistencia, aulas: aulasState } = useHistoricoVigente(referenciaPagina, aulasStatePagina);
  const historicoVigente = useHistoricoStore((s) => s.historico);
  const baseWorkspace = useMemo(
    () => workspace.frame_mode === "opinion_universitaria"
      ? workspace
      : { ...universityDefaultWorkspace(), ...workspace, frame_mode: "opinion_universitaria" as const },
    [workspace],
  );
  const [totalComp, facultyComp] = useMemo(() => universityComponents(estudio.componentes), [estudio.componentes]);
  const syncedWorkspace = useMemo(
    () => universityWorkspace(baseWorkspace, totalComp, facultyComp),
    [baseWorkspace, totalComp, facultyComp],
  );
  const [draftTargets, setDraftTargets] = useState<Record<string, number>>({});
  const [reporteFormato, setReporteFormato] = useState<"html" | "pdf">("html");
  const activePanelRef = useRef<HTMLDivElement>(null);

  const currentTotal = estudio.componentes.find((c) => c.actor_id === UNIVERSITY_TOTAL_COMPONENT_ID);
  const currentFaculty = estudio.componentes.find((c) => c.actor_id === UNIVERSITY_FACULTY_COMPONENT_ID);
  const needsSync =
    estudio.componentes.length !== 2 ||
    !currentTotal ||
    !currentFaculty ||
    currentTotal.tecnica !== totalComp.tecnica ||
    currentFaculty.tecnica !== facultyComp.tecnica ||
    currentTotal.actor !== totalComp.actor ||
    currentFaculty.actor !== facultyComp.actor ||
    workspace.frame_mode !== "opinion_universitaria" ||
    workspace.escenarios.length !== syncedWorkspace.escenarios.length ||
    syncedWorkspace.escenarios.some((expected, i) => {
      const current = workspace.escenarios[i];
      return !current ||
        current.id !== expected.id ||
        current.component_id !== expected.component_id ||
        current.redondeo_multiplo !== expected.redondeo_multiplo;
    });

  useEffect(() => {
    if (!needsSync) return;
    onSetComponentes([totalComp, facultyComp]);
    onWorkspace(syncedWorkspace);
  }, [facultyComp, needsSync, onSetComponentes, onWorkspace, syncedWorkspace, totalComp]);

  // Auto-reparación del handoff Marco → Cálculo: proyectos guardados antes del
  // sync automático pueden traer marco construido pero estudio en N = 0. Al
  // detectar ese estado, el estudio absorbe N y estratos del frame una vez
  // (marco_validado > 0 corta el efecto en el siguiente render).
  const framePoblacion = aulasState?.frame?.population;
  const frameAulas = aulasState?.frame ?? null;
  useEffect(() => {
    if (needsSync) return;
    if (safeNumber(totalComp.marco.marco_validado) > 0) return;
    const sync = estratosDesdeFrame(rowsFrom<Record<string, unknown>>(framePoblacion));
    if (!sync) return;
    // El divisor de cada facultad —cuántos alumnos caben en un curso-horario—
    // sale del perfil del marco recién cargado, no del mapa de referencia de
    // 2025. Sin esto el motor divide por los tamaños del año pasado aunque la
    // base sea otra, y `min_media_mediana` nunca puede dispararse porque la
    // mediana no llega.
    const estratos = conDivisorDelMarco(sync.estratos, facultadesDesdeFrame(frameAulas));
    const marcoPatch = {
      universo_bruto: sync.total,
      marco_validado: sync.total,
      marco_contactable: sync.total,
      estado: "validado" as const,
      estratos,
    };
    onSetComponentes([
      { ...totalComp, marco: { ...totalComp.marco, ...marcoPatch }, resultado: null },
      { ...facultyComp, marco: { ...facultyComp.marco, ...marcoPatch }, resultado: null },
    ]);
  }, [facultyComp, frameAulas, framePoblacion, needsSync, onSetComponentes, totalComp]);

  function setDraftTarget(componentId: string, value: number) {
    setDraftTargets((prev) => ({ ...prev, [componentId]: Math.max(0, Math.round(value)) }));
  }

  function applyTarget(componentId: string, value: number) {
    const target = Math.round(value);
    const comp = componentId === totalComp.id ? totalComp : facultyComp;
    const formula = componentFormulaBase(comp);
    if (formula && target < formula) return;
    const nextComp: CalcMuestraComponente = {
      ...comp,
      meta: {
        ...comp.meta,
        tipo: "objetivo",
        valor: target,
        variable_control: "facultad_sexo",
      },
      resultado: null,
    };
    const nextTotal = componentId === totalComp.id ? nextComp : totalComp;
    const nextFaculty = componentId === facultyComp.id ? nextComp : facultyComp;
    const nextWorkspace = universityWorkspace(syncedWorkspace, nextTotal, nextFaculty);
    const nextEstudio = { ...estudio, componentes: [nextTotal, nextFaculty], workspace: nextWorkspace };
    onSetComponentes(nextEstudio.componentes);
    onWorkspace(nextWorkspace);
    setDraftTargets((prev) => {
      const next = { ...prev };
      delete next[componentId];
      return next;
    });
    void onCalcular(nextEstudio);
  }

  function calculateSample() {
    const nextEstudio = prepareUniversityStudyForCalculation(
      { ...estudio, componentes: [totalComp, facultyComp], workspace: syncedWorkspace },
      syncedWorkspace,
      useMotorStore.getState().perfil.resumenEstAula,
    );
    onSetComponentes(nextEstudio.componentes);
    if (nextEstudio.workspace) onWorkspace(nextEstudio.workspace);
    void onCalcular(nextEstudio);
  }

  const selectedSection = ["definicion", "marco", "aulas", "calculo", "salidas"].includes(activeSection)
    ? activeSection
    : "definicion";
  // Motor reactivo: perfil efectivo (proyecto/manual/ejemplo) y resultados
  // en vivo, compartidos por la franja de resultados y las pestañas del motor.
  const opcionalesActivosMotor = useMotorStore((s) => s.decisiones.opcionalesActivos);
  const escenarioAulas = useMotorStore((s) => s.decisiones.escenario);
  const cursosHorarioConfirmado = useMotorStore((s) => s.decisiones.cursosHorarioConfirmado);
  const invalidarCursosHorarioPorMarco = useMotorStore((s) => s.invalidarCursosHorarioPorMarco);

  // Reconstrucción del marco duro (motor R): habilitada cuando hay una fuente
  // DEL MARCO con archivo declarado. La referencia histórica es analítica y no
  // acredita este gate. La suite de criterios lo dispara al aplicar cambios.
  const puedeReconstruirMarco = universityFrameSourceBindings(syncedWorkspace.source_bindings)
    .some((binding) => binding.file_id);

  const localTabs = universitySidebarTabs({
    activeSection: selectedSection,
    estudio,
    workspace: syncedWorkspace,
    aulasState,
    historico: historicoVigente,
  }) ?? [];
  const selectedLocalTab = localTabs.some((tab) => tab.id === activeLocalTab)
    ? activeLocalTab
    : localTabs[0]?.id ?? "";
  const activeContextTabKey = selectedSection === "aulas" ? activeLabTab : selectedLocalTab;
  const activeContextTabId = universityContextTabId(selectedSection, activeContextTabKey);
  const showLocalTab = (tabId: string) => selectedLocalTab === tabId;

  useLayoutEffect(() => {
    activePanelRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [selectedSection, activeContextTabKey]);
  const activeTabMeta = selectedSection === "aulas"
    ? localTabs.find((tab) => tab.classroomTab === activeLabTab)
    : localTabs.find((tab) => tab.id === selectedLocalTab);
  const componentMarcoReady = safeNumber(totalComp.marco.marco_validado) > 0 && (totalComp.marco.estratos ?? []).some((e) => safeNumber(e.N) > 0);
  const aulasFrameReady = Boolean(
    aulasState?.frame &&
    (
      rowsFrom(aulasState.frame.population).length > 0 ||
      rowsFrom(aulasState.frame.aula_frame).length > 0 ||
      frameAuditNumber(aulasState.frame, "population_n") > 0 ||
      frameAuditNumber(aulasState.frame, "classroom_n") > 0
    ),
  );
  const marcoReady = componentMarcoReady || aulasFrameReady;
  // Frescura del marco para la tab de Cálculo: si los criterios cambiaron desde
  // que se construyó el marco, el # de CH del marco (y por tanto el # de aulas)
  // puede estar stale. Misma señal que la tab de Marco, para que Cálculo nunca
  // muestre aulas de un marco viejo en silencio. La permutación del método (min/
  // media/mediana/LI) queda libre: solo se gatea la frescura del marco.
  const marcoDesactualizado = useMemo(
    () => {
      const configVigente = normalizeUniversityAulasConfig(syncedWorkspace.aulas_config);
      return marcoCriteriosDesactualizado(
        aulasState?.frame,
        configVigente.criterios_seleccion,
        configVigente.teacher_type_orden,
        { config: configVigente, opcionalesActivos: opcionalesActivosMotor },
      );
    },
    [aulasState?.frame, syncedWorkspace.aulas_config, opcionalesActivosMotor],
  );
  useEffect(() => {
    if (cursosHorarioConfirmado) invalidarCursosHorarioPorMarco(marcoDesactualizado);
  }, [marcoDesactualizado, cursosHorarioConfirmado, invalidarCursosHorarioPorMarco]);
  function seleccionarEscenarioAulas(next: UniversityAulasScenario) {
    // La guarda pregunta si `next` ya esta DECLARADO, no si coincide con el
    // valor del store. El store responde `e1` mientras nadie elija, asi que
    // comparar contra el dejaba muerto el boton P1 en cuanto la pantalla
    // mostraba P2 por inferencia: el usuario veia P2 marcado, clickeaba P1 y
    // no pasaba nada. Sin declaracion previa cualquier clic tiene que
    // escribirse, porque el clic ES la declaracion.
    if (!declararEscenarioEscribe(vigor, next)) return;
    onWorkspace(materializeUniversityAulasTarget({
      workspace: syncedWorkspace,
      escenario: next,
      totalComp,
      facultyComp,
    }));
    useMotorStore.getState().setEscenario(next);
  }
  function confirmarAlumnosPorCh(decision: CalcMuestraAlumnosPorChDecision) {
    const next = applyAlumnosPorChDecision({
      workspace: syncedWorkspace,
      componentes: [totalComp, facultyComp],
      decision,
    });
    onWorkspace(next.workspace);
    onSetComponentes(next.componentes);
    onInvalidateAulasArtifacts();
    useMotorStore.getState().invalidarCursosHorario();
  }
  // Bloques que R deriva al servir y que hasta ahora sólo vivían en el payload:
  // el margen de aulas por facultad viaja en `aulas_por_estrato` del componente
  // que dimensiona por facultad, y el balance de sexo en la selección.
  //
  // Exigir `margen` para aceptar las filas era un error medido contra HSVG2026:
  // ese campo lo publica R desde hace poco, así que un estudio calculado ANTES
  // trae `aulas_por_estrato` completo —estrato, N, cuota, aulas_base— y aun así
  // la tarjeta se caía entera y mostraba CERO facultades. El margen es UNO de
  // los seis pasos; su ausencia se pinta como «—», no borra los otros cinco.
  const margenFilas = useMemo(
    () => filasParaFichas(estudio.componentes ?? [], facultyComp),
    [estudio.componentes, facultyComp],
  );
  // Las reglas propias de cada facultad viven en la suite de criterios del
  // config vigente, indexadas por la clave normalizada del motor.
  const criteriosSeleccionVigente =
    (syncedWorkspace.aulas_config as { criterios_seleccion?: unknown } | undefined)
      ?.criterios_seleccion ?? null;
  const minimoGeneral = (() => {
    const cfg = syncedWorkspace.aulas_config as
      | { filters?: { min_eligible_per_class?: unknown } }
      | undefined;
    const n = Number(cfg?.filters?.min_eligible_per_class);
    return Number.isFinite(n) ? n : null;
  })();
  const referenciaCriterios = useMemo(
    () => normalizeCalcMuestraReferenciaCriterios(aulasState?.referencia_criterios ?? null),
    [aulasState?.referencia_criterios],
  );
  // Las cuentas por facultad salen del marco vigente; el histórico las enfrenta.
  const fichasFacultad = useMemo(() => {
    const af = aulasState?.frame?.aula_frame ?? [];
    const catalogo = new Map<string, number>();
    const elegibles = new Map<string, number>();
    const plazas = new Map<string, number[]>();
    for (const row of af as Array<Record<string, unknown>>) {
      const k = claveFicha(String(row.faculty ?? ""));
      if (!k) continue;
      catalogo.set(k, (catalogo.get(k) ?? 0) + 1);
      if (row.included === true) {
        elegibles.set(k, (elegibles.get(k) ?? 0) + 1);
        const n = Number(row.eligible_n);
        if (Number.isFinite(n)) plazas.set(k, [...(plazas.get(k) ?? []), n]);
      }
    }
    // M1 del sorteo vigente, por facultad: alimenta el paso 7 de la ficha
    // («Titulares seleccionados» contra los titulares 2025 de la referencia).
    // Sin selección corrida el mapa queda vacío y el paso viaja null, no 0.
    const titularesM1 = new Map<string, number>();
    const seleccionFilas = (aulasState?.selection as { selection?: unknown } | null)?.selection;
    if (Array.isArray(seleccionFilas)) {
      for (const raw of seleccionFilas) {
        const r = raw as { wave?: unknown; faculty?: unknown };
        if (r?.wave !== "M1" || typeof r.faculty !== "string") continue;
        const k = claveFicha(r.faculty);
        titularesM1.set(k, (titularesM1.get(k) ?? 0) + 1);
      }
    }
    return (margenFilas ?? []).map((fila) => {
      const k = claveFicha(fila.estrato);
      const v = [...(plazas.get(k) ?? [])].sort((a, b) => a - b);
      // El estadístico que dimensiona es el que R aplicó; si no lo publicó, no
      // se inventa uno distinto.
      const est = Number.isFinite(fila.avg_conglomerado) ? fila.avg_conglomerado : null;
      return fichaDeFacultad(
        fila,
        catalogo.get(k) ?? null,
        elegibles.get(k) ?? (v.length || null),
        est,
        referenciaCriterios,
        criteriosSeleccionVigente,
        minimoGeneral,
        titularesM1.size ? (titularesM1.get(k) ?? null) : null,
      );
    });
  }, [aulasState?.frame?.aula_frame, aulasState?.selection, margenFilas, referenciaCriterios, criteriosSeleccionVigente, minimoGeneral]);
  // Los criterios que deciden qué aulas entran. Se leen del config QUE PRODUJO
  // EL MARCO (`aulasState.config`), no del workspace: son dos copias distintas y
  // la del workspace puede ir por detrás. Medido en HSVG2026 con el marco
  // reconstruido: el workspace decía «nivel: no se aplica» y «facultades
  // excluidas: ninguna» mientras el motor tenía los rangos y las dos escuelas
  // fuera.
  const criteriosMarco = useMemo<CriterioGeneralFila[]>(() => {
    const delMotor = aulasState?.config as
      | { criterios_seleccion?: unknown; filters?: Record<string, unknown> }
      | undefined;
    return criteriosMarcoDeEstudio(
      delMotor?.criterios_seleccion ?? criteriosSeleccionVigente,
      delMotor?.filters ??
        (syncedWorkspace.aulas_config as { filters?: Record<string, unknown> } | undefined)?.filters,
    );
  }, [aulasState?.config, criteriosSeleccionVigente, syncedWorkspace.aulas_config]);
  // La afijación del diseño viaja en el config del seleccionar: sin esto el
  // sorteo reparte por masa de elegibles e ignora el aulas_base por facultad
  // que el propio cálculo publicó (medido: desvío 68/202 en HSVG2026).
  // Las acciones de la seccion Calculo escriben en el MISMO componente que sus
  // pestañas muestran. `compActivo` se resuelve por el escenario del workspace
  // y las pestañas de Calculo por el del motor: cuando los dos difieren, el
  // editor enseña un numero y escribe en otro sitio.
  //
  // Y los dos difieren hoy: `escenarioAulas` sale del store, que responde `e1`
  // mientras nadie elija. Medido en HSVG 2026 el 2026-08-27: el sorteo sellado
  // dimensiono con el componente de Facultades en las quince facultades y
  // `motor_recorrido.decisiones` estaba vacio, con lo cual estas pestañas
  // enseñaban el de Universidad y las fijaciones de la certificacion habrian
  // aterrizado ahi —en el componente que el estudio NO usa—.
  //
  // El selector sigue leyendo el store (`seleccionarEscenarioAulas` compara
  // contra lo declarado: si comparara contra lo inferido, elegir el escenario
  // que ya rige seria un no-op y la decision nunca quedaria escrita).
  const vigor = useMemo(
    () => escenarioEnVigor({
      workspace: syncedWorkspace,
      componentes: [totalComp, facultyComp],
      seleccion: aulasState?.selection ?? null,
    }),
    [syncedWorkspace, totalComp, facultyComp, aulasState?.selection],
  );
  const escenarioVigente = vigor.escenario;
  const compCalculo = escenarioVigente === "e2" ? facultyComp : totalComp;

  const sexoBalance = useMemo(
    () => normalizeCalcMuestraSexoPorFacultad(
      (aulasState?.selection as { sexo_por_facultad?: unknown } | null)?.sexo_por_facultad ?? null,
    ),
    [aulasState?.selection],
  );
  // ADR 0082: el criterio de rerandomizacion viaja con la config del sorteo,
  // derivado del estudio como la afijacion. Adjuntarlo NO la enciende: eso lo
  // decide el analista, porque cambia el diseño.
  const onSeleccionarAulasConAfijacion = useCallback(
    (config: CalcMuestraWorkspaceAulasConfig, methodId?: string) =>
      onSeleccionarAulas(
        conRerandomizacionDelEstudio(
          conAfijacionDelEstudio(config, margenFilas),
          compCalculo,
          sexoBalance,
        ),
        methodId,
      ),
    [onSeleccionarAulas, margenFilas, compCalculo, sexoBalance],
  );
  // La certificación por facultad de la selección (Gonzalo: «tiene que
  // certificarse de esa forma»): derivada al servir por el motor, la UI solo
  // la normaliza y la muestra.
  // Acción REGISTRADA desde la certificación: «darle un aula más» a una
  // facultad fija sus titulares en el estrato del estudio (aulas_base_fijas);
  // invalidar los artefactos deja los banners existentes guiando el
  // recalcular → seleccionar que la aplica. Nada manual.
  const certificacionFacultad = useMemo(
    () => normalizeCalcMuestraCertificacionFacultad(
      (aulasState?.selection as { certificacion_facultad?: unknown } | null)?.certificacion_facultad ?? null,
    ),
    [aulasState?.selection],
  );
  const labModel = useMemo(
    () => buildClassroomLabModel({
      workspace: syncedWorkspace,
      totalComp,
      facultyComp,
      aulasState,
      marcoDesactualizado,
      // Sin esto Selección no ve las fijaciones —el normalizado trae el marco
      // del otro componente— y su aviso de «fijaste titulares, recalcula» no
      // se enciende nunca.
      estratosPropios: estratosDelComponente(
        estudio.componentes,
        universityComponentForScenario([totalComp, facultyComp], syncedWorkspace)?.id ?? facultyComp.id,
      ),
    }),
    [syncedWorkspace, totalComp, facultyComp, aulasState, marcoDesactualizado],
  );
  const calculationReady = labModel.selectedResultReady;
  const selectionReady = labModel.selectionReady;
  // H2 (2026-08-19): estas acciones escribian SIEMPRE en facultyComp, pero el
  // motor dimensiona con el componente del ESCENARIO ACTIVO (selectedComp) —
  // en e1 la fijacion caia en un componente que nadie leia. Ambas apuntan al
  // componente que el motor usa; el letrero lee el mismo.
  const compActivo = labModel.selectedComp ?? facultyComp;
  // Los criterios generales de Coincidencia leen el componente ACTIVO — la
  // misma raiz que H2: leian facultyComp (deff/sobremuestra de fabrica, jamas
  // tocados) mientras el motor dimensiona con selectedComp, y la ficha
  // declaraba «no coincide» contra 2025 siendo identicos (medido 2026-08-19:
  // ficha 1.5/20% vs activo 2/x1,5).
  const criteriosGenerales = useMemo<CriterioGeneralFila[]>(
    () =>
      criteriosGeneralesDeEstudio({
        parametros: compActivo?.parametros as Record<string, unknown> | undefined,
        decision: (syncedWorkspace.aulas_config as
          { alumnos_por_ch_decision?: Record<string, unknown> } | undefined)
          ?.alumnos_por_ch_decision,
        selector: syncedWorkspace.aulas_config as Record<string, unknown> | undefined,
        aulasMarco:
          (aulasState?.frame?.aula_frame ?? []).filter(
            (r) => (r as Record<string, unknown>).included === true,
          ).length || null,
        filas: margenFilas,
      }),
    [margenFilas, aulasState?.frame?.aula_frame, compActivo, syncedWorkspace.aulas_config],
  );
  // Los estratos del componente REAL, no los del normalizado.
  //
  // `universityComponents` reparte UN SOLO marco a los dos componentes: el de
  // universidad manda si tiene estratos, y el de facultad recibe ESOS. Como
  // `aulas_base_fijas` es una decisión por componente y no dato del marco, el
  // componente de facultad llega a la UI sin sus propias fijaciones. Parchear
  // sobre esa copia y mandarla las BORRA, porque `updateComponente` reemplaza
  // `estratos` entero en vez de fundirlo estrato a estrato.
  //
  // Medido en HSVG2026 el 2026-08-27: un solo clic de «+1» sobre ARQUITECTURA
  // dejaba el componente de facultad con **1 fijación de 9** donde tenía
  // **15 que sumaban 174** — las catorce decisiones restantes desaparecían sin
  // aviso, y con ellas el objetivo que el sorteo ya había usado.
  const estratosPropiosDe = useCallback(
    (id: string, respaldo: CalcMuestraEstrato[] | null | undefined) =>
      estratosDelComponente(estudio.componentes, id, respaldo),
    [estudio.componentes],
  );

  const onAgregarAulaFacultad = useCallback(
    (facultad: string, aulasActuales: number) => {
      if (!compActivo) return;
      const nuevos = estratosConAulaExtra(estratosPropiosDe(compActivo.id, compActivo.marco?.estratos), facultad, aulasActuales);
      if (!nuevos) return;
      onComponente(compActivo.id, { marco: { estratos: nuevos } });
      onInvalidateAulasArtifacts();
    },
    [compActivo, estratosPropiosDe, onComponente, onInvalidateAulasArtifacts],
  );
  // La fuente de la tasa vive anotada en el marco: declararla sin reconstruir
  // no cambiaría ningún número. Se escribe en el estudio y se reconstruye con
  // ese mismo workspace, sin esperar a que el estado se propague.
  const declararEfectividad = useCallback(
    (efectividad: CalcMuestraWorkspaceAulasConfig["efectividad"]) => {
      const siguiente = {
        ...syncedWorkspace,
        aulas_config: {
          ...(syncedWorkspace.aulas_config as CalcMuestraWorkspaceAulasConfig),
          efectividad,
        },
      };
      onWorkspace(siguiente);
      void onSourceBuild(siguiente);
    },
    [syncedWorkspace, onWorkspace, onSourceBuild],
  );
  const onAjustarAulaFacultad = useCallback(
    (facultad: string, aulasActuales: number, delta: 1 | -1) => {
      if (!compActivo) return;
      const nuevos = estratosConAjusteAula(estratosPropiosDe(compActivo.id, compActivo.marco?.estratos), facultad, aulasActuales, delta);
      if (!nuevos) return;
      onComponente(compActivo.id, { marco: { estratos: nuevos } });
      onInvalidateAulasArtifacts();
    },
    [compActivo, estratosPropiosDe, onComponente, onInvalidateAulasArtifacts],
  );


  // Decision de Gonzalo (2026-08-27), «se muda a calculo»: el editor del
  // reparto por facultad deja de vivir solo dentro de la tarjeta de
  // certificacion —que no existe hasta haber sorteado— y baja a la tabla de
  // Calculo · Cursos-horario requeridos, donde el numero se lee por primera
  // vez.
  const onAjustarAulaCalculo = useCallback(
    (facultad: string, aulasActuales: number, delta: 1 | -1) => {
      if (!compCalculo) return;
      const nuevos = estratosConAjusteAula(estratosPropiosDe(compCalculo.id, compCalculo.marco?.estratos), facultad, aulasActuales, delta);
      if (!nuevos) return;
      onComponente(compCalculo.id, { marco: { estratos: nuevos } });
      onInvalidateAulasArtifacts();
    },
    [compCalculo, estratosPropiosDe, onComponente, onInvalidateAulasArtifacts],
  );

  // El panel «¿Alcanza?» publica el minimo certificado en la seccion Calculo;
  // sin esto la unica forma de aplicarlo es cruzar a Aulas · Seleccion y pulsar
  // el stepper tantas veces como diga la diferencia.
  const onNotaAulaCalculo = useCallback(
    (facultad: string, nota: string) => {
      if (!compCalculo) return;
      const nuevos = estratosConNotaOperativa(
        estratosPropiosDe(compCalculo.id, compCalculo.marco?.estratos), facultad, nota,
      );
      if (!nuevos) return;
      // Escribir el motivo NO invalida nada: no cambia ningún número, sólo
      // dice por qué. Invalidar aquí obligaría a recalcular por documentar.
      onComponente(compCalculo.id, { marco: { estratos: nuevos } });
    },
    [compCalculo, estratosPropiosDe, onComponente],
  );

  const onFijarAulasFacultad = useCallback(
    (facultad: string, aulas: number) => {
      if (!compCalculo) return;
      const nuevos = estratosConAulasFijadas(estratosPropiosDe(compCalculo.id, compCalculo.marco?.estratos), facultad, aulas);
      if (!nuevos) return;
      onComponente(compCalculo.id, { marco: { estratos: nuevos } });
      onInvalidateAulasArtifacts();
    },
    [compCalculo, estratosPropiosDe, onComponente, onInvalidateAulasArtifacts],
  );

  // Todas las facultades cortas a su mínimo certificado, de un clic.
  //
  // Las mide la misma corrida y sus mínimos son independientes, pero fijar UNA
  // invalida el resultado del componente y la pantalla de certeza se queda sin
  // nada sobre lo que medir. De a una, aplicar la evidencia de una sola corrida
  // costaba una ronda de fijar → recalcular → volver a medir por facultad.
  const onFijarTodasLasCortas = useCallback(() => {
    if (!compCalculo) return;
    const filas = aulasState?.certeza?.filas;
    if (!Array.isArray(filas) || !filas.length) return;
    const nuevos = estratosConMinimosCertificados(
      estratosPropiosDe(compCalculo.id, compCalculo.marco?.estratos),
      filas.map((fila) => ({ label: fila.label, aulas: fila.aulas_certeza, brecha: fila.brecha })),
    );
    if (!nuevos) return;
    onComponente(compCalculo.id, { marco: { estratos: nuevos } });
    onInvalidateAulasArtifacts();
  }, [compCalculo, aulasState?.certeza, estratosPropiosDe, onComponente, onInvalidateAulasArtifacts]);

  // Marco construido pero cálculo en N = 0 y sin población en memoria
  // (proyectos guardados antes del sync automático): la reparación exige
  // reconstruir el marco desde la base embebida — CTA visible de un clic.
  const marcoDesincronizado =
    aulasFrameReady &&
    !componentMarcoReady &&
    rowsFrom(aulasState?.frame?.population).length === 0 &&
    universityFrameSourceBindings(syncedWorkspace.source_bindings)
      .some((binding) => binding.file_id);

  // Ítem 9 de la oleada 3b (C4): la cabecera de pestaña y el indicador de
  // pasos van DENTRO del panel activo, que es el único dueño del scroll, y se
  // desplazan con el contenido como en la maqueta. Fijos encima del panel le
  // dejaban 174 px útiles a 1024x600.
  const cabeceraPestana = activeTabMeta ? (
    <UniversityTabHeader
      tab={activeTabMeta}
      seccion={ROTULO_SECCION[selectedSection]}
      pestanaN={localTabs.indexOf(activeTabMeta) + 1}
      pestanaDe={localTabs.length}
      pasos={pasosDeAulas(selectedSection, activeTabMeta.id, localTabs)}
      onElegirPaso={(pasoId) => {
        const destino = pestanaDelPaso(selectedSection, pasoId, localTabs);
        if (destino && destino !== activeTabMeta.id) onNavigate(selectedSection, destino);
      }}
    />
  ) : null;

  return (
    <div className="cmv2-desk cmv2-university-desk">
      {marcoDesincronizado && (
        <div className="cmv2-uni-resync" role="status">
          <TriangleAlert size={15} aria-hidden="true" />
          <div className="cmv2-uni-resync-copy">
            <strong>El marco está construido, pero el cálculo aún no tiene N.</strong>
            <span>
              Este proyecto se guardó antes de la sincronización automática. Reconstruye el marco desde tu base
              (queda embebida en el proyecto) y el cálculo recibirá N y los estratos por facultad y sexo.
            </span>
          </div>
          <button
            type="button"
            className="cmv2-primary"
            disabled={Boolean(busy)}
            onClick={() => void onSourceBuild(syncedWorkspace)}
          >
            {busy ? <Loader2 size={13} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={13} aria-hidden="true" />}
            Reconstruir y sincronizar
          </button>
        </div>
      )}
      <div className="cmv2-university-workbench" data-active-section={selectedSection}>
        {selectedSection === "definicion" && (
          <div ref={activePanelRef} id="cmv2-section-university-setup" className="cmv2-tab-panel" role="tabpanel" aria-labelledby={activeContextTabId}>
            {cabeceraPestana}
            {showLocalTab("def-estudio") && <div id="cmv2-local-def-estudio">
              {onCambiarTipo && <CambiarTipoEstudio onCambiarTipo={onCambiarTipo} />}
              <DefEstudioTab
                estudio={estudio}
                workspace={syncedWorkspace}
                totalComp={totalComp}
                aulasState={aulasState}
                onTitulo={onTitulo}
                onContexto={onContexto}
                onWorkspace={onWorkspace}
                onNavigate={onNavigate}
              />
            </div>}
            {/* D10: Fuentes declara y construye; Consistencia califica el
                insumo en su propia pestaña, inmediatamente después. */}
            {showLocalTab("def-bases") && <div id="cmv2-local-def-bases" className="cmv2-definition-stack">
              <DefBasesTab
                workspace={syncedWorkspace}
                aulasState={aulasState}
                referencia={referenciaAsistencia}
                onWorkspace={onWorkspace}
                onSourceUpload={onSourceUpload}
                onSourceBuild={onSourceBuild}
                onReferenceSheetChange={onReferenceSheetChange}
                uploadingSourceId={uploadingSourceId}
              />
            </div>}
            {showLocalTab("def-consistencia") && <div id="cmv2-local-def-consistencia" className="cmv2-definition-stack">
              <DefConsistenciaTab workspace={syncedWorkspace} aulasState={aulasState} />
            </div>}
            {showLocalTab("def-explorador") && <div id="cmv2-local-def-explorador" className="cmv2-definition-stack">
              <ExploradorBasesTab
                aulasState={aulasState}
                workspace={syncedWorkspace}
                onReconstruir={() => void onSourceBuild(syncedWorkspace)}
                puedeReconstruir={puedeReconstruirMarco && !busy}
                reconstruyendo={Boolean(busy)}
              />
            </div>}
            {showLocalTab("def-historico") && <div id="cmv2-local-def-historico" className="cmv2-definition-stack">
              {/* G44: Histórico sólo lee. La base se sube en Fuentes. */}
              <DefHistoricoTab
                aulasState={aulasState}
                referencia={referenciaAsistencia}
                onNavigate={onNavigate}
                onReconstruir={() => void onSourceBuild(syncedWorkspace)}
                puedeReconstruir={puedeReconstruirMarco && !busy}
              />
            </div>}
            {showLocalTab("def-variables") && <div id="cmv2-local-def-variables" className="cmv2-definition-stack">
              <DefVariablesTab
                workspace={syncedWorkspace}
                aulasState={aulasState}
                onWorkspace={onWorkspace}
              />
            </div>}
          </div>
        )}

        {selectedSection === "marco" && (
          <div ref={activePanelRef} id="cmv2-section-university-marco" className="cmv2-tab-panel" role="tabpanel" aria-labelledby={activeContextTabId}>
            {cabeceraPestana}
            {showLocalTab("marco-criterios-alumno") && <div id="cmv2-local-marco-criterios-alumno">
              {/* Las tarjetas comparativas VIVEN EN ENTREGA, no acá: en Marco
                  todavía no hay estratos resueltos y salían vacías. Ver
                  `SalidasCoincidenciaTab`. */}
              <CriteriosMarcoTab
                scope="alumno"
                workspace={syncedWorkspace}
                aulasState={aulasState}
                facultades={motor.perfil.facultades.map((f) => f.nombre)}
                onWorkspace={onWorkspace}
                onReconstruir={() => void onSourceBuild(syncedWorkspace)}
                puedeReconstruir={puedeReconstruirMarco && !busy}
                reconstruyendo={Boolean(busy)}
                onNavigate={onNavigate}
              />
            </div>}
            {showLocalTab("marco-alumnos-ch") && <div id="cmv2-local-marco-alumnos-ch">
              <AlumnosPorChMarcoTab
                workspace={syncedWorkspace}
                aulasState={aulasState}
                onConfirmDecision={confirmarAlumnosPorCh}
                motorPideRefirmar={motorPideRefirmarAlumnosCh}
                onNavigate={onNavigate}
              />
            </div>}
            {showLocalTab("marco-ch-radiografia") && <div id="cmv2-local-marco-ch-radiografia">
              {/* **Aquí NO va un bloque de criterios «generales» de curso.**
                  Lo hubo: `878916dd` montó `CriteriosMarcoTab scope="aula"` encima
                  de la radiografía porque el preset HST 2025 precarga las variables
                  de curso —modalidad, tipo de sesión, tipo de docente, condición—
                  y quedaban contadas como «pendientes de confirmar» sin superficie
                  que las confirmara. El problema era real; la solución trajo consigo
                  una segunda superficie de criterios.
                  Medido el 2026-08-25 sobre HSVG26DEF con marco construido: ese
                  bloque ocupaba 5.040 px —unas ocho pantallas— antes de la primera
                  facultad, repetía la barra de acción entera (dos «Calcular
                  población y cursos-horario elegibles» idénticos en la misma
                  pantalla) y seis de sus ocho tarjetas no declaraban nada («no
                  filtra» / «sin filtro»), porque las decisiones de este estudio se
                  toman por facultad. Gonzalo leyó el bloque de arriba como una
                  regresión: que los criterios habían dejado de aplicarse por
                  facultad.
                  Y sobre todo contradecía el ADR 0057 regla 1, aceptada: «Todos los
                  criterios son por facultad. No existe el criterio general.» Es la
                  misma superficie que G40 ya había retirado de
                  `CursosHorarioBaseGlobal` por esa razón.
                  La capacidad que `878916dd` necesitaba NO se pierde: el preset vive
                  ahora en la barra de acción de `CursosHorarioMarcoTab` —el mismo
                  componente cuyo `confirmarTodo()` puede confirmarlo, que es lo que
                  faltaba— junto con la salud de criterios y la única regla de curso
                  que hoy no admite variante por facultad (`enrolled_total`, en el
                  cierre `CursosHorarioBaseGlobal`). El detalle está en
                  `docs/qa/checklist-criterios-ch-dos-niveles-2026-08-25.md`. */}
              <CursosHorarioMarcoTab
                workspace={syncedWorkspace}
                aulasState={aulasState}
                facultades={motor.perfil.facultades.map((f) => f.nombre)}
                onWorkspace={onWorkspace}
                onReconstruir={() => void onSourceBuild(syncedWorkspace)}
                puedeReconstruir={puedeReconstruirMarco && !busy}
                reconstruyendo={Boolean(busy)}
                onNavigate={onNavigate}
              />
            </div>}
            {showLocalTab("marco-cobertura") && <div id="cmv2-local-marco-cobertura" className="rec-recorrido rec-recorrido--full">
              <TabCobertura perfil={motor.perfil} aulasState={aulasState} />
            </div>}
            {showLocalTab("marco-poblacion") && <div id="cmv2-local-marco-poblacion">
              <MarcoPoblacionTab workspace={syncedWorkspace} totalComp={totalComp} aulasState={aulasState} />
            </div>}
            {showLocalTab("marco-aulas") && <div id="cmv2-local-marco-aulas">
              <MarcoAulasTab workspace={syncedWorkspace} aulasState={aulasState} onWorkspace={onWorkspace} />
            </div>}
          </div>
        )}

        {selectedSection === "aulas" && (
          <div ref={activePanelRef} id="cmv2-section-university-aulas" className="cmv2-tab-panel" role="tabpanel" aria-labelledby={activeContextTabId}>
            {cabeceraPestana}
            {activeLabTab === "objetivo" && (
              <AulasObjetivoTab workspace={syncedWorkspace} model={labModel} onWorkspace={onWorkspace} onNavigate={onNavigate} />
            )}
            {activeLabTab === "metodo" && (
              <AulasMetodoTab
                workspace={syncedWorkspace}
                model={labModel}
                busy={busy}
                onWorkspace={onWorkspace}
                onCompare={onCompararAulas}
                onSelectMethod={onSeleccionarAulasConAfijacion}
                onNavigate={onNavigate}
              />
            )}
            {activeLabTab === "laboratorio" && (
              <AulasSimulacionTab model={labModel} busy={busy} onCompare={onCompararAulas} onNavigate={onNavigate} />
            )}
            {activeLabTab === "seleccion" && (
              <AulasSeleccionTab
                workspace={syncedWorkspace}
                model={labModel}
                busy={busy}
                onSelectMethod={onSeleccionarAulasConAfijacion}
                onSimulateReplacements={onSimularReemplazos}
                onNavigate={onNavigate}
                certeza={aulasState?.certeza ?? null}
                certificacion={certificacionFacultad}
                onAgregarAula={onAgregarAulaFacultad}
                onAjustarAula={onAjustarAulaFacultad}
                referencia={referenciaAsistencia}
              />
            )}
            {activeLabTab === "solidez" && (
              <AulasSolidezTab
                workspace={syncedWorkspace}
                model={labModel}
                margenFilas={margenFilas}
                sexoBalance={sexoBalance}
                fichas={fichasFacultad}
                periodoAnterior={referenciaCriterios?.periodo ?? ""}
                referencia={referenciaAsistencia}
                onNavigate={onNavigate}
              />
            )}
            {activeLabTab === "perfil" && (
              <AulasPerfilTab
                titulares={labModel.m1Rows}
                marco={aulasState?.frame?.aula_frame ?? []}
                referencia={referenciaAsistencia}
                onNavigate={onNavigate}
              />
            )}
            {activeLabTab === "reemplazos" && (
              <AulasReemplazosTab model={labModel} busy={busy} onSimulateReplacements={onSimularReemplazos} onNavigate={onNavigate} referencia={referenciaAsistencia} />
            )}
            {activeLabTab === "aulas-relato" && (
              <RelatoTab model={labModel} foco={activeFocus} onNavigate={onNavigate} />
            )}
            {activeLabTab === "auditoria" && <AulasAuditoriaTab model={labModel} onNavigate={onNavigate} />}
            {/* ADR 0082: la última de Selección, porque es la última decisión
                antes de fijar la muestra. */}
            {activeLabTab === "aulas-rerandomizacion" && (
              <AulasRerandomizacionTab
                config={conRerandomizacionDelEstudio(
                  syncedWorkspace.aulas_config as CalcMuestraWorkspaceAulasConfig,
                  compCalculo,
                  sexoBalance,
                )}
                selection={aulasState?.selection ?? null}
                onConfig={(patch) => onWorkspace({
                  ...syncedWorkspace,
                  aulas_config: {
                    ...(syncedWorkspace.aulas_config as CalcMuestraWorkspaceAulasConfig),
                    ...patch,
                  },
                })}
              />
            )}
          </div>
        )}

        {selectedSection === "calculo" && (
          <div ref={activePanelRef} id="cmv2-section-university-calculo" className="cmv2-tab-panel" role="tabpanel" aria-labelledby={activeContextTabId}>
            {cabeceraPestana}
            {showLocalTab("calculo-diseno") && <div id="cmv2-local-calculo-diseno">
              <CalculoDisenoTab
                totalComp={totalComp}
                facultyComp={facultyComp}
                referenciaAsistencia={referenciaAsistencia}
                marcoReady={marcoReady}
                onSetComponentes={onSetComponentes}
                onCalcular={calculateSample}
                calculando={calculando}
              />
            </div>}
            {showLocalTab("calculo-propuestas") && <div id="cmv2-local-calculo-propuestas">
              <CalculoPropuestasTab
                componentes={[totalComp, facultyComp]}
                workspace={syncedWorkspace}
                marcoReady={marcoReady}
                draftTargets={draftTargets}
                onDraftTarget={setDraftTarget}
                onApplyTarget={applyTarget}
                onCalcular={calculateSample}
                calculando={calculando}
              />
            </div>}
            {showLocalTab("calculo-ch-facultad") && <div id="cmv2-local-calculo-ch-facultad">
              {/* Recorrido narrativo (Gonzalo, 2026-08-20: «elegibles deberia
                  estar al inicio… evaluemos el recorrido»): paso 1 la materia
                  prima (elegibles y su P25) → paso 2 el convertidor (la tasa
                  y la cuenta) → paso 3 el pedido (tabla) y su garantia. */}
              {/* Paso 0 (Gonzalo, 2026-08-21): «nunca resuelves la muestra
                  objetivo y la sobremuestra operativa… ese valor es muy
                  necesario para el resto de cálculo». De ahí sale la cuota que
                  el paso 2 convierte en titulares; sin declararlo, la cadena
                  empieza en el aire. */}
              <div className="cmv2-recorrido-paso" data-paso="0">
                <span className="cmv2-recorrido-kicker">Paso 0. Qué se busca: la muestra y su sobremuestra</span>
                <MuestraOperativaCard
                  comp={compActivo ?? null}
                  onIrACalculo={() => onNavigate("calculo", "calculo-propuestas")}
                />
              </div>
              <div className="cmv2-recorrido-paso" data-paso="1">
                <span className="cmv2-recorrido-kicker">Paso 1. Qué hay: los elegibles y el tamaño de las aulas</span>
                <DistribucionElegiblesCard
                  aulaFrame={(aulasState?.frame?.aula_frame ?? null) as Record<string, unknown>[] | null}
                  estratos={(compActivo?.resultado?.aulas_por_estrato ?? null) as
                    import("./calculo/DistribucionElegiblesCard").EstratoDimension[] | null}
                />
              </div>
              <div className="cmv2-recorrido-paso" data-paso="2">
                <span className="cmv2-recorrido-kicker">Paso 2. Qué rinde: la tasa que convierte cuota en titulares</span>
                <FuenteEfectividadCard
                  efectividad={(syncedWorkspace.aulas_config as CalcMuestraWorkspaceAulasConfig | undefined)?.efectividad}
                  aulaFrame={aulasState?.frame?.aula_frame ?? null}
                  tauDiseno={compActivo?.parametros?.tau ?? null}
                  puedeReconstruir={puedeReconstruirMarco && !busy}
                  onDeclararTauGlobal={(tau) => declararEfectividad(
                    declararTauGlobal(tau, "Sin histórico propio: tasa del Diseño"),
                  )}
                  onVolverACalibracion={() => declararEfectividad({})}
                  onReconstruir={() => void onSourceBuild(syncedWorkspace)}
                  manuales={contarTauManuales(compActivo?.marco?.estratos)}
                  reseteados={tauReseteados(compActivo?.resultado?.tau_reseteados)}
                  historico={historicoVigente}
                />
                <TasaEfectividadFacultadCard
                  tasasRaw={(aulasState?.frame as Record<string, unknown> | undefined)?.tasas_efectividad_facultad}
                  estratos={(compActivo?.resultado?.aulas_por_estrato ?? null) as
                    import("./calculo/tasaFacultadModel").EstratoDimensionado[] | null}
                  onIrACalculo={() => onNavigate("calculo", "calculo-propuestas")}
                />
              </div>
              <div className="cmv2-recorrido-paso" data-paso="3">
                <span className="cmv2-recorrido-kicker">Paso 3. Qué se pide: titulares, reservas y si llegan a la cuota</span>
                <CalculoCursosHorarioFacultadTab
                  componentes={[totalComp, facultyComp]}
                  currentFrameHash={aulasState?.frame?.frame_hash}
                  escenario={escenarioVigente}
                  onEscenario={seleccionarEscenarioAulas}
                  marcoDesactualizado={marcoDesactualizado}
                  onIrAAlumnosPorCh={() => onNavigate("marco", "marco-alumnos-ch")}
                  onAjustarAula={onAjustarAulaCalculo}
                  onNotaAula={onNotaAulaCalculo}
                  estratosPropios={estratosPropiosDe(compCalculo.id, compCalculo.marco?.estratos)}
                />
              </div>
            </div>}
            {showLocalTab("calculo-distribucion") && <div id="cmv2-local-calculo-distribucion">
              <CalculoDistribucionTab
                componentes={[totalComp, facultyComp]}
                currentFrameHash={aulasState?.frame?.frame_hash}
                escenario={escenarioVigente}
                onEscenario={seleccionarEscenarioAulas}
                onIrAAlumnosPorCh={() => onNavigate("marco", "marco-alumnos-ch")}
              />
            </div>}
            {showLocalTab("calculo-certeza") && <div id="cmv2-local-calculo-certeza">
              <CalculoCertezaTab
                componentes={[totalComp, facultyComp]}
                currentFrameHash={aulasState?.frame?.frame_hash}
                escenario={escenarioVigente}
                certeza={aulasState?.certeza ?? null}
                certezaEnCurso={midiendoCerteza}
                onMedirCerteza={onMedirCerteza}
                onFijarAulas={onFijarAulasFacultad}
                onFijarTodas={onFijarTodasLasCortas}
                marcoDesactualizado={marcoDesactualizado}
                onNavigate={onNavigate}
              />
            </div>}
          </div>
        )}

        {selectedSection === "salidas" && (
          <div ref={activePanelRef} id="cmv2-section-university-salidas" className="cmv2-tab-panel" role="tabpanel" aria-labelledby={activeContextTabId}>
            {cabeceraPestana}
            {showLocalTab("salidas-coincidencia") && <div id="cmv2-local-salidas-coincidencia">
              <SalidasCoincidenciaTab
                criteriosGenerales={criteriosGenerales}
                criteriosMarco={criteriosMarco}
                fichas={fichasFacultad}
                referencia={referenciaCriterios}
                certificacion={certificacionFacultad}
                referenciaAsistencia={referenciaAsistencia}
                seleccion={aulasState?.selection ?? null}
              />
            </div>}
            {showLocalTab("salidas-guia") && <div id="cmv2-local-salidas-guia">
              <SalidasCierreTab
                model={labModel}
                workspace={syncedWorkspace}
                modoTrabajo={estudio.modo_trabajo ?? null}
                onValidarDiseno={
                  onPatchEstudio ? () => onPatchEstudio({ modo_trabajo: "diseno_validado" }) : undefined
                }
              />
            </div>}
            {showLocalTab("salidas-resultados") && <div id="cmv2-local-salidas-resultados">
              <SalidasResultadosTab
                componentes={[totalComp, facultyComp]}
                workspace={syncedWorkspace}
                onWorkspace={onWorkspace}
              />
            </div>}
            {showLocalTab("salidas-entregables") && <div id="cmv2-local-salidas-entregables">
              <SalidasEntregablesTab
                model={labModel}
                workspace={syncedWorkspace}
                onWorkspace={onWorkspace}
                estudio={estudio}
                aulasState={aulasState}
                reporte={{
                  puedeGenerar: calculationReady,
                  disponible: reporteDisponible,
                  stale: reporteStale,
                  formato: reporteFormato,
                  onFormato: setReporteFormato,
                  onGenerar: () => onGenerarReporte(reporteFormato),
                  reporte: reporteEntrega,
                  aulasListas: selectionReady,
                  onExportarAulas,
                  anexo: anexoEntrega,
                }}
                paquete={{
                  puedeGenerar: calculationReady && selectionReady,
                  hint: !selectionReady
                    ? "Genera la selección de cursos-horario (sección Selección) para armar el paquete completo."
                    : !calculationReady
                      ? "Calcula la muestra (sección Cálculo) para armar el paquete completo."
                      : undefined,
                  enCurso: paqueteEnCurso,
                  entregas: paqueteEntregas,
                  onGenerar: () => onGenerarPaqueteDefensa(reporteFormato),
                }}
              />
            </div>}
            {showLocalTab("salidas-monitoreo") && <div id="cmv2-local-salidas-monitoreo">
              <SalidasMonitoreoTab model={labModel} onNavigate={onNavigate} />
            </div>}
          </div>
        )}
      </div>
    </div>
  );
}
