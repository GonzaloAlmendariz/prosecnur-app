/**
 * Cabecera persistente del recorrido universitario. Separa las cifras duras
 * del universo, la estimación viva de elegibles y las metas operativas del
 * diseño. Vive en el toolbar del módulo, no dentro de una pestaña.
 */
import { agruparPendientes, esIndicadorVacio } from "./indicadoresVacios";
import { Fragment, useMemo, type ReactNode } from "react";
import { AlertTriangle, BookOpenCheck, ChevronRight, ClipboardCheck, RotateCcw, School, ShieldCheck, Sigma, Target, Users } from "lucide-react";
import {
  type CalcMuestraAulasState,
  type CalcMuestraEstudio,
  type CalcMuestraWorkspace,
} from "../../../api/client";
import {
  normalizeCalcMuestraDistribucionI19,
  type CalcMuestraDistribucionI19State,
} from "../../../api/calcMuestraDistribucionI19";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { fmtInt } from "../sharedCore";
import { calculoDistribucionScenarioMeta } from "../universidad/calculo/calculoDistribucionModel";
import { estadisticoDelReparto, nombreEstadistico } from "../universidad/calculo/estadisticoAula";
import { frameAuditNumber, marcoCriteriosDesactualizado } from "../universidad/shared/frame";
import { frameIntegrity, marcoFueConstruido } from "../universidad/shared/frameIntegrity";
import { desglosarAulas, partesDelDesglose } from "../universidad/shared/desgloseAulas";
import { escenarioEnVigor } from "../universidad/shared/escenarioEnVigor";
import {
  normalizeUniversityAulasConfig,
  universityComponentForScenario,
} from "../universidad/shared/study";
import { useMotorStore } from "../store";
import type { MotorEfectivo } from "./usePerfilEfectivo";
import { AvisoProcedenciaMarco } from "./AvisoProcedenciaMarco";
import "./motor.css";
import { marcoCorrespondeALasFuentes, type FirmaDeFuentes } from "../universidad/shared/frame";

/** El recorrido del diseño, en el orden de las celdas. */
const RECORRIDO = ["Universo", "elegibles", "operación", "aulas"] as const;

/**
 * La primera razón por la que el motor rechazó el resultado, lista para la
 * cabecera. `normalizeCalcMuestraDistribucionI19` ya la trae —y cuando viene
 * de R, con su código y sus cifras— pero la franja sólo decía "resultado
 * inválido": la explicación existía y no se mostraba.
 *
 * Se recorta porque la cabecera es una línea, no un panel; el detalle
 * completo vive en Distribución.
 */
export function primeraRazonInvalida(
  state: { kind: string; reasons?: unknown },
  limite = 110,
): string | null {
  if (state.kind !== "invalid") return null;
  const lista = Array.isArray(state.reasons) ? state.reasons : [];
  for (const razon of lista) {
    const texto = typeof razon === "string"
      ? razon
      : typeof (razon as { message?: unknown })?.message === "string"
        ? (razon as { message: string }).message
        : "";
    const limpio = texto.trim();
    if (limpio) return limpio.length > limite ? `${limpio.slice(0, limite - 1)}…` : limpio;
  }
  return null;
}

/**
 * Razones del motor que la cabecera dice con su nombre del oficio. El mensaje
 * de R está escrito para quien lee el código ("deben derivarse de cuota,
 * divisor y tau acreditados") y llegaba tal cual a la cabecera, repetido en las
 * cuatro celdas del cálculo (datos aulas 2026-11-15, ítem 2b).
 */
const CAUSA_POR_CODIGO: Record<string, string> = {
  design_divisor_ch_required_mismatch:
    "Las aulas por facultad no coinciden con la cuota, los alumnos por curso-horario y la tasa de efectividad vigentes; recalcula en Cálculo.",
};

