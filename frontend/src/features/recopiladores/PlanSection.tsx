import { useMemo, useState, useLayoutEffect } from "react";
import { Link } from "react-router-dom";

import { Termino } from "../../components/Termino";
import { apiRecopiladoresSeed, type CollectionStatePayload, type CollectionUnit } from "../../api/recopiladores";
import { agruparEnCadenas, ordenarPorCadenaOperativa } from "../../lib/cadenaOperativa";
import { Panel } from "../../components/Panel";
import { PulsoButton } from "../../components/PulsoButton";
import { ChevronLeft, ChevronRight, ClipboardList, DatabaseZap, Loader2 } from "../../vendor/lucide-react";
import { TableScroll } from "./TableScroll";
import "./styles/plan.css";
import { ComposicionPorFacultad } from "./ComposicionPorFacultad";
import { VacioSinPlanCard } from "./VacioSinPlanCard";
import { vacioSinPlan, type DestinoDelVacio } from "./vacioSinPlan";
import { capitalizarDelMarco } from "./textoDelMarco";
import { codigoOperativoDe } from "./codigoOperativo";
import { formaDesdeCadenas, type FormaDelOperativo } from "./formaDelOperativo";
import { nombreCortoDeFacultad } from "./nombreDeFacultad";
import { fechaDeCorrida } from "./fechaDeCorrida";
import { avisoDeLaLista, nombreDelModulo, planVigente } from "./origen";
import { useOrigen } from "./useOrigen";
import { EstadoVacio } from "../../components/EstadoVacio";
import { formatoConteo } from "../../lib/formatoNumero";
import { AulasFueraDeMuestraPanel } from "./aulas/AulasFueraDeMuestraPanel";
import { esFueraDeMuestra } from "./aulas/fueraDeMuestra";

type Props = {
  payload: CollectionStatePayload | null;
  onState: (payload: CollectionStatePayload) => void;
  /** Módulo de donde sale la lista de unidades; destino del vacío sin plan. */
  origen?: DestinoDelVacio;
  /** Navega a una dirección de la app (la acción del vacío). */
  onIr?: (to: string) => void;
  /**
   * Avisa al shell mientras se lee el origen: hasta saber si la fuente cambió,
   * la Lista no es juzgable (su aviso «Ver qué cambió» puede faltar).
   */
  onCargando?: (cargando: boolean) => void;
};

function value(value: unknown) {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return "—";
}

// Mismo vocabulario que `.crf_role_label()` (api/R/collection_render_ficha.R):
// `titular`/`chain_reserve`/`extra_reserve_pool` son claves del motor de
// selección de aulas, no español. La ficha impresa ya las traduce; esta
// tabla (lo primero que el analista ve del plan) no debería quedarse atrás.
// Un rol que no reconocemos se muestra tal cual -inventarle una etiqueta
// sería peor que mostrar la clave-, igual que en el renderer.
/**
 * @param titular el titular de su cadena, cuando se conoce.
 *
 * `replacement_for` guarda el NOMBRE académico del aula titular —«urb209_0601»—
 * y no su código operativo, así que una reserva se anunciaba como «Reemplazo de
 * urb209_0601»: el código interno que nadie dice en voz alta, en la misma
 * pantalla que ya llama a esa aula «CH 1». Cuando el titular de la cadena está
 * a mano, su código manda; si no, se cae al nombre antes que a nada.
 */
export function unitRoleLabel(
  unit: Pick<CollectionUnit, "role" | "dimensions">,
  titular?: Pick<CollectionUnit, "dimensions"> | null,
): string {
  const key = (unit.role ?? "").toLowerCase().replace(/[ -]+/g, "_");
  const nombre = typeof unit.dimensions?.replacement_for === "string" ? unit.dimensions.replacement_for : "";
  const target = (titular ? codigoOperativoDe(titular) : "") || nombre;
  if (key === "titular") return "Titular";
  if (key === "chain_reserve" || key === "reserva") return target ? `Reemplazo de ${target}` : "Reemplazo";
  if (key === "extra_reserve_pool") return "Reserva adicional";
  return value(unit.role);
}

