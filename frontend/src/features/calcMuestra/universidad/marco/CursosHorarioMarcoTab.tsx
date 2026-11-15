/**
 * Pestaña integrada "Cursos-horario: criterios + radiografía" (sección Marco).
 *
 * El orden sigue el razonamiento del embudo (docs/qa/logica-embudo-cursos-horario-2026-11-15.md,
 * sección 7): primero de qué universo se parte, luego cada recorte en el orden
 * en que corre el motor, al final el resultado y la decisión que sigue.
 *
 *   1. Estado del marco (barra fija): cifra del último marco, estado del
 *      borrador, confirmar o descartar todo, preset y recálculo.
 *   2. Punto de partida: universo, población, pasos previos al primer criterio
 *      de curso-horario (facultad del curso entre las declaradas) y facultades
 *      que participan.
 *   3. Salud de los criterios, solo si hay algo que decir.
 *   4. Por facultad: cada criterio en el orden del motor, con lo que le llega,
 *      su control, su evidencia y lo que quita; el cierre y la lista.
 *   5. Reglas comunes: composición y jerarquía docente.
 *   6. Ajuste fino: códigos pegados y particularidades.
 *   7. Resultado en todas las facultades: panorama y matriz.
 *   8. Siguiente decisión: Alumnos por CH.
 *
 * Todo lo que cambia el marco pide confirmar (decisión de Gonzalo,
 * 2026-11-15): los criterios en `borrador`, y las decisiones que viven en la
 * configuración de aulas en `borradorConfig` (borradorConfigMarco.ts).
 *
 * Contrato de criterios intacto: toda edición sigue viviendo en
 * `criterios_seleccion.byVariable[role]` (global) y `exceptions[facKey]` /
 * `minEligible.byFaculty[facKey]` (por facultad). El motor R no cambia.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Loader2, RefreshCw } from "lucide-react";
import {
  normalizeCalcMuestraAlumnosPorCh,
  normalizeCalcMuestraAlumnosPorChDecision,
  normalizeCalcMuestraAulasCriteriosRadiografia,
  normalizeCalcMuestraAulasExploracion,
  normalizeCalcMuestraAulasParticularidades,
  normalizeCalcMuestraSaludCriterios,
  normalizeCriteriosCatalogo,
  type CalcMuestraAulasState,
  type CalcMuestraWorkspace,
  type CalcMuestraWorkspaceAulasConfig,
  type CriterioSeleccion,
  type CriteriosSeleccionMarco,
  type MonitoreoRow,
} from "../../../../api/client";
import { seleccionActiva } from "../../dominio/criteriosMarco";
import { AvisoPrecedenciaSuite, debeAvisarPrecedenciaSuite } from "../criterios/avisoPrecedenciaSuite";
import {
  ELEGIBLES_POR_AULA_ID,
  minEligibleThreshold,
  setRangosFacultad,
  setSeleccionVariable,
} from "../../dominio";
import { useMotorStore } from "../../store";
import { AvisoModulo } from "../shared/AvisoModulo";
import { marcoCriteriosDesactualizado } from "../shared/frame";
import { frameIntegrity, marcaDeCriterios, marcoFueConstruido } from "../shared/frameIntegrity";
import { filtrosLegacyPayload, normalizeUniversityAulasConfig } from "../shared/study";
import {
  copiarVariableCriterio,
  reconciliarBorradorCriterios,
  type TipoBorradorCriterio,
} from "../criterios/borradorCriterios";
import type { FacultadRef } from "../criterios/facultades";
import { FacultadesExcluidasCard } from "../criterios/FacultadesExcluidasCard";
import { PresetCanonicoButton } from "../criterios/PresetCanonicoButton";
import type { PresetCanonicoPlan } from "../criterios/presetCanonicoModel";
import { PROBLEMA as PROBLEMA_SALUD, SaludCriteriosCard } from "../criterios/SaludCriteriosCard";
import { TeacherTypeOrden } from "../criterios/TeacherTypeOrden";
import type { FacultadMinRef } from "../criterios/MinElegiblesCard";
import { setMinimoFacultad, tasaAsistencia } from "../criterios/minElegiblesModel";
import { senalAgrupamientoDti } from "../criterios/tipoSesionModel";
import { MANUAL_EXCLUDED_ID, reactivarTodas, setAulaExcluida } from "../criterios/aulasFinalesModel";
import { ExcluirEnBloqueCard } from "./ExcluirEnBloqueCard";
import { fmtInt, rowsFrom } from "../../sharedCore";
import { CursosHorarioBaseGlobal } from "./CursosHorarioBaseGlobal";
import { FacultadDecisionBloque, type RepartoCriterio } from "./FacultadDecisionBloque";
import { resumenDecisionFacultad, slugFacultad } from "./facultadDecisionModel";
import { facultadesParticipantes } from "../criterios/facultadesParticipantesModel";
import { PanoramaCursosHorario } from "./PanoramaCursosHorario";
import { CriteriosRadiografiaConsola } from "./CriteriosRadiografiaConsola";
import {
  buildCriteriosRadiografiaModel,
  criterioCardsForScope,
} from "./criteriosRadiografiaModel";
import { ConfirmadorCriterio } from "../criterios/ConfirmadorCriterio";
import { ordenEmbudoDelMotor, posicionEnEmbudo } from "./ordenEmbudo";
import { useCriteriosI18bSurface } from "./useCriteriosI18bSurface";
import { aporteGlobalDeCard } from "./CriterioFacultadRadiografia";
import type { CriterioFacultadEvidence } from "./CriterioFacultadRadiografia";
import { useCascadePreview } from "./CriteriosEmbudoVivo";
import { apiCalcMuestraCriteriosRehidratar } from "../../../../api/calcMuestraCriteriosI18b";
import { apiJobStatus } from "../../../../api/jobs";
import { construirMatrizCascada } from "./matrizCascadaModel";
import { MatrizCascadaCriterios } from "./MatrizCascadaCriterios";
import {
  confirmarDecisionConfig,
  decisionesPendientesDe,
  descartarDecisionConfig,
  esDecisionConfig,
  type BorradorConfig,
} from "./borradorConfigMarco";
import {
  bloquesDelEmbudo,
  cifrasDeFacultad,
  cifrasPorFacultad,
  esLaFacultad,
  pasosDeFacultad,
  puntoDePartida,
} from "./embudoCursosHorarioModel";
import { PuntoDePartidaCH } from "./PuntoDePartidaCH";
import { AvisoMatrizAtrasada } from "./AvisoMatrizAtrasada";
import { borradorParaMarco, useBorradorMarcoStore } from "./borradorMarcoStore";
import { ReglasComunesCH } from "./ReglasComunesCH";
import { AjusteFinoCH } from "./AjusteFinoCH";
import { SiguienteDecisionCH } from "./SiguienteDecisionCH";
import { ParticularidadesPanel } from "./ParticularidadesPanel";
import { normalizeParticularidadesDecisiones, resumenDecisiones } from "./particularidadesModel";
import { alumnosPorChDecisionIsCurrent } from "./alumnosPorChDecisionModel";
import "../criterios/criterios.css";
import "./marco.css";
import "./criteriosChFilaPaneles.css";
import "./embudoCursosHorario.css";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
/** G41 · Id del criterio de composición en el ciclo de confirmación. */
const COMPOSICION_ID = "composicion";