/** El mensaje del motor sin su jerga: tau es la tasa de efectividad. */
function enLlano(texto: string): string {
  const limpio = texto
    .replace(/\bdel tau\b/gi, "de la tasa de efectividad")
    .replace(/\bel tau\b/gi, "la tasa de efectividad")
    .replace(/\btau\b/gi, "tasa de efectividad")
    .replace(/[\s.;]+$/, "");
  return limpio.endsWith("…") ? limpio : `${limpio}.`;
}

/**
 * Por qué el resultado está por recalcular, en una frase para decirla una sola
 * vez en la cabecera. Busca primero el código de la razón (en
 * `backend_reasons`, o en la razón misma cuando llega como objeto) y, si no lo
 * conoce, devuelve el mensaje sin jerga.
 */
export function causaDelResultado(
  state: { kind: string; reasons?: unknown; backend_reasons?: unknown },
): string | null {
  if (state.kind !== "invalid") return null;
  for (const lista of [state.backend_reasons, state.reasons]) {
    if (!Array.isArray(lista)) continue;
    for (const razon of lista) {
      const codigo = (razon as { code?: unknown } | null)?.code;
      if (typeof codigo === "string" && CAUSA_POR_CODIGO[codigo]) return CAUSA_POR_CODIGO[codigo];
    }
  }
  const texto = primeraRazonInvalida(state);
  return texto ? enLlano(texto) : null;
}

type SummaryMetric = {
  label: string;
  value: number | null;
  /** Indicadores del mismo grupo que están todos sin cifra se dibujan como una sola celda. */
  grupo?: string;
  /** Valor de texto para el KPI que declara el método, no una cantidad. */
  texto?: string;
  /** De qué está hecha la cifra, cuando la cifra es una suma de decisiones. */
  desglose?: ReactNode;
  note: string;
  icon: ReactNode;
  /**
   * La nota pide una acción (marco desactualizado, periodo que no cuadra,
   * resultado anterior). Es lo único que lleva color en la celda: el ícono va
   * siempre en el tono del módulo y la cifra en tinta neutra.
   */
  alerta?: boolean;
  /** Lo que dice la celda sin cifra: por calcular o por rehacer. */
  vacio?: "Por calcular" | "Por recalcular";
};

export const summaryComponentForScenario = universityComponentForScenario;