/**
 * Qué tan cubierto está el operativo, en una frase.
 *
 * La cifra que manda es el MÍNIMO, no el promedio: un plan con media de tres
 * reservas y once aulas sin ninguna está descubierto en esas once, y el
 * promedio lo esconde. Si hay aulas sin respaldo se dicen primero, porque es la
 * única parte accionable de todo el panel.
 */
export function lecturaDelRespaldo(forma: FormaDelOperativo): string {
  if (forma.titulares === 0) return "Todavía no hay aulas en el plan.";
  if (forma.sinReserva > 0) {
    const n = forma.sinReserva.toLocaleString("es-PE");
    return forma.sinReserva === 1
      ? `Un curso-horario se quedó sin ninguna reserva detrás: si cae, no hay plan B.`
      : `${n} cursos-horario se quedaron sin ninguna reserva detrás: si caen, no hay plan B.`;
  }
  if (forma.minReservas === forma.maxReservas) {
    return `Cada aula lleva ${forma.minReservas} ${forma.minReservas === 1 ? "reserva" : "reservas"} detrás.`;
  }
  return `Ninguna aula se queda sin plan B: cada una lleva entre ${forma.minReservas} y ${forma.maxReservas} reservas detrás.`;
}

/** Una dimensión que se va a pintar: string limpio o vacío, nunca `undefined`. */
function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/**
 * Los alumnos elegibles del aula, que es la cifra con la que se decide si vale
 * la pena la visita. Un 0 se pinta como tal —no como raya— porque un aula con
 * cero elegibles es un problema, no un dato ausente.
 */
/** D17 (C5): la columna Docente sólo va si alguna unidad del plan lo trae; un «sin docente» en cada fila no informa. */
export function planTraeDocente(units: readonly Pick<CollectionUnit, "dimensions">[]): boolean {
  return units.some((unit) => texto(unit.dimensions?.teacher) !== "");
}

function elegibles(unit: Pick<CollectionUnit, "dimensions">): string {
  const bruto = unit.dimensions?.eligible_n;
  const n = typeof bruto === "number" ? bruto : Number(texto(bruto));
  return Number.isFinite(n) && texto(bruto) !== "" || typeof bruto === "number"
    ? n.toLocaleString("es-PE")
    : "—";
}

/**
 * La cadena a la que pertenece la unidad.
 *
 * La columna decía «M1» —la ola de muestra, `wave`— para todas las titulares y
 * «Extra» para el banco. Eso no ubica a nadie: lo que hace falta es saber qué
 * titular y qué reservas forman un mismo grupo, que es la unidad con la que se
 * decide en campo cuando un aula cae.
 */
function unitChainLabel(unit: Pick<CollectionUnit, "role" | "group" | "dimensions">): string {
  const key = (unit.role ?? "").toLowerCase().replace(/[ -]+/g, "_");
  if (key === "extra_reserve_pool") return "Banco";
  const target = typeof unit.dimensions?.replacement_for === "string"
    ? unit.dimensions.replacement_for.trim() : "";
  if (target) return target;
  const propio = codigoOperativoDe(unit);
  // Un titular es cabeza de su propia cadena.
  if (key === "titular") return propio || value(unit.group);
  // Una reserva sin `replacement_for` —los planes anteriores a que ese campo
  // viajara— todavía lleva la cadena en su propio código: «R1.6» es de la 1.
  // Repetir aquí «R1.6», que es lo que ya dice la columna Unidad, no informa de
  // nada; el número de la cadena sí ubica la fila.
  const delCodigo = /^[A-Za-zÁÉÍÓÚÑ]+\s*(\d+)\./.exec(propio);
  if (delCodigo) return `Cadena ${delCodigo[1]}`;
  return propio || value(unit.group);
}