export function CursosHorarioMarcoTab({
  workspace,
  aulasState,
  facultades,
  onWorkspace,
  onReconstruir,
  puedeReconstruir,
  reconstruyendo,
  onNavigate,
}: {
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  facultades: string[];
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
  onReconstruir?: () => void;
  puedeReconstruir?: boolean;
  reconstruyendo?: boolean;
  onNavigate?: (section: string, tab?: string) => void;
}) {
  /* Se incrementa al recuperar el recuento de estudiantes: el contexto cambia en
     el servidor y el borrador no, así que hay que pedir el preview otra vez. */
  const [recargaContexto, setRecargaContexto] = useState(0);
  const catalogo = useMemo(
    () => normalizeCriteriosCatalogo(aulasState?.frame?.criterios_catalogo ?? null),
    [aulasState?.frame?.criterios_catalogo],
  );
  /* Qué criterios de AULA no pueden evaluarse sobre el marco vigente. Su sitio
     es esta pestaña —la que decide criterios de curso-horario—, no la del
     estudiante: la tarjeta habla de columnas de aula sin señal. Llegó aquí al
     retirarse el bloque de criterios generales, que era donde se renderizaba. */
  const saludCriterios = useMemo(
    () => normalizeCalcMuestraSaludCriterios(aulasState?.salud_criterios ?? null),
    [aulasState?.salud_criterios],
  );
  const integridadFrame = useMemo(
    () => frameIntegrity(aulasState?.frame),
    [aulasState?.frame],
  );
  const marcoPublicable = integridadFrame.status === "consistent";
  const marcoIncoherente = integridadFrame.status === "inconsistent";
  const exploracionNormalizada = useMemo(
    () => normalizeCalcMuestraAulasExploracion(aulasState?.frame?.exploracion ?? null),
    [aulasState?.frame?.exploracion],
  );
  const exploracion = marcoPublicable ? exploracionNormalizada : null;
  const criteriosRadiografiaNormalizada = useMemo(
    () => normalizeCalcMuestraAulasCriteriosRadiografia(aulasState?.frame?.criterios_radiografia ?? null),
    [aulasState?.frame?.criterios_radiografia],
  );
  const criteriosRadiografia =
    marcoPublicable && criteriosRadiografiaNormalizada?.frame_hash === aulasState?.frame?.frame_hash
      ? criteriosRadiografiaNormalizada
      : null;
  const legacyCardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const facultad of exploracion?.por_facultad ?? []) {
      if ((facultad.por_tipo_sesion ?? []).length) ids.add("session_type");
      if ((facultad.por_condicion ?? []).length) ids.add("condicion_curso");
      if ((facultad.por_nivel ?? []).length) ids.add("course_level");
      if (facultad.est_aula_media != null || facultad.est_aula_mediana != null) ids.add("minEligible");
    }
    return ids;
  }, [exploracion]);
  // Claves de TODO el marco para el pegado en bloque: una lista real cruza
  // facultades, asi que no puede salir de un bloque suelto.
  const clavesDelMarco = useMemo<string[]>(
    () => rowsFrom<MonitoreoRow>(aulasState?.frame?.aula_frame)
      .map((r) => String(r.classroom_id ?? r.label ?? ""))
      .filter(Boolean),
    [aulasState?.frame?.aula_frame],
  );
  const aulaFrame = useMemo<MonitoreoRow[]>(
    () => rowsFrom<MonitoreoRow>(aulasState?.frame?.aula_frame),
    [aulasState?.frame?.aula_frame],
  );
  const sessionTypeDominanteNormalizado = useMemo(
    () =>
      normalizeCalcMuestraAulasParticularidades(aulasState?.frame?.particularidades ?? null)
        ?.session_type_dominante ?? null,
    [aulasState?.frame?.particularidades],
  );
  const sessionTypeDominante = marcoPublicable ? sessionTypeDominanteNormalizado : null;
  const config = useMemo(
    () => normalizeUniversityAulasConfig(workspace.aulas_config),
    [workspace.aulas_config],
  );
  const opcionalesActivosMotor = useMotorStore((s) => s.decisiones.opcionalesActivos);

  const seleccion = useMemo<CriteriosSeleccionMarco>(
    () => config.criterios_seleccion ?? { byVariable: {} },
    [config.criterios_seleccion],
  );
  /* El borrador sobrevive al cambio de pestaña en el store del feature,
     ligado al marco en que se hizo (borradorMarcoStore). */
  const claveBorrador = aulasState?.frame?.frame_hash ?? "sin-marco";
  const [guardadoInicial] = useState(() => borradorParaMarco(claveBorrador));
  const [borrador, setBorrador] = useState<CriteriosSeleccionMarco>(() => guardadoInicial?.borrador ?? seleccion);
  const [pendientes, setPendientes] = useState<Set<string>>(() => new Set(guardadoInicial?.pendientes ?? []));
  const pendientesRef = useRef(pendientes);

  const aula = useMemo(() => catalogo.variables.filter((v) => v.scope === "aula"), [catalogo.variables]);
  const aulaToggle = useMemo(
    () => aula.filter((v) => v.kind === "flat" || v.kind === "hierarchical"),
    [aula],
  );
  const sessionVariable = useMemo(() => aula.find((v) => v.id === "session_type") ?? null, [aula]);
  const rangeVariable = useMemo(() => aula.find((v) => v.kind === "range") ?? null, [aula]);
  /* El tipo de docente, para su orden de jerarquía. No entra por `aulaToggle`
     —eso son las categorías que se incluyen o excluyen— sino por el cierre
     común: el orden decide qué docente representa al curso-horario, no quién
     entra al marco. */
  const teacherVariable = useMemo(() => aula.find((v) => v.id === "teacher_type") ?? null, [aula]);
  const variablesPorFacultadIds = useMemo(
    () => [
      ...aulaToggle.map((variable) => variable.id),
      ...(rangeVariable ? [rangeVariable.id] : []),
    ],
    [aulaToggle, rangeVariable],
  );

  const tiposBorrador = useMemo(() => {
    const tipos = new Map<string, TipoBorradorCriterio>();
    for (const variable of catalogo.variables) tipos.set(variable.id, variable.kind);
    tipos.set(ELEGIBLES_POR_AULA_ID, "minEligible");
    tipos.set(MANUAL_EXCLUDED_ID, "manualExcluded");
    return tipos;
  }, [catalogo.variables]);

  useEffect(() => {
    pendientesRef.current = pendientes;
  }, [pendientes]);

  useEffect(() => {
    setBorrador((prev) =>
      reconciliarBorradorCriterios(seleccion, prev, pendientesRef.current, tiposBorrador),
    );
  }, [seleccion, tiposBorrador]);

  const facRefs: FacultadRef[] = useMemo(() => {
    const seen = new Set<string>();
    const out: FacultadRef[] = [];
    for (const nombre of facultades) {
      const key = slugFacultad(nombre);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({ key, label: nombre });
    }
    return out;
  }, [facultades]);

  const facultadesMin: FacultadMinRef[] = useMemo(() => {
    const cats = catalogo.variables.find((v) => v.id === "faculty")?.categories ?? [];
    if (cats.length) {
      return cats.map((c) => ({ key: c.key, label: c.label, aulas: c.aulas > 0 ? c.aulas : null }));
    }
    return facRefs.map((f) => ({ key: f.key, label: f.label, aulas: null }));
  }, [catalogo.variables, facRefs]);

  const ready = catalogo.variables.length > 0;
  const umbralGeneral = minEligibleThreshold(borrador, config.min_elegibles_aula);
  const tasa = tasaAsistencia(borrador);
  const dti = useMemo(
    () => senalAgrupamientoDti(sessionVariable, sessionTypeDominante),
    [sessionVariable, sessionTypeDominante],
  );

  /*
   * G41 · Dos ajustes en el mismo render no pueden pisarse.
   *
   * Los tres emisores construían su workspace desde el `workspace` y el
   * `config` capturados por el render, así que dos llamadas seguidas —encender
   * un paso de composición y mover su porcentaje— producían dos objetos hechos
   * sobre la MISMA base: el segundo llegaba sin el cambio del primero y lo
   * borraba. Reproducido: el switch volvía a apagarse solo mientras el umbral
   * sí se guardaba.
   *
   * El ref recuerda lo último emitido, que es lo que el padre todavía no ha
   * devuelto por props. Cada patch parte de ahí, no de la foto del render.
   */
  const workspaceRef = useRef(workspace);
  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);
  function emitirWorkspace(patch: Partial<CalcMuestraWorkspaceAulasConfig>) {
    const base = workspaceRef.current;
    const baseConfig = normalizeUniversityAulasConfig(base.aulas_config);
    const next = { ...base, aulas_config: { ...baseConfig, ...patch } };
    workspaceRef.current = next;
    onWorkspace(next);
  }

  // ---- edición del borrador (mismo contrato que CriteriosMarcoTab) ---------
  function patchSeleccion(next: CriteriosSeleccionMarco) {
    emitirWorkspace({ criterios_seleccion: next });
  }
  function patchTeacherTypeOrden(keys: string[]) {
    emitirWorkspace({ teacher_type_orden: keys });
  }
  function patchAulasConfig(patch: Partial<CalcMuestraWorkspaceAulasConfig>) {
    emitirWorkspace(patch);
  }
  function marcarPendiente(id: string) {
    setPendientes((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }
  function editarVariable(id: string, sel: CriterioSeleccion) {
    setBorrador((prev) => setSeleccionVariable(prev, id, sel));
    marcarPendiente(id);
  }
  function editarRango(variableId: string, facultad: string, rangos: Array<[number, number]>) {
    setBorrador((prev) => setRangosFacultad(prev, facultad, rangos));
    marcarPendiente(variableId);
  }
  function editarMinimoFacultad(facultadKey: string, valor: number | null) {
    setBorrador((prev) =>
      setMinimoFacultad(prev, facultadKey, valor, minEligibleThreshold(prev, config.min_elegibles_aula)),
    );
    marcarPendiente(ELEGIBLES_POR_AULA_ID);
  }
  function editarExclusionAula(classroomId: string, excluida: boolean) {
    setBorrador((prev) => setAulaExcluida(prev, classroomId, excluida));
    marcarPendiente(MANUAL_EXCLUDED_ID);
  }
  function excluirAulasEnBloque(siguiente: CriteriosSeleccionMarco) {
    setBorrador(siguiente);
    marcarPendiente(MANUAL_EXCLUDED_ID);
  }
  function reactivarAulas(clavesTextKey: string[]) {
    setBorrador((prev) => reactivarTodas(prev, clavesTextKey));
    marcarPendiente(MANUAL_EXCLUDED_ID);
  }

  // ---- confirmar / descartar --------------------------------------------
  //
  // G9 · Gonzalo: «la confirmación tiene que ser por criterio. Yo hago un
  // cambio en el criterio, lo tengo que confirmar, y esa confirmación es lo que
  // permite que el criterio siguiente y los que vienen se actualicen».
  //
  // El gesto global se conserva —con ocho criterios abiertos, confirmarlos uno
  // a uno es peor— pero deja de ser el único: los criterios se aplican en
  // cascada y confirmar el que estás tocando es lo que desbloquea a los
  // siguientes. Sin eso, el embudo vivo no puede existir.
  function confirmarTodo() {
    patchSeleccion(reconciliarBorradorCriterios(seleccion, borrador, pendientes, tiposBorrador));
    if (Object.keys(borradorConfig).length) patchAulasConfig(borradorConfig);
    setBorradorConfig({});
    setPendientes(new Set());
  }
  function descartarTodo() {
    setBorrador(seleccion);
    setBorradorConfig({});
    setPendientes(new Set());
  }

  /**
   * Precarga del preset canónico (HST 2025) sobre el borrador de ESTA pestaña.
   *
   * Nada se confirma ni llega al marco: deja el borrador y las pendientes, y
   * quien las cierra es `confirmarTodo` —o el confirmador de cada criterio—.
   * Vive aquí porque el borrador es local: precargarlo en un componente y
   * confirmarlo en otro es exactamente lo que dejaba las variables de curso
   * atrapadas en «pendientes de confirmar» sin salida.
   */
  function precargarPreset(plan: PresetCanonicoPlan) {
    setBorrador(plan.seleccion);
    setPendientes(new Set(plan.pendientes));
  }

  /*
   * G41 · La composición también se confirma, y desde 2026-11-15 también las
   * facultades que participan, la jerarquía docente y las particularidades.
   *
   * Gonzalo: "este no tiene botón de confirmar cuando todos los demás criterios
   * lo tienen". La composición escribía directo al workspace; las otras tres
   * también, y quedaban fuera del ciclo que gobierna a los demás: ajustar, ver
   * el efecto, confirmar. Decisión de Gonzalo (2026-11-15): todo lo que cambia
   * el marco pide confirmar.
   *
   * Las cuatro escriben en un borrador de configuración que alimenta la
   * superficie y el recorrido vivo; confirmar una lleva solo sus claves al
   * workspace (borradorConfigMarco.ts). Descartar devuelve lo confirmado.
   */
  const [borradorConfig, setBorradorConfig] = useState<BorradorConfig>(() => guardadoInicial?.borradorConfig ?? {});
  const guardarBorrador = useBorradorMarcoStore((s) => s.guardar);
  useEffect(() => {
    guardarBorrador(
      pendientes.size
        ? { clave: claveBorrador, borrador, pendientes: [...pendientes], borradorConfig }
        : null,
    );
  }, [guardarBorrador, claveBorrador, borrador, pendientes, borradorConfig]);
  const configBorrador = useMemo(
    () => ({ ...config, ...borradorConfig }),
    [config, borradorConfig],
  );
  function editarConfig(patch: BorradorConfig) {
    setBorradorConfig((prev) => ({ ...prev, ...patch }));
    for (const id of decisionesPendientesDe(patch)) marcarPendiente(id);
  }
  function quitarPendiente(id: string) {
    setPendientes((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  /** Confirma un solo criterio y deja los demás pendientes tal como estaban. */
  function confirmarCriterio(id: string) {
    if (esDecisionConfig(id)) {
      const { patch, resto } = confirmarDecisionConfig(borradorConfig, id);
      if (Object.keys(patch).length) patchAulasConfig(patch);
      setBorradorConfig(resto);
      quitarPendiente(id);
      return;
    }
    if (!pendientes.has(id)) return;
    patchSeleccion(reconciliarBorradorCriterios(seleccion, borrador, new Set([id]), tiposBorrador));
    setPendientes((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  /**
   * Descarta el borrador de un criterio y devuelve su valor confirmado.
   *
   * Se restaura **su** rama, no el borrador entero: descartar un criterio no
   * puede llevarse por delante los cambios que hay en los otros.
   *
   * G39 · Gonzalo: «si aprieto descartar, ¿no debería volver al valor original
   * ya confirmado o por defecto?». No volvía. Esta función restauraba a mano
   * `byVariable[id]` y **varios criterios no viven ahí**: el rango de niveles
   * escribe en `courseLevelRanges`, el mínimo por facultad y la tasa en
   * `minEligible`, las exclusiones en `manualExcludedClassrooms`. Para todos
   * ésos, «Descartar» apagaba el aviso y dejaba el cambio puesto — la peor
   * versión posible: el usuario cree que revirtió y el borrador sigue sucio.
   *
   * La causa es que había dos caminos para la misma pregunta —qué le pertenece
   * a este criterio—: el de confirmar usaba `copiarVariableCriterio`, que
   * conoce las cuatro ramas, y el de descartar reimplementaba una sola. Ahora
   * los dos usan el mismo helper, en sentidos opuestos: confirmar copia del
   * borrador a lo confirmado, descartar copia de lo confirmado al borrador.
   */
  function descartarCriterio(id: string) {
    if (esDecisionConfig(id)) {
      setBorradorConfig((prev) => descartarDecisionConfig(prev, id));
      quitarPendiente(id);
      return;
    }
    if (!pendientes.has(id)) return;
    setBorrador((prev) =>
      copiarVariableCriterio(prev, seleccion, id, tiposBorrador.get(id) ?? "flat"),
    );
    setPendientes((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }



  const totalPendientes = pendientes.size;
  const marcoConstruido = marcoFueConstruido(aulasState?.frame);
  const criteriosRadiografiaF1Lista = criteriosRadiografia?.schema === "calc_muestra_aulas_criterios_radiografia_v2";
  const criteriosRadiografiaF1Pendiente = marcoConstruido && !criteriosRadiografiaF1Lista;
  const criteriosRadiografiaF1Ausente = marcoConstruido && aulasState?.frame?.criterios_radiografia == null;
  // Misma causa que en Criterios del estudiante: sin suite activa el motor no
  // emite la radiografía y reconstruir no la produce (calc_muestra_aulas_criterios.R).
  const sinCriteriosDeclarados = !seleccionActiva(config.criterios_seleccion);
  const marcoNoVerificable = marcoConstruido && integridadFrame.status === "unverifiable";
  const marcoDesactualizado = marcoCriteriosDesactualizado(
    aulasState?.frame,
    config.criterios_seleccion,
    config.teacher_type_orden,
    { config, opcionalesActivos: opcionalesActivosMotor },
  );
  const avisaPrecedencia = debeAvisarPrecedenciaSuite({
    suiteActiva: !sinCriteriosDeclarados,
    marcoDesactualizado,
  });
  const radiografiaV2 = criteriosRadiografia?.schema === "calc_muestra_aulas_criterios_radiografia_v2"
    ? criteriosRadiografia
    : null;
  /*
   * G41 · Los filtros del borrador, traducidos como los traduce el build.
   *
   * Gonzalo quiere que al soltar el deslizador se actualice «cuántas quedan,
   * cuántas se van y su porcentaje» sobre los cursos-horario que sobrevivieron
   * a los criterios previos. El motor sabe hacerlo —el preview recalcula la
   * cascada sobre el marco ya construido— pero lee la composición de
   * `config.filters`, y la tarjeta la edita en la raíz del config. Sin esta
   * traducción el preview evaluaba la composición como apagada.
   */
  const filtersPayload = useMemo(
    () => filtrosLegacyPayload(configBorrador, seleccionActiva(borrador), {
      c7: opcionalesActivosMotor.includes("c7"),
      c8: opcionalesActivosMotor.includes("c8"),
    }),
    [configBorrador, borrador, opcionalesActivosMotor],
  );
  const i18b = useCriteriosI18bSurface(
    {
      frame: marcoPublicable ? aulasState?.frame ?? null : null,
      config,
      borrador,
      filtersPayload,
      previewEnabled: totalPendientes > 0 || marcoDesactualizado,
      nonce: recargaContexto,
    },
    radiografiaV2?.frame_hash ?? null,
    radiografiaV2,
  );
  const criteriosModel = useMemo(
    () => buildCriteriosRadiografiaModel({
      catalogo,
      radiografia: criteriosRadiografia,
      rawPresent: aulasState?.frame?.criterios_radiografia != null,
      legacyCardIds,
    }),
    [aulasState?.frame?.criterios_radiografia, catalogo, criteriosRadiografia, legacyCardIds],
  );
  const criterioCards = useMemo(
    () => new Map(criterioCardsForScope(criteriosModel, "aula").map((card) => [card.cardId, card])),
    [criteriosModel],
  );

  /*
   * G39 · La cascada que la superficie enseña es la viva, no sólo la ejecutada.
   *
   * Gonzalo: «¿la actualización no debería también poder ser solo por criterio
   * cuando lo confirmamos, y este botón solo si quiero un cambio que involucre a
   * ambas dimensiones?».
   *
   * El preview recalcula la cascada sobre el marco ya construido, así que
   * confirmar un criterio actualiza el recorrido —las barras, la matriz y el
   * cierre— sin reconstruir la población. Cuando no está disponible (contexto
   * transitorio ausente al abrir un `.pulso` guardado, o preview deshabilitado)
   * se cae a la cascada ejecutada, que es lo que había antes.
   */
  const previewCascada = useCascadePreview(i18b.previewRequest);
  const cascadaViva = previewCascada?.status === "ready" ? previewCascada.data : i18b.cascade;
  /*
   * Las facultades del embudo salen de la cascada, una por facultad del curso,
   * en el orden de sus cursos-horario en la base (embudoCursosHorarioModel).
   * Antes salían de la exploración, que agrupa por la facultad del aula: el
   * Panorama tenía 17 filas contra 18 de la matriz y no sumaba lo mismo. Se toma
   * la cascada ejecutada y no la viva: la lista no salta mientras se edita.
   */
  const embudoFacultades = useMemo(
    () => bloquesDelEmbudo(i18b.cascade, exploracion, facRefs, facultadesMin),
    [i18b.cascade, exploracion, facRefs, facultadesMin],
  );
  const bloques = embudoFacultades.bloques;

  const [facultadFoco, setFacultadFoco] = useState<string | null>(null);
  // F41 · La facultad mostrada: la elegida, o la primera del panorama. Nunca
  // "ninguna", porque una superficie que exige un click para mostrar su
  // contenido esconde ese contenido.
  const bloqueFoco = useMemo(
    () =>
      bloques.find((b) => (b.excKey || b.facLabel) === facultadFoco) ?? bloques[0] ?? null,
    [bloques, facultadFoco],
  );
  /** El recorrido está vivo: lo que se ve ya incluye los criterios confirmados. */
  const previewVivo = previewCascada?.status === "ready";
  /**
   * …y sus pasos de ALUMNO también van con el borrador. `false` cuando el
   * preview corre sobre un contexto rehidratado del marco guardado: el embudo
   * de curso-horario es vivo, pero el efecto de un criterio de estudiante no se
   * puede recalcular sin la tabla atómica, que no viaja en el `.pulso`.
   */
  const alumnosVivos = cascadaViva?.alumnos_vivos !== false;
  /* Recuperar el recuento de estudiantes releyendo la base. El backend lo hace
     en un job (~70 s medidos) y verifica lo releído contra el marco antes de
     adoptarlo; aquí sólo se dispara y se espera. */
  const [rehidratando, setRehidratando] = useState(false);
  const [rehidratarError, setRehidratarError] = useState<string | null>(null);
  async function recuperarRecuentoAlumnos() {
    if (rehidratando) return;
    setRehidratando(true);
    setRehidratarError(null);
    try {
      const inicio = await apiCalcMuestraCriteriosRehidratar();
      if (inicio.mode === "job") {
        // El job vive fuera de React: se pregunta hasta que termina. Un fallo se
        // dice; el recorrido de curso-horario sigue vivo mientras tanto.
        for (;;) {
          await new Promise((r) => setTimeout(r, 3000));
          const estado = await apiJobStatus(inicio.jobId);
          if (estado.status === "done") break;
          if (estado.status === "error" || estado.status === "cancelled") {
            setRehidratarError(
              typeof estado.error === "string" && estado.error
                ? estado.error
                : "La relectura no pudo completarse.",
            );
            return;
          }
        }
      }
      // Con la tabla atómica en sesión, el siguiente preview ya trae los pasos
      // de alumno vivos: se fuerza pidiéndolo de nuevo.
      setRecargaContexto((n) => n + 1);
    } catch (e) {
      setRehidratarError(e instanceof Error ? e.message : String(e));
    } finally {
      setRehidratando(false);
    }
  }
  /** …y hay otro recálculo en camino, así que la cifra aún no es la del umbral. */
  const previewRecalculando = previewCascada?.status === "ready" &&
    previewCascada.recalculando === true;
  /*
   * G39 · Por qué el recorrido NO está vivo, cuando no lo está.
   *
   * El motor exige que el marco se haya construido en esta sesión, y al abrir un
   * `.pulso` guardado eso nunca se cumple: el contexto transitorio se borra al
   * guardar y no se puede rehidratar —depende del catálogo de curso-horario, que
   * es una tabla de origen y no viaja en el marco—.
   *
   * F47 ya había traducido esa precondición a algo accionable, y el mensaje
   * vivía en la consola de detalle que G20 retiró: se escribió, se probó y dejó
   * de verse. Aquí se muestra donde el usuario está mirando.
   */
  const previewBloqueado =
    previewCascada?.status === "stale" ? previewCascada.message : null;

  /* La evidencia de cada tarjeta lleva la cascada VIVA, no la ejecutada: es la
     que responde al borrador. Con la ejecutada, mover el mínimo propio de una
     facultad cambiaba el criterio y dejaba «899 CH que cumplen · 62 quedan
     fuera» clavado en las cifras del último marco construido. */
  /* Los cursos-horario que el borrador descarta, por id. Los publica el motor
     en la cascada viva: la lista no vuelve a evaluar criterios. */
  const descartadasSet = useMemo(
    () => new Set(cascadaViva?.descartadas ?? []),
    [cascadaViva],
  );

  const criterioEvidence: CriterioFacultadEvidence | null = radiografiaV2 ? {
    radiografia: radiografiaV2,
    totals: i18b.totals,
    cascade: cascadaViva,
    anchors: i18b.anchors,
    previewRequest: i18b.previewRequest,
    complete: i18b.status === "complete",
  } : null;

  /**
   * G11 · La celda que la matriz resalta.
   *
   * ADR 0057, regla 1: no existe el criterio general. La celda es el cruce de
   * **la facultad abierta** con **el criterio pendiente**, y sólo esa se tiñe —
   * pintar la columna pondría en duda las quince filas que nadie tocó.
   *
   * Con varios pendientes se toma el primero en orden de embudo: es el que
   * bloquea a los demás, así que es el que hay que confirmar antes.
   *
   * Va después de `cascadaViva` a propósito: lee la cascada viva, y declararlo
   * antes lo dejaba en zona muerta temporal (el memo corre en el primer render).
   */
  const celdaEnEdicion = useMemo(() => {
    if (!pendientes.size) return null;
    const facultadKey = bloqueFoco?.excKey || bloqueFoco?.facLabel || null;
    if (!facultadKey) return null;
    const orden = ordenEmbudoDelMotor(cascadaViva, catalogo.variables);
    const criterioId = orden.find((id) => pendientes.has(id)) ?? [...pendientes][0];
    return criterioId ? { facultadKey, criterioId } : null;
  }, [pendientes, bloqueFoco, cascadaViva, catalogo.variables]);

  /**
   * G10 · El confirmador de cada criterio, dentro de la tarjeta que se edita.
   *
   * Confirmar es parte de decidir, no un trámite en otra zona de la pantalla.
   * Y el «en espera» que publica dice lo que está en juego: cuántos criterios
   * no pueden recalcularse hasta que éste se confirme — sin eso, «confirmar»
   * parece un botón de guardar.
   *
   * El orden del embudo lo fija el ADR, así que «los que vienen detrás» son
   * los que ordena `ordenEmbudo`, no los que estén pendientes por casualidad.
   */
  const confirmadorDe = useMemo(() => {
    const orden = ordenEmbudoDelMotor(cascadaViva, catalogo.variables);
    return (criterioId: string) => {
      if (!pendientes.has(criterioId)) return null;
      /* Las facultades que participan cambian la población: todo el embudo
         espera detrás de ellas. La jerarquía y las particularidades no ocupan
         un paso y no dejan a nadie en espera. */
      const i = criterioId === "facultades_participan" ? 0 : posicionEnEmbudo(orden, criterioId);
      const enEspera = i >= 0 ? orden.length - 1 - i : 0;
      return (
        <ConfirmadorCriterio
          estado="pendiente"
          cambios={1}
          enEspera={enEspera}
          onConfirmar={() => confirmarCriterio(criterioId)}
          onDescartar={() => descartarCriterio(criterioId)}
        />
      );
    };
    // `confirmarCriterio` y `descartarCriterio` leen del render actual; se
    // recalcula con el borrador para no confirmar una versión vieja.
  }, [pendientes, catalogo.variables, cascadaViva, borrador, borradorConfig, seleccion, tiposBorrador]);
  /*
   * G38 · La evidencia de los pasos de composición.
   *
   * Sale de las mismas tarjetas de radiografía que el resto del embudo, por
   * `cardId` — no de un cálculo propio. Composición no admite umbral por
   * facultad en el contrato vigente, así que su aporte es el del marco entero.
   */
  const evidenciaComposicion = useMemo(() => {
    return (criterioId: string) =>
      aporteGlobalDeCard(criterioCards.get(criterioId) ?? null);
  }, [criterioCards]);


  /*
   * G39 · Cuántos cursos-horario llegan a cada criterio en la facultad abierta.
   *
   * Gonzalo: «la barra debería estar en todos los criterios antes de introducir
   * uno, para poder seguir el embudo en cascada». El dato es el `before_ch` que
   * el motor ya publica por paso y facultad; la matriz de cascada lo transpone y
   * aquí sólo se consulta por criterio. Nada se resta ni se acumula en el
   * cliente: si un paso no publicara su facultad, una resta mentiría en silencio.
   */
  const lleganDe = useMemo(() => {
    const matriz = construirMatrizCascada(cascadaViva);
    const fila = bloqueFoco
      ? matriz?.filas.find((f) => esLaFacultad({ clave: f.facultadKey, rotulo: f.label }, bloqueFoco)) ?? null
      : null;
    if (!fila) return () => null;
    const porCriterio = new Map(fila.celdas.map((c) => [c.criterioId, c.llegan]));
    /*
     * Una barra que no introduce nada es ruido.
     *
     * Medido en la app: salían **dos barras seguidas** al abrir el bloque. La
     * primera introducía «Matriculados / población», que la cascada sí ejecuta
     * pero la superficie no monta —su variable no tiene columna mapeada (G33)—.
     * El motor y la pantalla no tienen por qué coincidir en qué pasos existen: el
     * primero los ejecuta todos, la segunda sólo enseña los que se pueden
     * decidir. La barra pertenece a la segunda.
     */
    const montados = new Set<string>([
      ELEGIBLES_POR_AULA_ID,
      "minEligible",
      MANUAL_EXCLUDED_ID,
      "manual_excluded",
      "c7",
      "c8_facultad",
      "c8",
      ...aula.filter((v) => Boolean(v.mappedColumn)).map((v) => v.id),
    ]);
    return (criterioId: string) => {
      if (!montados.has(criterioId)) return null;
      const llegan = porCriterio.get(criterioId);
      return llegan == null ? null : { llegan, universo: fila.universo };
    };
  }, [cascadaViva, bloqueFoco, aula]);

  /**
   * G41 · Cómo se reparte entre las categorías lo que llega a cada criterio.
   *
   * Gonzalo: «si quedan 100 cursos-horario hasta un criterio, la suma de sus
   * elegibles en cada categoría no debería ser 100?». Debía serlo: la tarjeta
   * enseñaba el universo de partida y los elegibles del marco completo, dos
   * momentos ajenos al que se está decidiendo, y ninguno sumaba la barra.
   *
   * El reparto lo publica el motor por paso × facultad × categoría, y sólo
   * cuando cierra con el `before_ch` de esa facultad. Aquí se consulta; no se
   * reparte nada en el cliente, que es como se fabrican cifras que nadie puede
   * auditar contra el marco.
   */
  const repartoDe = useMemo(() => {
    const porCriterio = new Map<string, RepartoCriterio>();
    for (const paso of cascadaViva?.steps ?? []) {
      const facultad = bloqueFoco
        ? paso.faculties.find((f) => esLaFacultad({ clave: f.faculty_key, rotulo: f.label }, bloqueFoco))
        : undefined;
      if (!facultad?.segments?.length) continue;
      porCriterio.set(paso.criterion_id, {
        llegan: new Map(facultad.segments.map((s) => [s.segment_key, s.before_ch])),
        particionan: facultad.segments_particionan === true,
      });
    }
    return (criterioId: string) => porCriterio.get(criterioId) ?? null;
  }, [cascadaViva, bloqueFoco]);

  /**
   * G41 · Cuántos cursos-horario llegan a un paso y cuántos quedan tras él.
   *
   * Gonzalo, sobre composición: «estos siguen sin decir cuántos CH descartamos
   * en función del porcentaje y con cuántos nos quedamos». La barra del
   * recorrido ya decía lo primero para los criterios con tarjeta; los pasos de
   * composición viven dentro de una sola tarjeta y se habían quedado sin cifra.
   *
   * Es el par `before_ch`/`after_ch` del motor para la facultad abierta, no una
   * resta local: si el paso no publicara su facultad, restar mentiría.
   */
  /*
   * G41 · El umbral que se está viendo no es el que corrió el marco.
   *
   * Gonzalo: «cuando muevo el porcentaje mínimo los números no son dinámicos y
   * no se actualizan». Es cierto y no puede arreglarse mostrando otra cifra: el
   * par llegan/quedan lo publica el motor para el marco EJECUTADO, y mover el
   * deslizador no vuelve a ejecutar nada —se guarda al instante, sí, pero el
   * marco es el de antes—.
   *
   * Lo que sí se puede es dejar de presentarlo como si respondiera al umbral
   * nuevo. Aquí se compara el filtro vigente con el `filters_echo` que el frame
   * guarda de su propia construcción: si difieren, el paso pasa a «pendiente» y
   * la línea pide recalcular en vez de dar una cifra que ya no describe nada.
   */
  const composicionPendiente = useMemo(() => {
    const eco = aulasState?.frame?.filters_echo as Record<string, unknown> | null | undefined;
    // Los umbrales viven en la raíz del config de aulas (es lo que edita la
    // tarjeta), y el eco del frame los guarda con las mismas claves.
    const vigentes = configBorrador as unknown as Record<string, unknown>;
    const pares: Array<[string, string, string]> = [
      ["c7", "require_min_prevalence", "min_prevalence_pct"],
      ["c8_facultad", "require_faculty_prevalence", "min_faculty_prevalence_pct"],
      ["c8", "require_cycle_homogeneity", "min_cycle_homogeneity_pct"],
    ];
    const pendientes = new Set<string>();
    if (!eco || typeof eco !== "object") return pendientes;
    for (const [criterioId, flagKey, pctKey] of pares) {
      const ecoFlag = eco[flagKey];
      // Un eco parcial (frames viejos) no es comparable: no se inventa desfase.
      if (typeof ecoFlag !== "boolean") continue;
      if (ecoFlag !== (vigentes[flagKey] === true)) { pendientes.add(criterioId); continue; }
      if (!ecoFlag) continue;
      const ecoPct = Number(eco[pctKey]);
      const pctVigente = Number(vigentes[pctKey]);
      if (!Number.isFinite(ecoPct) || !Number.isFinite(pctVigente)) continue;
      if (Math.abs(ecoPct - pctVigente) > 1e-9) pendientes.add(criterioId);
    }
    return pendientes;
  }, [aulasState?.frame?.filters_echo, configBorrador]);

  /*
   * D6 · Cuántas aulas pasaron cada gate de composición SIN señal medible.
   *
   * Sale de `perfil.opcionales[id].composicion_na_n`, que el motor publica
   * desde el ADR 0060 y hasta hoy no leía nadie. Es una cifra del marco
   * EJECUTADO y global al criterio —no por facultad, a diferencia del recorte—,
   * así que no se recalcula con el foco ni con el preview del borrador.
   *
   * Frames anteriores al contrato no traen la clave: devuelve null y la tarjeta
   * simplemente no dibuja la línea, nunca un 0 que afirmaría lo que no se midió.
   */
  const sinSenalDe = useMemo(() => {
    const opcionales = aulasState?.frame?.perfil?.opcionales ?? null;
    return (criterioId: string): number | null => {
      const fila = opcionales?.[criterioId as keyof typeof opcionales];
      const n = (fila as { composicion_na_n?: number | null } | undefined)?.composicion_na_n;
      return typeof n === "number" && Number.isFinite(n) ? n : null;
    };
  }, [aulasState?.frame?.perfil?.opcionales]);

  /*
   * La composición es una regla común y se decide fuera del bloque de la
   * facultad (Reglas comunes), así que su recorte es el de todas las
   * facultades: el `total` del paso. Lo que quita en la facultad abierta se ve
   * en su turno dentro del recorrido de esa facultad.
   */
  const recorteDe = useMemo(() => {
    const porCriterio = new Map<
      string,
      {
        llegan: number; quedan: number; aplicado: boolean;
        recalculando: boolean; sinRecorridoVivo: boolean;
      }
    >();
    for (const paso of cascadaViva?.steps ?? []) {
      porCriterio.set(paso.criterion_id, {
        llegan: paso.total.before_ch,
        quedan: paso.total.after_ch,
        // El motor ya distingue el paso que corrió del que no; sin este dato la
        // superficie leía «no dejó fuera a nadie» de un paso apagado.
        // Con el recorrido vivo la cascada YA se recalculó con el umbral que se
        // está viendo, así que no hay nada pendiente que avisar: `applies` sale
        // del preview del borrador. Sin él, la cifra es del marco ejecutado y
        // un umbral distinto la deja sin describir nada.
        aplicado: paso.applies === true && paso.status === "aplicado" &&
          (previewVivo || !composicionPendiente.has(paso.criterion_id)),
        recalculando: previewRecalculando,
        /*
         * G41 · Por qué el umbral no se actualiza solo, cuando no lo hace.
         *
         * Gonzalo: «lo moví y me sale este paso aún no ha corrido». Es cierto y
         * el aviso se quedaba corto: el recorrido vivo exige el contexto
         * transitorio del motor, que sólo existe si el marco se construyó en
         * ESTA sesión —al abrir un `.pulso` guardado nunca está—. Con eso, una
         * reconstrucción basta para que los siguientes cambios de umbral se
         * recalculen solos, y eso es lo que hay que decir.
         */
        sinRecorridoVivo: !previewVivo,
      });
    }
    return (criterioId: string) => porCriterio.get(criterioId) ?? null;
  }, [cascadaViva, composicionPendiente, previewVivo, previewRecalculando]);

  /**
   * G39 · Con cuántos cursos-horario se termina.
   *
   * Es el `after_ch` del último paso, no `universo − Σquita`: si un paso no
   * publicara su facultad, la resta mentiría y el `after` no. La misma razón por
   * la que el modelo de la matriz ya lo toma de ahí.
   */
  const cifrasViva = useMemo(() => cifrasPorFacultad(cascadaViva), [cascadaViva]);
  const cierreDelRecorrido = useMemo(
    () => (bloqueFoco ? cifrasDeFacultad(cifrasViva, bloqueFoco) : null),
    [cifrasViva, bloqueFoco],
  );

  // Panorama: las decisiones de CH de TODAS las facultades en una vista, con
  // las cifras de la cascada por facultad del curso, las mismas de la cabecera
  // de cada facultad (decisión de Gonzalo, 2026-11-15).
  const panoramaFilas = useMemo(
    () => bloques.map((bloque) => ({
      bloque,
      resumen: resumenDecisionFacultad(
        borrador, aulaToggle, bloque.excKey, bloque.minKey, bloque.facLabel,
      ),
      cifras: cifrasDeFacultad(cifrasViva, bloque),
    })),
    [bloques, borrador, aulaToggle, cifrasViva],
  );

  const necesitaRecalculo = !marcoConstruido || marcoDesactualizado || !marcoPublicable || criteriosRadiografiaF1Pendiente;
  const listoParaRecalcular = Boolean(puedeReconstruir) && !reconstruyendo && totalPendientes === 0;
  const beam = necesitaRecalculo && listoParaRecalcular;
  const estadoResumen =
    marcoIncoherente
      ? "La radiografía no corresponde al marco ejecutado. Reconstruye el marco para recuperar cifras coherentes."
      : marcoNoVerificable
        ? "El marco ejecutado no es verificable contra su radiografía. Reconstruye el marco para recuperar cifras acreditables."
        : totalPendientes > 0
          ? `${totalPendientes} ${totalPendientes === 1 ? "cambio pendiente de confirmar" : "cambios pendientes de confirmar"}`
          : !marcoConstruido
            ? "Aún no has construido el marco: calcula la población y los cursos-horario elegibles."
            : criteriosRadiografiaF1Pendiente
              ? sinCriteriosDeclarados
                ? "La radiografía por facultad se calcula sobre los criterios: declara los de al menos una variable para verla."
                : criteriosRadiografiaF1Ausente
                  ? "El marco guardado aún no incluye la radiografía por facultad. Actualízalo para publicar el detalle analítico."
                  : "La radiografía por facultad no cumple el contrato vigente. Reconstruye el marco para recuperarla."
            : previewBloqueado
              ? previewBloqueado
            : marcoDesactualizado
              /*
               * G39 · Qué falta de verdad cuando cambian los criterios.
               *
               * Gonzalo: «el botón de calcular población y cursos-horario
               * elegibles es un poco overkill, ¿no? […] este botón solo si
               * quiero un cambio que involucre a ambas dimensiones».
               *
               * Decía «el marco vigente ya no los refleja», que era cierto de
               * todo y por eso no ayudaba: con el recorrido vivo, los
               * cursos-horario YA reflejan el criterio confirmado. Lo que se
               * queda atrás es la población de estudiantes, que exige releer la
               * base. El aviso nombra esa diferencia para que reconstruir sea
               * una decisión y no un reflejo.
               */
              ? previewVivo
                ? alumnosVivos
                  ? "El recorrido ya refleja tus criterios. La población de estudiantes se recalcula al reconstruir."
                  /* Contexto rehidratado del marco guardado: los pasos de
                     curso-horario son del borrador y los de alumno son los del
                     marco construido. Decirlo es lo que impide que la pantalla
                     tenga dos relojes y sólo uno a la vista. */
                  : "El recorrido de cursos-horario ya refleja tus criterios. Los criterios de estudiante son los del último marco construido."
                : "Los criterios cambiaron y el marco vigente ya no los refleja. Recalcula para actualizarlo."
              : "El marco está al día con los criterios confirmados.";

  /* Facultades que participan: las categorías declaradas del criterio Facultad
     del estudiante, más las ya excluidas para poder volver a encenderlas
     (facultadesParticipantesModel). Las del marco construido (15 en qa_r3)
     dejaban fuera una declarada y perdían la que se excluía al reconstruir. */
  const facultadesQueParticipan = useMemo(() => {
    const variable = catalogo.variables.find((v) => v.id === "faculty");
    const declaradas = seleccion.byVariable?.faculty?.categories;
    return facultadesParticipantes({
      catalogo: (variable?.categories ?? []).map((c) => ({ key: c.key, label: c.label })),
      declaradas: Array.isArray(declaradas) ? declaradas.map(String) : [],
      excluidas: configBorrador.excluded_faculties ?? [],
      respaldo: facRefs,
    });
  }, [catalogo.variables, seleccion, configBorrador.excluded_faculties, facRefs]);

  /* Universo y elegibles por facultad del último marco construido: con ellos
     la tarjeta dice qué facultad declarada se queda sin elegibles y cuáles no
     figuran porque el criterio Facultad del estudiante no las declara. */
  const coberturaFacultades = useMemo(() => {
    const filas = (aulasState?.frame?.perfil as { cobertura_facultades?: unknown } | null | undefined)?.cobertura_facultades;
    if (!Array.isArray(filas)) return [];
    return filas.flatMap((fila) => {
      if (!fila || typeof fila !== "object") return [];
      const f = fila as Record<string, unknown>;
      const nombre = typeof f.nombre === "string" ? f.nombre : "";
      const universo = Number(f.universo_n);
      const elegibles = Number(f.elegibles_n);
      return nombre && Number.isFinite(universo) && Number.isFinite(elegibles) ? [{ nombre, universo, elegibles }] : [];
    });
  }, [aulasState?.frame?.perfil]);

  /* Cifras del embudo: el punto de partida lee el recorrido vivo, como las
     barras de cada facultad; la cifra del estado lee el último marco
     construido, que es lo que dice su rótulo. */
  const puntoVivo = useMemo(() => puntoDePartida(cascadaViva), [cascadaViva]);
  const puntoMarco = useMemo(() => puntoDePartida(i18b.cascade), [i18b.cascade]);
  const poblacionObjetivo = aulasState?.frame?.perfil?.poblacion_n ?? null;
  const claveFoco = bloqueFoco?.excKey || bloqueFoco?.facLabel || "";
  const pasosFoco = useMemo(
    () => (bloqueFoco ? pasosDeFacultad(cascadaViva, bloqueFoco) : []),
    [cascadaViva, bloqueFoco],
  );
  const hayBorrador = totalPendientes > 0 || marcoDesactualizado;

  const particularidades = useMemo(
    () => normalizeCalcMuestraAulasParticularidades(aulasState?.frame?.particularidades ?? null),
    [aulasState?.frame?.particularidades],
  );
  const decisionesParticularidades = useMemo(
    () => normalizeParticularidadesDecisiones(configBorrador.particularidades_decisiones),
    [configBorrador.particularidades_decisiones],
  );
  const excluidasPorParticularidad = useMemo(
    () => resumenDecisiones(Object.keys(decisionesParticularidades), decisionesParticularidades).excluir,
    [decisionesParticularidades],
  );
  const excluidasAMano = (borrador.manualExcludedClassrooms ?? []).length;

  /* La decisión que sigue: el estadístico de Alumnos por CH, firmado con el
     marco. Mismo criterio que el estado de su pestaña (universidadTabs). */
  const alumnosPorChNormalizado = useMemo(
    () => normalizeCalcMuestraAlumnosPorCh(aulasState?.frame?.alumnos_por_ch ?? null),
    [aulasState?.frame?.alumnos_por_ch],
  );
  const alumnosPorCh = alumnosPorChNormalizado?.frame_hash === aulasState?.frame?.frame_hash
    ? alumnosPorChNormalizado
    : null;
  const alumnosDecisionFirmada = alumnosPorChDecisionIsCurrent(
    alumnosPorCh,
    normalizeCalcMuestraAlumnosPorChDecision(config.alumnos_por_ch_decision),
  );

  return (
    <div className="cmv2-chfp" data-audit-ready={marcaDeCriterios(ready, integridadFrame.status)}>
      {avisaPrecedencia ? <AvisoPrecedenciaSuite /> : null}
      {/* 1 · Estado del marco. Sigue siendo la barra fija (F106): el estado y
          el botón que reconstruye quedan a la vista mientras se recorre el
          embudo. La cifra es la del último marco construido. */}
      {onReconstruir && (
        <Panel
          className="cmv2-crit-apply cmv2-chfp-apply cmv2-chfp-aplicar"
          title={
            <span id="cmv2-chfp-aplicar-titulo" className="cmv2-chfp-estado-titulo">
              Estado del marco
              {puntoMarco && marcoConstruido ? (
                <span className="cmv2-chfp-estado-cifra">
                  <strong>{fmtInt(puntoMarco.elegibles)}</strong> de {fmtInt(puntoMarco.universo)} cursos-horario elegibles
                </span>
              ) : null}
            </span>
          }
          role="group"
          aria-labelledby="cmv2-chfp-aplicar-titulo"
          data-attention={necesitaRecalculo ? "true" : "false"}
        >
          <AvisoModulo
            tone={totalPendientes > 0 || marcoDesactualizado || marcoIncoherente || marcoNoVerificable || criteriosRadiografiaF1Pendiente ? "warn" : !marcoConstruido ? "info" : "success"}
            role="status"
            compact
            className="cmv2-crit-draft-summary"
          >
            {estadoResumen}
          </AvisoModulo>
          <div className="cmv2-crit-apply-actions">
            {totalPendientes > 0 ? (
              <div className="cmv2-chfp-pending" role="group" aria-label="Cambios pendientes">
                <button type="button" className="cmv2-crit-discard-btn" onClick={descartarTodo}>
                  Descartar cambios
                </button>
                <button type="button" className="cmv2-crit-confirm-btn" onClick={confirmarTodo}>
                  Confirmar cambios
                </button>
              </div>
            ) : null}
            {/* El recuento de estudiantes se recupera releyendo la base. No se
                hace solo: es ~1 min de CPU y sólo hace falta cuando se está
                decidiendo un criterio de alumno. */}
            {ready && !alumnosVivos && marcoConstruido ? (
              <button
                type="button"
                className="cmv2-crit-preset-btn"
                onClick={() => void recuperarRecuentoAlumnos()}
                disabled={rehidratando}
                title={
                  rehidratarError ??
                  "Vuelve a leer la base con las fuentes que firma el marco para que los criterios de estudiante también respondan al borrador"
                }
              >
                {rehidratando ? (
                  <Loader2 size={14} className="pulso-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={14} aria-hidden="true" />
                )}
                {rehidratando
                  ? "Releyendo la base…"
                  : "Recuperar el recuento de estudiantes (~1 min)"}
              </button>
            ) : null}
            {/* El preset vive en este componente porque `precargarPreset`
                escribe sobre el borrador local, y el único botón que puede
                confirmarlo después es el `Confirmar cambios` de arriba. */}
            {ready ? (
              <PresetCanonicoButton
                catalogo={catalogo}
                seleccion={seleccion}
                borradoresSinConfirmar={totalPendientes}
                onPrecargar={precargarPreset}
              />
            ) : null}
            <button
              type="button"
              className="cmv2-crit-apply-btn"
              data-beam={beam ? "true" : "false"}
              disabled={!listoParaRecalcular}
              onClick={onReconstruir}
              title={
                totalPendientes > 0
                  ? "Confirma o descarta los cambios antes de recalcular el marco"
                  : !puedeReconstruir
                    ? "Completa o corrige las fuentes del marco para habilitar el recálculo"
                    : undefined
              }
            >
              <span className="cmv2-crit-apply-btn-inner">
                {reconstruyendo ? (
                  <Loader2 size={15} className="pulso-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={15} aria-hidden="true" />
                )}
                Calcular población y cursos-horario elegibles
              </span>
            </button>
          </div>
        </Panel>
      )}

      {/* 2 · Punto de partida. Facultades que participan va aquí porque es una
          decisión sobre el universo: saca a sus estudiantes de la población.
          (Antes vivía dentro del `<button>` de recalcular, medido el
          2026-08-25: un click en un switch reconstruía el marco.) */}
      <PuntoDePartidaCH
        punto={puntoVivo}
        poblacion={poblacionObjetivo}
        facultades={
          <>
            <FacultadesExcluidasCard
              config={configBorrador}
              facultades={facultadesQueParticipan}
              cobertura={coberturaFacultades}
              onPatch={editarConfig}
            />
            {confirmadorDe("facultades_participan")}
          </>
        }
      />

      {/* 3 · Salud de los criterios: el panel solo cuando un criterio no se
          puede evaluar; si todos se pueden, una línea; sin revisión, nada. */}
      {saludCriterios && saludCriterios.filas.length ? (
        saludCriterios.filas.some((f) => PROBLEMA_SALUD.has(f.estado)) ? (
          <SaludCriteriosCard salud={saludCriterios} enFila />
        ) : (
          <SaludCriteriosCard salud={saludCriterios} />
        )
      ) : null}

      {!ready ? (
        <EstadoVacio
          tamano="normal"
          icono={<Compass size={16} aria-hidden="true" />}
          titulo="Aún no hay catálogo de criterios de curso-horario"
          descripcion="Construye el marco desde tus fuentes: aquí aparecerán las categorías reales de tu base con la radiografía de cada facultad."
        />
      ) : (
        <>
          {!criteriosRadiografiaF1Lista ? (
            <CriteriosRadiografiaConsola
              catalogo={catalogo}
              radiografia={criteriosRadiografia}
              i18bSource={{ frame: marcoPublicable ? aulasState?.frame ?? null : null, config, borrador, previewEnabled: totalPendientes > 0 || marcoDesactualizado }}
              scope="aula"
              legacyCardIds={legacyCardIds}
              onReconstruir={onReconstruir}
              puedeReconstruir={listoParaRecalcular}
              reconstruyendo={reconstruyendo}
              sinCriteriosDeclarados={sinCriteriosDeclarados}
              /* G40 · La barra de arriba ya dice que falta la radiografía y ya
                 ofrece el único botón que la repone. */
              recuperacionPropia={false}
            />
          ) : null}

          {marcoPublicable ? (
            /* 4 · Por facultad, en el orden del motor. */
            <Panel
              className="cmv2-chfp-por-facultad"
              aria-labelledby="cmv2-chfp-por-facultad-titulo"
              title={<span id="cmv2-chfp-por-facultad-titulo">Por facultad</span>}
            >
              {bloques.length === 0 ? (
                <AvisoModulo tone="info" role="status">
                  La radiografía por facultad se calcula junto con el marco. Ejecuta "Calcular población y
                  cursos-horario elegibles" con tu base cargada para ver cada facultad y decidir sus criterios propios.
                </AvisoModulo>
              ) : (
                <div
                  className="cmv2-chfp-bloques"
                  data-qa-geometry-group="calc-muestra/facultades-ch"
                  data-qa-geometry-contract="intrinsic"
                >
                  {/* F41 · Una facultad a la vez, sin acordeón: la elegida se
                      muestra entera. */}
                  <label className="cmv2-chfp-selector">
                    <span>Facultad</span>
                    <select
                      aria-label="Facultad"
                      value={claveFoco}
                      onChange={(e) => setFacultadFoco(e.currentTarget.value)}
                    >
                      {bloques.map((b) => (
                        <option key={b.excKey || b.facLabel} value={b.excKey || b.facLabel}>
                          {b.facLabel}
                        </option>
                      ))}
                    </select>
                    <small>
                      {fmtInt(bloques.length)} {bloques.length === 1 ? "facultad" : "facultades"}
                      {embudoFacultades.orden === "cascada"
                        ? ", ordenadas por cursos-horario en la base"
                        : ", ordenadas por matrículas elegibles"}
                    </small>
                  </label>
                  {(bloqueFoco ? [bloqueFoco] : []).map((bloque) => (
                    <FacultadDecisionBloque
                      confirmadorDe={confirmadorDe}
                      lleganDe={lleganDe}
                      repartoDe={repartoDe}
                      cierreDelRecorrido={cierreDelRecorrido}
                      pasos={pasosFoco}
                      cascada={cascadaViva}
                      key={bloque.excKey || bloque.facLabel}
                      sinPlegado
                      bloque={bloque}
                      variablesToggle={aulaToggle}
                      rangeVariable={rangeVariable}
                      seleccion={borrador}
                      exploracion={exploracion}
                      criteriosRadiografia={criteriosRadiografia}
                      criterioCards={criterioCards}
                      criterioEvidence={criterioEvidence}
                      aulaFrame={aulaFrame}
                      umbralGeneral={umbralGeneral}
                      tasa={tasa}
                      onToggleVariable={editarVariable}
                      onRango={(facultad, rangos) =>
                        editarRango(rangeVariable?.id ?? "course_level", facultad, rangos)}
                      onMinimoFacultad={editarMinimoFacultad}
                      onToggleAula={editarExclusionAula}
                      onReactivarAulas={reactivarAulas}
                      /* La lista final sale del `aula_frame` construido; si los
                         criterios cambiaron, lo que enseña es anterior a ellos. */
                      marcoDesactualizado={necesitaRecalculo}
                      descartadasSet={descartadasSet}
                    />
                  ))}
                </div>
              )}
            </Panel>

          ) : (
            <AvisoModulo tone="warn" role="status">
              {marcoIncoherente
                ? "La radiografía por facultad queda oculta porque no corresponde al marco ejecutado. Reconstruye el marco para continuar."
                : "La radiografía por facultad no es verificable con el marco ejecutado. Reconstruye el marco para continuar."}
            </AvisoModulo>
          )}
        </>
      )}

      {/* Reglas comunes y ajuste fino se alcanzan siempre (C4): con un marco
          inconsistente o no verificable sigue habiendo decisiones que tomar
          antes de reconstruir; el aviso de arriba dice por qué falta la
          radiografía. */}
      {/* 5 · Reglas comunes a todas las facultades. G40: no se montan
          dentro del bloque de la facultad, porque cambian a todas. */}
      <ReglasComunesCH
        composicion={
          <CursosHorarioBaseGlobal
            config={configBorrador}
            onPatchConfig={editarConfig}
            confirmador={confirmadorDe(COMPOSICION_ID)}
            evidenciaComposicion={evidenciaComposicion}
            recorteComposicion={recorteDe}
            sinSenalComposicion={sinSenalDe}
          />
        }
        jerarquia={
          teacherVariable ? (
            <>
              <TeacherTypeOrden
                variable={teacherVariable}
                orden={configBorrador.teacher_type_orden}
                onOrden={(keys) => editarConfig({ teacher_type_orden: keys })}
              />
              {confirmadorDe("jerarquia_docente")}
            </>
          ) : null
        }
      />

      {/* 6 · Ajuste fino por curso-horario. */}
      <AjusteFinoCH
        excluidasAMano={excluidasAMano}
        excluidasPorParticularidad={excluidasPorParticularidad}
        lista={
          <>
            <ExcluirEnBloqueCard
              seleccion={borrador}
              clavesDelMarco={clavesDelMarco}
              onExcluir={excluirAulasEnBloque}
            />
            {confirmadorDe(MANUAL_EXCLUDED_ID)}
          </>
        }
        particularidades={
          <>
            <ParticularidadesPanel
              particularidades={particularidades}
              decisiones={decisionesParticularidades}
              onDecisiones={(next) => editarConfig({ particularidades_decisiones: next })}
            />
            {confirmadorDe("particularidades")}
          </>
        }
      />

      {/* 7 · Resultado en todas las facultades (ADR 0058: la matriz va
          después de los criterios). G39: el corte dice en voz alta que
          aquí se deja de decidir y se mira el resultado. */}
      {ready && marcoPublicable && bloques.length > 0 ? (
        <>
          <div className="cmv2-chfp-corte" role="separator" aria-label="Resultado en todas las facultades">
            <span>Resultado en todas las facultades</span>
          </div>
          <PanoramaCursosHorario
            filas={panoramaFilas}
            criterios={aulaToggle.map((v) => ({ id: v.id, label: v.label }))}
            facultadAbierta={facultadFoco}
            onAbrirFacultad={setFacultadFoco}
          />
          <section className="cmv2-chfp-transversal" aria-labelledby="cmv2-chfp-cascada-title">
            <header>
              <strong id="cmv2-chfp-cascada-title">De dónde salen los cursos-horario elegibles</strong>
              <span>cada criterio, lo que quita en cada facultad</span>
            </header>
            {/* La matriz lee el último marco construido; las barras de
                cada facultad, el recorrido vivo. Si difieren, se dice. */}
            <AvisoMatrizAtrasada previewVivo={previewVivo} hayBorrador={hayBorrador} />
            <MatrizCascadaCriterios cascada={i18b.cascade} edicion={celdaEnEdicion} />
          </section>
        </>
      ) : null}

      {/* 8 · Siguiente decisión. */}
      <SiguienteDecisionCH
        firmada={alumnosDecisionFirmada}
        hayDistribucion={Boolean(alumnosPorCh)}
        onIr={onNavigate ? () => onNavigate("marco", "marco-alumnos-ch") : undefined}
      />
    </div>
  );
}