export function ResumenDiseno({
  motor,
  estudio,
  workspace,
  aulasState,
  fuentesActuales,
}: {
  motor: MotorEfectivo;
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
  /**
   * Las fuentes cargadas AHORA, para contrastarlas con las que construyeron el
   * marco. Sale del mismo `universityMarcoPayload` que se manda a construir.
   */
  fuentesActuales?: ReadonlyArray<{ role?: string; file_id?: string; sheet?: string }>;
}) {
  const resetCanon = useMotorStore((s) => s.resetCanon);
  const opcionalesActivos = useMotorStore((s) => s.decisiones.opcionalesActivos);
  const { perfil } = motor;
  const frame = aulasState?.frame ?? null;
  const frameProfile = frame?.perfil ?? null;
  const integridadFrame = frameIntegrity(frame);
  const marcoPublicable = integridadFrame.status === "consistent";

  // Con qué escenario está dimensionado el estudio DE VERDAD.
  //
  // El store responde `e1` mientras nadie elija, y esa respuesta por defecto es
  // indistinguible de una decisión tomada. Medido en HSVG 2026 el 2026-08-27:
  // esta tira decía "165" —componente Universidad, el que sale por defecto—
  // mientras la corrida sellada el 2026-08-26 llevaba 174 aulas y seguía al
  // componente Facultades en las quince facultades, sin una sola discrepancia;
  // `motor_recorrido.decisiones` estaba vacío. Tres superficies, tres números,
  // y nada en pantalla lo advertía.
  //
  // Una corrida sellada es evidencia de con qué se dimensionó. Una decisión
  // declarada le sigue ganando (ADR 0074) y la contradicción se publica.
  const vigor = useMemo(
    () => escenarioEnVigor({
      workspace,
      componentes: estudio.componentes,
      seleccion: aulasState?.selection ?? null,
    }),
    [workspace, estudio.componentes, aulasState?.selection],
  );
  const escenario = vigor.escenario;

  const config = useMemo(() => normalizeUniversityAulasConfig(workspace.aulas_config), [workspace.aulas_config]);

  // Cifras DURAS del marco construido (producto de "Construir marco"). Nunca
  // se rellenan con la estimación reactiva del motor: la cabecera "Diseño
  // vigente" muestra solo lo que ya se ejecutó, no una vista previa.
  const universoEstudiantes = frameProfile?.universo ?? null;
  const universoCursosHorario =
    frameProfile?.aulas_totales ?? (frameAuditNumber(frame, "classroom_n") || null);
  // **De qué semestre son estos datos.**
  //
  // Un `.pulso` llamado HSVG2026 con la base de 2025 cargada calcula sin
  // protestar: el único síntoma es un aviso genérico y unas cifras fuera de
  // rango. Medido el 2026-08-24 sobre el proyecto real — contra la base
  // correcta, ARTE Y DISEÑO pasa de 63 cursos-horario elegibles a 228 y la
  // ESCUELA DE POSGRADO de 2 a 0. El marco guardaba `generated_at`, que es
  // cuándo se construyó, no de cuándo son los datos: son dos fechas distintas y
  // sólo una contesta "¿esto es del semestre del estudio?".
  const periodoMarco = String((frame as { periodo?: unknown } | null)?.periodo ?? "").trim();
  // Se compara sólo el AÑO: el ciclo puede no estar en el nombre del estudio y
  // saltar por eso convertiría el aviso en ruido. Sin uno de los dos, no se
  // afirma nada.
  const anio = (t: string) => (t.match(/20\d{2}/) ?? [""])[0];
  const periodoCuadra =
    periodoMarco && anio(perfil.nombre)
      ? anio(periodoMarco) === anio(perfil.nombre)
      : null;
  const estudiantesElegibles = marcoPublicable ? frameProfile?.poblacion_n ?? null : null;
  const cursosHorarioElegibles = integridadFrame.marcoAulas;

  // ¿El marco quedó desactualizado? Señal EXACTA (no una estimación viva): los
  // criterios confirmados en el workspace difieren de los que produjeron el
  // marco vigente (el frame guarda la selección con que se construyó). Si
  // difieren, la cifra de elegibles ya no corresponde y hay que reconstruir.
  const marcoDesactualizado = useMemo(
    () =>
      marcoCriteriosDesactualizado(frame, config.criterios_seleccion, config.teacher_type_orden, {
        config,
        opcionalesActivos,
      }),
    [frame, config, opcionalesActivos],
  );
  const estudiantesDesactualizados = estudiantesElegibles != null && marcoDesactualizado;
  const cursosDesactualizados = cursosHorarioElegibles != null && marcoDesactualizado;
  // Ausencia y no-verificabilidad no son lo mismo, y esta cabecera las confundía.
  //
  // Medido sobre un proyecto recién creado: los dos KPIs de elegibles decían
  // "frame no verificable · reconstruye" —pidiendo REconstruir algo que nunca se
  // construyó— porque `frameIntegrity` clasifica el marco ausente como
  // "unverifiable", que es correcto para lo suyo: sin proyecciones no hay nada
  // que contrastar. Pero las dos situaciones piden acciones opuestas: calcular
  // por primera vez frente a rehacer. Es el mismo defecto que ya se reparó en
  // Criterios del estudiante, y aquí pesa más porque esta tira acompaña a TODAS
  // las pestañas del módulo.
  //
  // La nota de la celda dice dónde se resuelve: los elegibles se calculan en
  // Marco y un marco que no cuadra se reconstruye.
  const notaIntegridad = !marcoFueConstruido(frame)
    ? "Se calcula en Marco"
    : integridadFrame.status === "inconsistent"
      ? "Cifra incoherente; reconstruye el marco"
      : integridadFrame.status === "unverifiable"
        ? "Cifra no verificable; reconstruye el marco"
        : null;
  const marcoPorRehacer = marcoFueConstruido(frame) && notaIntegridad != null;
  // **El marco puede ser de OTRAS fuentes que las cargadas.**
  //
  // Medido en la app: con un proyecto de 2025 abierto y las bases 2026 subidas
  // por la UI, esta banda seguía diciendo "Universo de estudiantes 29,090 ·
  // Cursos-horario elegibles 2,468 · marco vigente" —cifras de 2025— mientras
  // el Explorador, dos pestañas al lado, leía el archivo nuevo. Y lo que lo
  // vuelve invisible es lo PARECIDAS que son: las bases 2026 tienen 29,027
  // estudiantes y 5,269 cursos-horario únicos. Sesenta y tres y seis de
  // diferencia; a ojo es el mismo número.
  //
  // `null` = el marco no trae firma (proyecto anterior al contrato). No se
  // acusa desfase sin saberlo, pero tampoco se afirma que está al día.
  const correspondeALasFuentes = marcoCorrespondeALasFuentes(
    (frame as { sources_used?: FirmaDeFuentes } | null)?.sources_used ?? null,
    fuentesActuales ?? [],
  );
  const fuentesCambiaron = correspondeALasFuentes === false;
  // Y si el marco NO trae firma, tampoco se puede decir "marco vigente": eso es
  // una afirmación, y aquí no consta de qué bases salió. Se dice lo que se
  // sabe. Un marco construido desde este contrato firma siempre, así que la
  // frase desaparece en cuanto se reconstruye.
  //
  // `frame != null` es la mitad que faltaba: en un proyecto SIN marco esta nota
  // salía igual —"no consta de qué bases salió" sobre un estudio recién creado
  // donde no hay nada que constar— y tapaba la nota correcta, que es "sin
  // construir · calcula elegibles". Sólo se pregunta por la procedencia de algo
  // que existe.
  // "Hay marco" se mide por sus filas de entrada, no por `frame != null`: en un
  // proyecto en blanco `frame` llega como objeto vacío, no como null, y la nota
  // salía igual sobre un estudio donde no hay nada cuya procedencia constar.
  // Es la misma prueba que usa `universidadTabs` para decidir si hay marco.
  const hayMarco = frameAuditNumber(frame, "input_rows") > 0;
  const procedenciaDesconocida =
    hayMarco && correspondeALasFuentes === null && (fuentesActuales?.length ?? 0) > 0;
  // Va como aviso en la cabecera, con su acción para reconstruir el marco.
  const notaDeFuentes = fuentesCambiaron
    ? "El marco salió de otras bases que las cargadas"
    : procedenciaDesconocida
      ? "No consta de qué bases salió el marco"
      : null;

  // Metas operativas: el mismo selector P1/P2 y el mismo normalizador de la
  // superficie Distribución acreditan actor, escenario, owner R y frame. Un
  // resultado raw stale/invalid nunca publica cifras en la cabecera.
  const resultModel = useMemo(() => {
    const selection = calculoDistribucionScenarioMeta(escenario);
    const matching = estudio.componentes.filter((component) => component.actor_id === selection.actorId);
    const component = matching.length === 1 ? matching[0] : undefined;
    const state: CalcMuestraDistribucionI19State = component
      ? normalizeCalcMuestraDistribucionI19(component.resultado, {
          component_id: component.id,
          actor_id: selection.actorId,
          scenario: selection.scenario,
          technique: component.tecnica,
          current_frame_hash: frame?.frame_hash,
        })
      : {
          kind: "invalid",
          reasons: [`${selection.shortLabel} requiere exactamente un componente ${selection.actorId}.`],
        };
    return { component, selection, state, componentes: matching.length };
  }, [escenario, estudio.componentes, frame?.frame_hash]);
  const resultReady = resultModel.state.kind === "ready";
  const muestraObjetivo = resultModel.state.kind === "ready"
    ? resultModel.state.data.totals.sample_n
    : null;
  const rawOperational = resultModel.component?.resultado?.n_operativo;
  const sobremuestraOperativa = resultReady && Number.isSafeInteger(rawOperational) && Number(rawOperational) >= 0
    ? Number(rawOperational)
    : null;
  // El último eslabón, que faltaba (Gonzalo, 2026-08-21): "el KPI donde está
  // universo, estudiantes elegibles, muestra objetivo y sobremuestra operativa
  // debería también hacer espacio para el último criterio importante, que es
  // el número de aulas titulares… así ya cerramos todo el círculo: ya sabemos
  // el universo, los elegibles, la muestra y las aulas a las que ir".
  // Se SUMA del reparto por facultad en vez de leer un total aparte: es la
  // misma cifra que la pestaña de cursos-horario requeridos muestra abajo, y
  // dos fuentes para el mismo número es justo lo que se viene corrigiendo.
  const sumaDelReparto = (campo: "aulas_base" | "aulas_total") => {
    if (!resultReady) return null;
    const filas = resultModel.component?.resultado?.aulas_por_estrato;
    if (!Array.isArray(filas) || !filas.length) return null;
    let total = 0;
    for (const fila of filas) {
      const v = Number((fila as Record<string, unknown>)?.[campo]);
      if (Number.isFinite(v) && v > 0) total += v;
    }
    return total > 0 ? total : null;
  };
  const aulasTitulares = sumaDelReparto("aulas_base");
  // De qué está hecho ese número. Gonzalo, 2026-08-27: "el 165 cambiar a 174
  // tomando en cuenta el porqué de las aulas extra, separando las de certeza de
  // las extra operativas". Las tres decisiones se veían como una sola cifra.
  const desgloseAulas = useMemo(
    () => (resultReady ? desglosarAulas(resultModel.component?.resultado?.aulas_por_estrato) : null),
    [resultReady, resultModel.component],
  );
  // CON QUÉ se dimensiona, justo antes de decir cuántas aulas salen. Gonzalo,
  // 2026-08-21: "ojo, las aulas de reserva no se coordinan así; más bien antes
  // de aulas titulares podría indicar que estamos usando P25 y tasa de
  // efectividad histórica, y luego la cantidad de aulas titulares". El KPI que
  // había ahí —titulares + reservas como "aulas a coordinar"— prometía una
  // coordinación que las reservas no tienen.
  // Ninguno de los dos términos se escribe a mano: el divisor sale de la
  // decisión del analista y la tasa, de si el histórico dio base propia.
  const metodoDimensionado = (() => {
    if (!resultReady) return null;
    const filas = resultModel.component?.resultado?.aulas_por_estrato;
    if (!Array.isArray(filas) || !filas.length) return null;
    const divisor = nombreEstadistico(estadisticoDelReparto(filas as Array<{ estadistico_usado?: unknown }>));
    const conResidual = (aulasState?.frame as { tasas_efectividad_facultad?: unknown } | undefined)
      ?.tasas_efectividad_facultad;
    const hayHistorico = Array.isArray(conResidual)
      && conResidual.some((f) => (f as { con_residual?: unknown })?.con_residual === true);
    return `${divisor} × tasa ${hayHistorico ? "histórica" : "de referencia"}`;
  })();
  // De dónde sale el escenario, dicho en la tira. Un número correcto con un
  // origen invisible es exactamente lo que dejó a HSVG 2026 mostrando 165
  // mientras la selección llevaba 174: la elección nunca se hizo y la pantalla
  // no tenía cómo decirlo. El aviso nombra la causa, no sólo el hecho.
  //
  // La propuesta se nombra como en Cálculo ("Propuesta 1"), no con el rótulo
  // corto del motor ("P1, Universidad"), y sin la R de quien la calcula.
  const propuesta = (escenarioId: string) => (escenarioId === "p2_facultades" ? "Propuesta 2" : "Propuesta 1");
  const notaEscenario = vigor.discrepa && vigor.delSorteo
    ? `la selección ejecutada usó la ${propuesta(calculoDistribucionScenarioMeta(vigor.delSorteo).scenario).toLowerCase()}; revisa`
    : vigor.origen === "sorteo"
      ? "propuesta tomada de la selección ejecutada"
      : null;
  // Vocabulario de la pantalla, no del código. Los estados que piden acción la
  // nombran y dicen dónde se resuelve.
  // Sin componente del escenario todavía no hay nada calculado: es "por
  // calcular", no un resultado inválido. Dos componentes para el mismo actor sí
  // lo son, y su razón se muestra.
  const sinCalcular = resultModel.componentes === 0;
  const resultadoPorRehacer = !sinCalcular && (
    resultModel.state.kind === "stale"
    || resultModel.state.kind === "legacy"
    || resultModel.state.kind === "invalid"
  );
  // Por qué hay que recalcular, dicho UNA vez en la cabecera (datos aulas
  // 2026-11-15, ítem 2b). Antes iba en la nota de cada una de las cuatro celdas
  // del cálculo, con la razón cruda de R y la procedencia del escenario pegada
  // detrás: "…divisor y tau acreditados.; propuesta tomada de la selección
  // ejecutada", cuatro veces. Con la razón que R publicó, no sólo "inválido":
  // el motor explica por qué y esa explicación se muestra, traducida.
  const causaRecalculo = !resultadoPorRehacer
    ? null
    : resultModel.state.kind === "stale"
      ? "Calculada con un marco anterior; recalcula en Cálculo."
      : resultModel.state.kind === "invalid"
        ? causaDelResultado(resultModel.state) ?? "El cálculo no es válido; revísalo en Cálculo."
        : "Calculada con una versión anterior; recalcula en Cálculo.";
  const resultNote = resultReady
    ? `${propuesta(resultModel.selection.scenario)} con el marco vigente`
    : "Se calcula en Cálculo";
  // Con la causa en la cabecera, las celdas por recalcular no repiten nada: la
  // cifra ya dice "Por recalcular".
  const notaResultado = causaRecalculo
    ? ""
    : notaEscenario ? `${resultNote}; ${notaEscenario}` : resultNote;
  const alertaResultado = resultadoPorRehacer || Boolean(vigor.discrepa && vigor.delSorteo);
  const vacioResultado = resultadoPorRehacer ? "Por recalcular" : "Por calcular";
  // Sólo se agrupan los "Por calcular": un resultado por recalcular conserva su celda por indicador, con la causa
  // dicha una vez en la cabecera.
  const grupoResultado = resultadoPorRehacer ? undefined : "resultado";
  const vacioMarco = marcoPorRehacer ? "Por recalcular" : "Por calcular";

  const metrics: SummaryMetric[] = [
    {
      label: "Universo de estudiantes",
      value: universoEstudiantes,
      // La procedencia del marco se dice UNA vez, en la cabecera (D3):
      // repetirla en cada celda ocultaba lo que cada una sí sabe.
      note: universoEstudiantes == null ? "Se calcula al construir el marco" : "Base completa",
      icon: <Users size={16} aria-hidden="true" />,
      vacio: "Por calcular",
    },
    {
      label: "Universo de cursos‑horario", // U+2011: no se parte en el guion
      value: universoCursosHorario,
      // El periodo va en la nota de ESTA celda porque es su base la que
      // define el catálogo. Cuando el año no cuadra con el del estudio se dice
      // entero: nombrar los dos es lo que deja ver el error sin abrir ningún
      // archivo.
      note: universoCursosHorario == null
        ? "Se calcula al construir el marco"
        : periodoMarco
          ? periodoCuadra === false
            ? `Base ${periodoMarco}; el estudio es ${anio(perfil.nombre)}`
            : `Base ${periodoMarco}, unidades únicas`
          : "Unidades únicas",
      icon: <BookOpenCheck size={16} aria-hidden="true" />,
      alerta: periodoCuadra === false,
      vacio: "Por calcular",
    },
    {
      label: "Estudiantes elegibles",
      value: estudiantesElegibles,
      // Estimada o confirmada se dice aquí, no con el color de la cifra.
      note: notaIntegridad ?? (estudiantesDesactualizados ? "Criterios cambiados; reconstruye el marco" : notaDeFuentes ? "Del marco actual" : "Marco vigente"),
      icon: <ClipboardCheck size={16} aria-hidden="true" />,
      alerta: marcoPorRehacer || estudiantesDesactualizados,
      vacio: vacioMarco,
    },
    {
      label: "Cursos-horario elegibles",
      value: cursosHorarioElegibles,
      note: notaIntegridad ?? (cursosDesactualizados ? "Criterios cambiados; reconstruye el marco" : notaDeFuentes ? "Del marco actual" : "Marco vigente"),
      icon: <BookOpenCheck size={16} aria-hidden="true" />,
      alerta: marcoPorRehacer || cursosDesactualizados,
      vacio: vacioMarco,
    },
    {
      label: "Muestra objetivo",
      grupo: grupoResultado,
      value: muestraObjetivo,
      note: notaResultado,
      icon: <Target size={16} aria-hidden="true" />,
      alerta: alertaResultado,
      vacio: vacioResultado,
    },
    {
      label: "Sobremuestra operativa",
      grupo: grupoResultado,
      value: sobremuestraOperativa,
      note: notaResultado,
      icon: <ShieldCheck size={16} aria-hidden="true" />,
      alerta: alertaResultado,
      vacio: vacioResultado,
    },
    {
      label: "Se dimensiona con",
      grupo: grupoResultado,
      value: null,
      texto: metodoDimensionado ?? undefined,
      note: metodoDimensionado ? "Alumnos por CH × efectividad" : notaResultado,
      icon: <Sigma size={16} aria-hidden="true" />,
      alerta: !metodoDimensionado && alertaResultado,
      vacio: vacioResultado,
    },
    {
      // "Aulas que pide el cálculo" y no "Aulas titulares" a secas.
      //
      // Este KPI suma `aulas_base` del reparto por facultad: es lo que el
      // diseño EXIGE. Las que se seleccionan pueden ser más (la selección
      // añade adicionales donde una facultad no llegaría a su cuota) y el mapa
      // del recorrido, en la misma pantalla, enseña esa otra cifra.
      //
      // Medido en HSVG2026 el 2026-08-23: "AULAS TITULARES 190" arriba y
      // "CURSOS-HORARIO M1 193" a la derecha. Los dos números son correctos y
      // la diferencia ES información —son los tres adicionales—, pero con el
      // mismo rótulo se leen como una contradicción y no como un dato.
      label: "Aulas que pide el cálculo",
      grupo: grupoResultado,
      value: aulasTitulares,
      // Sólo cuando hay algo que separar: con todo por fórmula, "165 fórmula"
      // repite el número de arriba y no dice nada.
      desglose: desgloseAulas && partesDelDesglose(desgloseAulas).length > 1
        ? (
          <span className="rec-resumen-desglose">
            {partesDelDesglose(desgloseAulas).map((parte, i) => (
              <span key={parte.clave} data-parte={parte.clave}>
                {i > 0 && <i aria-hidden="true">{parte.valor < 0 ? "−" : "+"}</i>}
                <b>{fmtInt(Math.abs(parte.valor))}</b> {parte.etiqueta}
              </span>
            ))}
          </span>
        )
        : undefined,
      note: notaResultado,
      icon: <School size={16} aria-hidden="true" />,
      alerta: alertaResultado,
      vacio: vacioResultado,
    },
  ];

  return (
    <Panel
      noPadding
      className="rec-resumen-shell"
      data-audit-ready="calc-muestra-motor"
      data-result-state={resultModel.state.kind}
      aria-labelledby="rec-resumen-titulo"
    >
      <header className="rec-resumen-cabecera">
        <div className="rec-resumen-titulo">
          <h2 id="rec-resumen-titulo">Diseño vigente</h2>
          <p className="rec-resumen-recorrido">
            {RECORRIDO.map((paso, i) => (
              <Fragment key={paso}>
                {i > 0 && <ChevronRight size={12} aria-hidden="true" />}
                {i > 0 && <span className="pulso-sr-only">, </span>}
                <span>{paso}</span>
              </Fragment>
            ))}
          </p>
        </div>
        <div className="rec-resumen-meta">
          {/* La procedencia del marco, una sola vez y con su acción (D3). */}
          {notaDeFuentes ? <AvisoProcedenciaMarco texto={notaDeFuentes} /> : null}
          {causaRecalculo ? (
            <span className="rec-resumen-procedencia" role="status">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>{causaRecalculo}</span>
            </span>
          ) : null}
          {perfil.esEjemplo && <EstadoChip label="Ejemplo" tone="warn" detail="Cifras de ejemplo, no del proyecto" />}
          {/* De dónde salen las cifras, en una frase llana (Gonzalo, 2026-10-02).
              El ejemplo ya lo dice su sello. */}
          {!perfil.esEjemplo && (
            <span className="rec-cabecera-perfil" data-fuente={motor.usaProyecto ? "proyecto" : "manual"}>
              {motor.usaProyecto ? "Cifras del proyecto" : "Cifras escritas a mano"}
            </span>
          )}
          {motor.tocado && (
            <PulsoButton variant="link" size="sm" onClick={resetCanon}>
              <RotateCcw size={12} aria-hidden="true" /> Restaurar parámetros
            </PulsoButton>
          )}
        </div>
      </header>
      {/* `equal`: las ocho cifras son la misma lectura del diseño vigente, con
          valor o sin él, y comparten rejilla. Las columnas salen del rol y del
          viewport, nunca de cuántas tienen cifra (C2): un indicador sin cifra
          ocupa su celda con "Por calcular" en vez de salir a una banda aparte. */}
      <div
        className="rec-resumen"
        role="status"
        aria-label="Resultados del diseño"
        data-qa-geometry-group="calc-muestra/resumen-diseno"
        data-qa-geometry-contract="equal"
      >
        {agruparPendientes(metrics).map((celda) => {
          if (celda.tipo === "pendientes") {
            // Los cuatro del resultado sin calcular: un solo estado, dicho una vez, bajo un rótulo propio. Los nombres
            // de los cuatro indicadores quedan en el título de la celda, no encadenados en el rótulo.
            const estados = new Set(celda.indicadores.map((m) => m.vacio ?? "Por calcular"));
            const notas = [...new Set(celda.indicadores.map((m) => m.note).filter(Boolean))];
            const cubre = new Intl.ListFormat("es", { type: "conjunction" }).format(celda.indicadores.map((m) => m.label));
            return (
              <div
                className="rec-resumen-item"
                data-estado="vacio"
                data-agrupada="true"
                data-alerta={celda.indicadores.some((m) => m.alerta) ? "true" : undefined}
                title={cubre}
                key={celda.grupo}
              >
                <span className="rec-resumen-item-icon" aria-hidden="true">{celda.indicadores[0].icon}</span>
                <span className="rec-resumen-item-copy">
                  <small>Resultado del cálculo</small>
                  <strong>{estados.size === 1 ? [...estados][0] : "Por calcular"}</strong>
                  {notas.length ? <span>{notas.join("; ")}</span> : null}
                </span>
              </div>
            );
          }
          const metric = celda.indicador;
          const vacio = esIndicadorVacio(metric);
          return (
            <div
              className="rec-resumen-item"
              data-estado={vacio ? "vacio" : undefined}
              data-alerta={metric.alerta ? "true" : undefined}
              // La nota entera, también donde la franja corta la oculta.
              title={metric.note || undefined}
              key={metric.label}
              data-qa-geometry-member
            >
              <span className="rec-resumen-item-icon" aria-hidden="true">{metric.icon}</span>
              <span className="rec-resumen-item-copy">
                <small>{metric.label}</small>
                <strong data-texto={metric.texto ? "true" : undefined}>
                  {vacio ? metric.vacio ?? "Por calcular" : metric.texto ?? fmtInt(metric.value ?? 0)}
                </strong>
                {metric.desglose}
                {metric.note ? <span>{metric.note}</span> : null}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