// `.collection_instrument_ref()` (api/R/collection_engine.R) devuelve el
// centinela "legacy-instrument-unpinned" cuando el plan no tiene una
// revisión de instrumento fijada -no es un id real, es la señal de que no
// hay ninguno-. Mostrarlo tal cual en la cabecera del plan lee como un dato
// cualquiera; un revision_id real (hash o id del XLSForm) sí es informativo
// y se muestra igual que antes.
function instrumentRevisionLabel(revisionId: string): string {
  if (revisionId === "legacy-instrument-unpinned") return "Sin instrumento fijado";
  return `Instrumento ${revisionId}`;
}

const PLAN_PAGE_SIZE = 50;

/**
 * Las unidades en el orden en que se recorre el operativo.
 *
 * La regla vive en `lib/cadenaOperativa`: es la misma que usa la tabla de agenda
 * de Monitoreo, y tenerla en un solo sitio es justo lo que faltaba en este
 * dominio —«el banco no se agenda» estaba escrita en cinco pantallas distintas y
 * el libro de campo se olvidó de ella—.
 *
 * El productor también ordena (`.collection_orden_operativo`), pero eso sólo
 * alcanza a los planes que se creen desde ahora: un plan ya congelado conserva su
 * orden, y el plan es justamente un objeto que se congela.
 */
export function ordenOperativoDeUnidades<T extends Pick<CollectionUnit, "role" | "dimensions">>(
  units: ReadonlyArray<T>,
): T[] {
  return ordenarPorCadenaOperativa(units, (unit) => ({
    rol: unit.role,
    secuencia: unit.dimensions?.operational_sequence,
    orden: unit.dimensions?.replacement_order,
    codigo: typeof unit.dimensions?.legacy_ref === "string" ? unit.dimensions.legacy_ref : "",
    reemplazaA: typeof unit.dimensions?.replacement_for === "string"
      ? unit.dimensions.replacement_for : "",
  }));
}

export function paginatePlanUnits<T>(units: T[], requestedPage: number, pageSize = PLAN_PAGE_SIZE) {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(units.length / safePageSize));
  const page = Math.min(Math.max(0, Math.floor(requestedPage)), totalPages - 1);
  const start = page * safePageSize;
  const end = Math.min(start + safePageSize, units.length);
  return {
    items: units.slice(start, end),
    page,
    start,
    end,
    totalPages,
  };
}

export { fechaDeCorrida };

/** Referencia estable para el plan ausente: el `useMemo` no se recalcula en cada render. */
const SIN_UNIDADES: CollectionUnit[] = [];

export function PlanSection({ payload, onState, origen, onIr, onCargando }: Props) {
  const [seeding, setSeeding] = useState(false);
  const [requestedPage, setRequestedPage] = useState(0);
  const [error, setError] = useState("");
  const plan = payload?.state.plan ?? null;
  // Dos veredictos del backend, ninguno calculado aquí: `source_vigente` dice
  // si el plan es de otro sorteo y el origen (por huella) si la fuente cambió
  // en el mismo. Qué cambió y la acción de actualizar viven en Unidades ›
  // Origen (E1e), no aquí. El hook va antes de la guarda de «sin plan»: un hook
  // bajo un `return` temprano rompe el orden de React al sembrar.
  const { carga: cargaOrigen } = useOrigen(payload?.state_revision ?? null, {
    nivel: "resumen",
    reusar: true,
    activo: Boolean(plan),
  });
  const desfase = avisoDeLaLista(payload?.source_vigente, cargaOrigen.origen);
  const leyendoOrigen = Boolean(plan) && cargaOrigen.estado === "cargando";
  // Layout effect: el aviso de carga llega a la barra en el mismo commit, sin un cuadro "listo" intermedio que el QA pueda medir.
  useLayoutEffect(() => { onCargando?.(leyendoOrigen); }, [leyendoOrigen, onCargando]);
  useLayoutEffect(() => () => onCargando?.(false), [onCargando]);

  // **Todos los hooks van aquí, antes de cualquier `return`.** Un hook bajo la
  // guarda de «sin plan» cambia el número de hooks entre renders cuando el plan
  // se siembra en el mismo montaje y React tira #310. Lo fija
  // `PlanSection.hooks.test.ts`.
  const todas = plan?.units ?? SIN_UNIDADES;
  // Las aulas agregadas fuera de la muestra no son cadenas del sorteo: van en su propio
  // panel y al final de la tabla (aulas/fueraDeMuestra.ts).
  const unidades = useMemo(() => todas.filter((u) => !esFueraDeMuestra(u)), [todas]);
  const fuera = useMemo(() => todas.filter(esFueraDeMuestra), [todas]);
  // **La lista primaria son las TITULARES.** Antes eran 700 filas —193 titulares
  // y 507 reservas al mismo nivel—, que es tanto como decir que hay 700 aulas
  // que atender. No las hay: hay 193, y las reservas son contingencias que
  // pueden no usarse nunca. Se paginan cadenas, no unidades, así que una cadena
  // no se parte entre dos páginas.
  const operativo = useMemo(
    () => agruparEnCadenas(unidades, (unit) => ({
      rol: unit.role,
      secuencia: unit.dimensions?.operational_sequence,
      orden: unit.dimensions?.replacement_order,
      codigo: typeof unit.dimensions?.legacy_ref === "string" ? unit.dimensions.legacy_ref : "",
      reemplazaA: typeof unit.dimensions?.replacement_for === "string"
        ? unit.dimensions.replacement_for : "",
      // El `replacement_for` de un plan venido del libro apunta al NOMBRE del
      // aula, no a su código operativo.
      alias: unit.label,
    })),
    [unidades],
  );
  const forma = useMemo(() => formaDesdeCadenas(operativo), [operativo]);
  const conDocente = useMemo(() => planTraeDocente(todas), [todas]);
  // Qué cadenas están desplegadas. Colapsadas por defecto: la reserva importa
  // el día que su titular se cae, no antes.
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set());

  const seed = async () => {
    setSeeding(true);
    setError("");
    try {
      onState(await apiRecopiladoresSeed());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo sembrar el plan.");
    } finally {
      setSeeding(false);
    }
  };

  if (!plan) {
    const seedAvailable = payload?.seed_available === true;
    // Con semilla, la acción que resuelve el vacío está aquí mismo: sembrarla.
    // Sin ella, la acción lleva al módulo de donde sale la selección.
    // Revisión con ojo de usuario (1 nov 2026): «conserva una selección compatible» y «Adaptar
    // fuente disponible» no decían que era el sorteo recién hecho ni qué pasaba al pulsar.
    return (
      <VacioSinPlanCard
        vacio={vacioSinPlan("unidades", origen)}
        icono={<DatabaseZap size={18} />}
        onIr={onIr}
        descripcion={seedAvailable
          ? "Ya hay una selección de cursos-horario lista: al sembrarla, sus aulas y reservas entran al plan."
          : undefined}
        accionPropia={seedAvailable ? {
          label: "Sembrar las unidades",
          icono: <DatabaseZap size={14} />,
          ocupado: seeding,
          onSelect: () => { void seed(); },
        } : undefined}
      >
        {error ? <p className="rec-inline-error" role="alert">{error}</p> : null}
        <div className="rec-fm-sin-plan">
          <AulasFueraDeMuestraPanel payload={payload} aulas={SIN_UNIDADES} onState={onState} />
        </div>
      </VacioSinPlanCard>
    );
  }

  const pagination = paginatePlanUnits(operativo.cadenas, requestedPage);
  const alternar = (id: string) => setAbiertas((previas) => {
    const siguiente = new Set(previas);
    if (siguiente.has(id)) siguiente.delete(id); else siguiente.add(id);
    return siguiente;
  });

  return (
    <div className="rec-plan-layout">
      {/* Los dos paneles de contexto van en una columna propia: el layout es de
          dos columnas y un tercer hijo suelto caeria bajo el resumen empujando
          la tabla a la fila siguiente. */}
      <div className="rec-plan-aside">
      <Panel
        className="rec-summary-card"
        eyebrow="Resumen del plan"
        title={
          // Los cursos-horario que hay que visitar, no el total de unidades. Con
          // 193 titulares y 507 reservas, «700 unidades» dice que hay 700 aulas
          // que atender; el resto son contingencias y el banco, capacidad.
          <><ClipboardList size={18} aria-hidden /> {formatoConteo(operativo.cadenas.length)} cursos-horario</>
        }
      >
        {/* **La forma del operativo, antes que sus metadatos.**
            «Tipo: Cursos-horario» estaba repetido en la barra del módulo dos
            centímetros más arriba, «Método» era el nombre del adaptador y
            «Revisión» un contador. Ninguno contesta la pregunta con la que se
            abre esta pantalla: si se me cae un aula, ¿tengo con qué? */}
        <div className="rec-forma">
          <div>
            <strong>{forma.reservas.toLocaleString("es-PE")}</strong>
            <span>reservas encadenadas</span>
          </div>
          <div>
            <strong>{forma.banco.toLocaleString("es-PE")}</strong>
            <span>en banco</span>
          </div>
        </div>
        <p className="rec-forma-lectura">
          {forma.titulares === 0 && fuera.length
            ? "La campaña sólo tiene aulas fuera de la muestra."
            : lecturaDelRespaldo(forma)}
        </p>
        <dl>
          {/* Decía sólo «calc-muestra», que es el módulo y nunca cambia. El
              plan guarda ADEMÁS de qué corrida salió (`source_ref.run_id`) y ese
              dato no se pintaba en ninguna parte. Medido en HSVG2026 el
              2026-08-22: el plan venía de la corrida del 1 de agosto y la
              selección vigente era del 21 — veinte días y otra nomenclatura de
              código («AULA 1» contra «CH 1»)—, y la pantalla decía «Origen:
              calc-muestra» tan tranquila. */}
          <div>
            <dt>Origen</dt>
            <dd>
              {nombreDelModulo(plan.source_ref.module)}
              {fechaDeCorrida(plan.source_ref.run_id) ? (
                <>, selección aleatoria del <b>{fechaDeCorrida(plan.source_ref.run_id)}</b></>
              ) : null}
            </dd>
          </div>
        </dl>
        {desfase ? (
          // Una línea: el aviso detallado, las diferencias y la acción están en
          // Origen. Repetirlos aquí era dar dos sitios para la misma decisión.
          <p className="rec-plan-desfase">
            {desfase.texto}{" "}
            <Link to={desfase.enlace.to}>{desfase.enlace.label}</Link>
          </p>
        ) : !leyendoOrigen && planVigente(payload?.source_vigente, cargaOrigen.origen) ? (
          <p className="rec-plan-vigente" role="status">Coincide con la selección vigente.</p>
        ) : null}
      </Panel>
      {/* Con qué facultades se reparte el operativo. Va bajo el resumen y sobre
          la tabla porque es la pregunta con la que se abre esta pantalla: no
          «cuántas aulas hay» sino «de quién son». */}
      <ComposicionPorFacultad unidades={unidades} />
      </div>
      <Panel
        className="rec-data-card"
        eyebrow="Plan congelado"
        title="Unidades que entran a recolección"
        actions={(
          // Pasada de elegancia: los cursos-horario y el banco ya los dice el resumen de al lado, y el
          // rango, la paginación del pie. Aquí queda sólo lo que la tabla no dice: con qué instrumento
          // se congeló, en la letra del sistema.
          <p className="rec-plan-data-meta" title={plan.instrument_ref.sha256}>
            {instrumentRevisionLabel(plan.instrument_ref.revision_id)}
          </p>
        )}
      >
        {plan.units.length ? (
          <>
            <TableScroll data-qa-geometry-capacity="owned">
              <table className={`rec-plan-tabla${conDocente ? "" : " rec-plan-tabla--sin-docente"}`}>
                <thead><tr>
                  <th><Termino>Curso-horario</Termino></th>
                  <th>Curso</th>
                  {conDocente ? <th>Docente</th> : null}
                  <th className="rec-plan-num">Elegibles</th>
                  <th><Termino>Reservas</Termino></th>
                </tr></thead>
                <tbody>
                  {pagination.items.flatMap((cadena) => {
                    const unit = cadena.titular;
                    if (!unit) return [];
                    const abierta = abiertas.has(unit.unit_id);
                    return [
                    <tr key={unit.unit_id}>
                      {/* El código operativo manda y el nombre del aula queda
                          de apoyo. El `unit_id` sale de la vista: es un hash
                          para juntar registros, no algo que nadie diga en voz
                          alta. Sigue siendo la `key` de la fila. */}
                      <td>
                        <strong>{codigoOperativoDe(unit) || unit.label}</strong>
                        <small>{codigoOperativoDe(unit) ? unit.label : unit.unit_id}</small>
                      </td>
                      {/* Lo que un agendador necesita para levantar el
                          teléfono: qué curso es y con quién se habla. Estaban
                          en el plan desde siempre —193 de 193 unidades traen
                          docente— y la tabla no los leía. */}
                      <td className="rec-plan-curso">
                        <strong>{capitalizarDelMarco(texto(unit.dimensions?.course_name))|| "—"}</strong>
                        <small>{nombreCortoDeFacultad(texto(unit.dimensions?.faculty))}</small>
                      </td>
                      {conDocente ? (
                        <td className="rec-plan-docente" title={texto(unit.dimensions?.teacher)}>
                          {capitalizarDelMarco(texto(unit.dimensions?.teacher)) || <span className="rec-plan-sin-reservas">sin docente</span>}
                        </td>
                      ) : null}
                      <td className="rec-plan-num">{elegibles(unit)}</td>
                      {/* El plan B, contado y no desplegado: «3 reservas» ocupa
                          una celda donde tres filas ocupaban tres renglones de
                          trabajo que probablemente no se haga. */}
                      <td>
                        {cadena.reservas.length ? (
                          <button
                            type="button"
                            className="rec-plan-cadena-toggle"
                            aria-expanded={abierta}
                            onClick={() => alternar(unit.unit_id)}
                          >
                            {cadena.reservas.length}{" "}
                            {cadena.reservas.length === 1 ? "reserva" : "reservas"}
                          </button>
                        ) : <span className="rec-plan-sin-reservas">sin reservas</span>}
                      </td>
                    </tr>,
                    ...(abierta ? cadena.reservas.map((reserva) => (
                      <tr key={reserva.unit_id} className="rec-plan-reserva">
                        <td>
                          <strong>{codigoOperativoDe(reserva) || reserva.label}</strong>
                          <small>{codigoOperativoDe(reserva) ? reserva.label : reserva.unit_id}</small>
                        </td>
                        <td className="rec-plan-curso">
                          <strong>{capitalizarDelMarco(texto(reserva.dimensions?.course_name)) || "—"}</strong>
                          <small>{unitRoleLabel(reserva, unit)}</small>
                        </td>
                        {conDocente ? (
                          <td className="rec-plan-docente" title={texto(reserva.dimensions?.teacher)}>
                            {capitalizarDelMarco(texto(reserva.dimensions?.teacher))}
                          </td>
                        ) : null}
                        <td className="rec-plan-num">{elegibles(reserva)}</td>
                        <td />
                      </tr>
                    )) : []),
                    ];
                  })}
                  {/* Lo que no cuelga de ninguna cadena se enseña igual: una
                      reserva cuyo titular no está en el plan, o un rol que el
                      motor todavía no traduce. Perder una fila en silencio es
                      peor que enseñarla sin sitio — y sólo salen en la última
                      página, para no partirlas entre dos. */}
                  {pagination.end >= operativo.cadenas.length
                    ? operativo.huerfanas.map((unit) => (
                      <tr key={unit.unit_id} className="rec-plan-huerfana">
                        <td>
                          <strong>{codigoOperativoDe(unit) || unit.label}</strong>
                          <small>{codigoOperativoDe(unit) ? unit.label : unit.unit_id}</small>
                        </td>
                        <td className="rec-plan-curso">
                          <strong>{capitalizarDelMarco(texto(unit.dimensions?.course_name)) || "—"}</strong>
                          <small>{unitRoleLabel(unit)}</small>
                        </td>
                        {conDocente ? (
                          <td className="rec-plan-docente" title={texto(unit.dimensions?.teacher)}>
                            {capitalizarDelMarco(texto(unit.dimensions?.teacher))}
                          </td>
                        ) : null}
                        <td className="rec-plan-num">{elegibles(unit)}</td>
                        <td><span className="rec-plan-sin-reservas">sin titular en el plan</span></td>
                      </tr>
                    ))
                    : null}
                  {pagination.end >= operativo.cadenas.length && fuera.length ? (
                    <tr className="rec-plan-fuera-cabeza">
                      <td colSpan={conDocente ? 5 : 4}>Fuera de la muestra ({formatoConteo(fuera.length)})</td>
                    </tr>
                  ) : null}
                  {pagination.end >= operativo.cadenas.length
                    ? fuera.map((unit) => (
                      <tr key={unit.unit_id} className="rec-plan-fuera">
                        <td>
                          <strong>{codigoOperativoDe(unit) || unit.label}</strong>
                          <small>{texto(unit.dimensions?.cycle) ? `Ciclo ${texto(unit.dimensions?.cycle)}` : "Agregada a mano"}</small>
                        </td>
                        <td className="rec-plan-curso">
                          <strong>{capitalizarDelMarco(texto(unit.dimensions?.course_name)) || "—"}</strong>
                          <small>{nombreCortoDeFacultad(texto(unit.dimensions?.faculty))}</small>
                        </td>
                        {conDocente ? (
                          <td className="rec-plan-docente" title={texto(unit.dimensions?.teacher)}>
                            {capitalizarDelMarco(texto(unit.dimensions?.teacher))}
                          </td>
                        ) : null}
                        <td className="rec-plan-num">{elegibles(unit)}</td>
                        <td><span className="rec-plan-sin-reservas">fuera de la muestra</span></td>
                      </tr>
                    ))
                    : null}
                </tbody>
              </table>
            </TableScroll>
            {/* Una sola página no se pagina: «Página 1 de 1» con dos botones apagados es ruido. */}
            {pagination.totalPages > 1 ? <nav className="rec-plan-pagination" aria-label="Páginas del plan">
              <span aria-live="polite">Página {pagination.page + 1} de {pagination.totalPages}</span>
              <div>
                <PulsoButton
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page === 0}
                  onClick={() => setRequestedPage(pagination.page - 1)}
                >
                  <ChevronLeft size={14} aria-hidden />
                  Anterior
                </PulsoButton>
                <PulsoButton
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages - 1}
                  onClick={() => setRequestedPage(pagination.page + 1)}
                >
                  Siguiente
                  <ChevronRight size={14} aria-hidden />
                </PulsoButton>
              </div>
            </nav> : null}
          </>
        ) : (
          <EstadoVacio
            icono={<ClipboardList size={16} aria-hidden />}
            titulo="La selección no contiene unidades"
            descripcion="El plan es válido; las unidades se deciden en el módulo de origen."
          />
        )}
      </Panel>
    </div>
  );
}
