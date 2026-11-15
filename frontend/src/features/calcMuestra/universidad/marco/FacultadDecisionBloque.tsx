/**
 * Bloque de UNA facultad de la vista integrada facultad-primaria de
 * «Cursos-horario: criterios + radiografía» (reunión §4). Acordeón: colapsado
 * resume (elegibles, CH elegibles, mediana, estado de la decisión); expandido
 * muestra —EN ESTE ORDEN— la radiografía de la facultad (información) y, debajo,
 * la decisión de los criterios de curso-horario para ESA facultad (información →
 * decisión, no "todos los criterios y después toda la radiografía").
 *
 * Presentacional: reusa los modelos puros (tipoSesionModel, minElegiblesModel,
 * facultadDecisionModel) y los controles por-facultad existentes
 * (FacultadCategoriaToggles). La edición compila a `exceptions[excKey]` (op
 * "replace") y `minEligible.byFaculty[minKey]`; nada cambia el marco hasta
 * recalcular (la barra global de la pestaña).
 */
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Lightbulb } from "lucide-react";
import type { CalcMuestraCriteriosCascada } from "../../../../api/calcMuestraCriteriosI18b";
import type {
  CalcMuestraAulasCriteriosRadiografia,
  CalcMuestraAulasExploracion,
  CalcMuestraAulasExploracionFacultad,
  CriterioSeleccion,
  CriterioVariable,
  CriteriosSeleccionMarco,
  MonitoreoRow,
} from "../../../../api/client";
import { rangosFacultad, seleccionVariable } from "../../dominio";
import { aulasSupervivientesFacultad } from "../../dominio/criteriosImpacto";
import { fmtInt } from "../../sharedCore";
import { ELEGIBLES_POR_AULA_ID } from "../../dominio";
import { ControlRango } from "../criterios/ControlRango";
import { ControlUmbral } from "../criterios/ControlUmbral";
import { FacultadCategoriaToggles } from "../criterios/FacultadCategoriaToggles";
import { evidenciaPorCategoria } from "../criterios/evidenciaPorCategoria";
import { tasaAsistencia } from "../criterios/minElegiblesModel";
import { Switch } from "../../../../components/Switch";
import { filasPorFacultad, SESSION_TYPE_VARIABLE_ID } from "../criterios/tipoSesionModel";
import { minimoFacultad, minimoSugerido, presentesEsperados } from "../criterios/minElegiblesModel";
import {
  ORDEN_PLEGADO_INICIAL,
  PlegadoContexto,
  siguienteOrden,
  usarPlegado,
  type OrdenPlegado,
} from "../criterios/usarPlegado";
import { AulasFinalesCard } from "./AulasFinalesCard";
import { FacultadRadiografiaCard } from "./FacultadRadiografiaCard";
import {
  CriterioFacultadRadiografia,
  type CriterioFacultadEvidence,
} from "./CriterioFacultadRadiografia";
import type { CriterioRadiografiaCard } from "./criteriosRadiografiaModel";
import { resumenDecisionFacultad, type FacultadBloque } from "./facultadDecisionModel";
import { ordenarPorEmbudo } from "./ordenEmbudo";
import type { PasoFacultad } from "./embudoCursosHorarioModel";
import { CierreDelRecorrido, LleganAlCriterio, PasoSinTarjeta } from "./RecorridoFacultad";

/**
 * G41 · Lo que el motor sabe del criterio que se está decidiendo: cuántos
 * cursos-horario de cada categoría llegan hasta él, y si esas categorías son
 * excluyentes entre sí.
 *
 * Van juntos a propósito. Las cifras se enseñan siempre —la primera versión las
 * ocultaba cuando no sumaban, y eso vació la tarjeta de «Tipo de docente»— pero
 * sólo se pueden leer como un reparto del total cuando `particionan`; si no, un
 * mismo curso-horario cuenta en dos categorías y la superficie tiene que
 * decirlo en vez de dejar que el lector sume a ojo.
 */
export type RepartoCriterio = {
  llegan: Map<string, number>;
  particionan: boolean;
};

/** Parseo de un input numérico opcional: vacío → null; inválido → null. */
function parseEntero(raw: string): number | null {
  if (!raw.trim()) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(1, Math.round(n)) : null;
}

/** Control por-facultad de UN criterio de set (session/condition/teacher). */
function CriterioFacultadCard({
  variable,
  seleccion,
  excKey,
  facLabel,
  fac,
  exploracion,
  criteriosRadiografia,
  radiografiaCard,
  criterioEvidence,
  reparto,
  onSel,
  confirmador,
}: {
  variable: CriterioVariable;
  seleccion: CriteriosSeleccionMarco;
  excKey: string;
  facLabel: string;
  /** G41 · Cuántos CH de cada categoría llegan a ESTE criterio (motor). */
  reparto?: RepartoCriterio | null;
  /** Radiografía de la facultad (para el detalle por tipo junto al criterio). */
  fac: CalcMuestraAulasExploracionFacultad;
  exploracion: CalcMuestraAulasExploracion | null;
  criteriosRadiografia: CalcMuestraAulasCriteriosRadiografia | null;
  radiografiaCard: CriterioRadiografiaCard | null;
  criterioEvidence: CriterioFacultadEvidence | null;
  onSel: (next: CriterioSeleccion) => void;
  /** G10 · El confirmador de ESTE criterio. Va dentro de la tarjeta que se
      edita: confirmar es parte de decidir, no un trámite en otra zona. */
  confirmador?: ReactNode;
}) {
  const sel = seleccionVariable(seleccion, variable.id);
  const fila = filasPorFacultad({
    variable,
    sel,
    facultades: [{ key: excKey, label: facLabel }],
    exploracion,
  })[0];
  const propia = fila?.decision === "propia";
  // Colapsado por defecto cuando no hay decisión propia (el caso común): la
  // columna queda escaneable y solo se abre lo que se está decidiendo. Una
  // decisión propia arranca abierta para que el override quede a la vista.
  // F42 · Con una facultad a la vez el acordeón por criterio sobra: cada
  // criterio abre a ~954 px y plegarlos dejaba ocho cabeceras de 50 px que
  // esconden el switch junto a su gráfico —y son una sola pieza, no dos—.
  // Medido: ocho criterios cerrados por facultad.
  const [abierto, setAbierto] = usarPlegado(true);
  // Criterios con radiografía propia arriba (tabla de tipos o barra apilada de
  // condición): el toggle no repite la mini-barra de proporción —evita el %
  // doble e inconsistente entre la radiografía y el toggle— y un rótulo separa
  // la info (arriba) de la selección (abajo).
  const tieneRadiografia = Boolean(radiografiaCard && criterioEvidence) ||
    variable.id === SESSION_TYPE_VARIABLE_ID || variable.id === "condicion_curso";
  if (!fila) return null;
  return (
    <section
      className="cmv2-chfp-crit"
      data-qa-geometry-member
      data-decision={fila.decision}
      data-open={abierto || undefined}
      data-collapsible={!abierto || undefined}
      onClick={abierto ? undefined : () => setAbierto(true)}
    >
      <button
        type="button"
        className="cmv2-chfp-crit-head"
        aria-expanded={abierto}
        onClick={(e) => {
          e.stopPropagation();
          setAbierto((v) => !v);
        }}
      >
        <span className="cmv2-chfp-crit-head-label">
          <span className="cmv2-chfp-crit-chevron" aria-hidden="true">
            {abierto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <strong>{variable.label}</strong>
        </span>
        {/* F114 · Decía «Sin restricción». Gonzalo: «no sé a qué te refieres con
            sin restricción». Nombraba la ausencia de algo en vez de lo que pasa
            con el marco — y lo que pasa es que entran todas las categorías. */}
        <span className="cmv2-chfp-crit-state" data-decision={fila.decision}>
          {propia ? "Criterio propio" : "Entran todas"}
        </span>
      </button>
      {abierto ? (
        <>
          {/* F98 · El bloque compacto de radiografía sale de aquí.
              Mostraba las mismas categorías que los conmutadores de abajo —cada
              etiqueta aparecía dos veces en el mismo criterio— con 482 nodos
              frente a 86. Gonzalo lo señaló tres veces: «los criterios con
              switcher de selección tienen que ser uno con los gráficos, son un
              todo», y el ADR 0057 lo fija: la categoría es la unidad y todo lo
              necesario para decidirla vive en su contenedor.
              No se retiró hasta que la tarjeta trajo **todo** lo que este bloque
              aportaba: matrículas y CH con dato (F95), la leyenda de las marcas
              (F96) y el contraste contra el total (F97). El inventario está en
              el doc del loop. */}
          {/* G41 · Retirada la radiografía de tipo de sesión que iba encima de
              los conmutadores. Gonzalo: «¿por qué tenemos estas tarjetas si ya
              abajo está la información radiográfica, no se repite?».

              Se repetía: la tarjeta de arriba decía N CH total, llegan hasta
              aquí, medias y cuantiles de cada categoría, y la tarjeta de cada
              conmutador dice lo mismo —con su distribución dibujada y el efecto
              de quitarla— a un dedo de distancia. Es el mismo defecto que F98
              reparó en este criterio con el bloque compacto: cada etiqueta
              aparecía dos veces dentro del mismo criterio.

              Lo único que la de arriba tenía y la de abajo no eran las
              matrículas elegibles, y F111 ya había decidido que esa cifra no
              decide nada junto a «alumnos elegibles». La condición del curso
              pierde aquí su barra apilada por la misma razón.

              El componente sigue vivo y en uso en el explorador de aulas, que
              es donde su lectura no compite con ninguna decisión. */}
          {tieneRadiografia ? (
            <p className="cmv2-chfp-selecciona-nota">
              Marca {variable.id === "condicion_curso" ? "las condiciones" : "los tipos"} que entran al
              marco de esta facultad:
            </p>
          ) : null}
          <FacultadCategoriaToggles
            fila={fila}
            variable={variable}
            sel={sel}
            onSel={onSel}
            ariaLabel={`${variable.label} en ${facLabel}`}
            sinBarra={tieneRadiografia}
            evidencia={evidenciaPorCategoria(
              radiografiaCard, excKey, tasaAsistencia(seleccion), reparto?.llegan,
            )}
            solapan={reparto ? !reparto.particionan : false}
          />
        </>
      ) : null}
      {confirmador}
    </section>
  );
}

/** Control por-facultad del nivel/ciclo del curso (rango). */
function NivelFacultadCard({
  variable,
  seleccion,
  facKey,
  facLabel,
  fac,
  radiografiaCard,
  criterioEvidence,
  onRango,
  confirmadorDe,
}: {
  variable: CriterioVariable;
  seleccion: CriteriosSeleccionMarco;
  facKey: string;
  facLabel: string;
  /** Radiografía de la facultad (distribución por nivel, junto al criterio). */
  fac: CalcMuestraAulasExploracionFacultad;
  radiografiaCard: CriterioRadiografiaCard | null;
  criterioEvidence: CriterioFacultadEvidence | null;
  onRango: (facultad: string, rangos: Array<[number, number]>) => void;
  /*
   * G10 · El confirmador de ESTE criterio, dentro de la tarjeta que se edita.
   *
   * G35 · Recibe la **función**, no el nodo ya resuelto. Como nodo, el montaje
   * le pasaba `confirmadorDe(variable.id)` de la tarjeta *vecina*
   * (`condicion_curso`): mover una manija marcaba pendiente el rango, la
   * tarjeta preguntaba por otro criterio y no aparecía confirmador alguno —el
   * cambio se quedaba sin confirmar y la cascada nunca lo veía. Pidiendo su
   * propio criterio, el error deja de ser expresable.
   */
  confirmadorDe?: (criterioId: string) => ReactNode;
  /**
   * G39 · Cuántos cursos-horario llegan a cada criterio en ESTA facultad.
   * Sale del `before_ch` de la cascada del motor, no de una resta local.
   */
  lleganDe?: (criterioId: string) => { llegan: number; universo: number } | null;
}) {
  const confirmador = confirmadorDe?.(variable.id);
  const valores = (variable.values ?? []).slice().sort((a, b) => a - b);
  const min = valores.length ? valores[0] : 0;
  const max = valores.length ? valores[valores.length - 1] : 0;
  const rangos = rangosFacultad(seleccion, facKey);
  const activo = rangos.length > 0;
  const [abierto, setAbierto] = usarPlegado(true);
  const desde = activo ? rangos[0][0] : min;
  const hasta = activo ? rangos[0][1] : max;
  return (
    <section
      className="cmv2-chfp-crit"
      data-qa-geometry-member
      data-decision={activo ? "propia" : "hereda"}
      data-open={abierto || undefined}
      data-collapsible={!abierto || undefined}
      onClick={abierto ? undefined : () => setAbierto(true)}
    >
      <button
        type="button"
        className="cmv2-chfp-crit-head"
        aria-expanded={abierto}
        onClick={(e) => {
          e.stopPropagation();
          setAbierto((v) => !v);
        }}
      >
        <span className="cmv2-chfp-crit-head-label">
          <span className="cmv2-chfp-crit-chevron" aria-hidden="true">
            {abierto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <strong>{variable.label}</strong>
        </span>
        <span className="cmv2-chfp-crit-state" data-decision={activo ? "propia" : "hereda"}>
          {activo ? `Niveles ${desde}–${hasta}` : "Todos los niveles"}
        </span>
      </button>
      {abierto ? (
        <div className="cmv2-chfp-min">
          {radiografiaCard && criterioEvidence ? (
            <CriterioFacultadRadiografia
              card={radiografiaCard}
              facultyKey={facKey}
              facultyLabel={facLabel}
              evidence={criterioEvidence}
            />
          ) : (
            <FacultadRadiografiaCard fac={fac} modo="niveles" />
          )}
          <label className="cmv2-chfp-nivel-toggle">
            <Switch
              className="cmv2-crit-switch"
              checked={activo}
              ariaLabel={`Limitar el nivel del curso en ${facLabel}`}
              onToggle={() => onRango(facKey, activo ? [] : [[desde, hasta]])}
            />
            <span>Limitar a un tramo de niveles (sin esto, la facultad admite todos)</span>
          </label>
          {/* G35 · Dos manijas y la banda entre ellas, alineadas con el eje.
              Decisión de Gonzalo: «el rango con dos manijas».

              Sustituye a dos `<select>` que en este proyecto desplegaban **852
              opciones cada uno** —el criterio está mapeado al código de curso,
              no al nivel—, volcando la lista entera en la página. Lo que se
              elige es un tramo, y la banda lo dice sin explicarlo.

              (Este cambio se hizo una vez en G17 y **se perdió** al restaurar
              este archivo para salir de un empalme roto. Revertir un fichero
              para escapar de un error se lleva por delante lo que ya estaba
              bien en él.) */}
          {activo && valores.length ? (
            <div className="cmv2-crit-range-inputs" data-active="true">
              <ControlRango
                alineadoConEje
                desde={desde}
                hasta={hasta}
                min={valores[0]}
                max={valores[valores.length - 1]}
                etiqueta={`Niveles admitidos en ${facLabel}`}
                onCambio={({ desde: d, hasta: h }) => onRango(facKey, [[d, h]])}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {confirmador}
    </section>
  );
}

/** Control por-facultad del mínimo de elegibles (criterio 7). */
function MinFacultadCard({
  seleccion,
  minKey,
  fac,
  umbralGeneral,
  tasa,
  radiografiaCard,
  criterioEvidence,
  onMinimoFacultad,
  confirmador,
}: {
  seleccion: CriteriosSeleccionMarco;
  minKey: string;
  fac: CalcMuestraAulasExploracionFacultad;
  umbralGeneral: number;
  tasa: number | null;
  radiografiaCard: CriterioRadiografiaCard | null;
  criterioEvidence: CriterioFacultadEvidence | null;
  onMinimoFacultad: (minKey: string, valor: number | null) => void;
  /** G10 · El confirmador de ESTE criterio. Va dentro de la tarjeta que se
      edita: confirmar es parte de decidir, no un trámite en otra zona. */
  confirmador?: ReactNode;
}) {
  const propio = minimoFacultad(seleccion, minKey);
  const [abierto, setAbierto] = usarPlegado(true);
  const base = propio ?? umbralGeneral;
  /*
   * G16 · Tope del nivelador, del dato y no de una constante.
   *
   * Un rango fijo —0 a 100— deja media barra en una zona donde no hay nada que
   * decidir en las facultades pequeñas, y se queda corto en las grandes. La
   * mediana de la facultad da la referencia; se toma el doble, acotado abajo
   * para que el deslizador siempre tenga recorrido útil.
   */
  const topeNivelador = Math.max(
    20,
    Math.ceil(((fac.est_aula_mediana ?? fac.est_aula_media ?? umbralGeneral) || 10) * 2),
  );
  const sugerido = minimoSugerido(base, tasa);
  const presentes = presentesEsperados(base, tasa);
  return (
    <section
      className="cmv2-chfp-crit"
      data-qa-geometry-member
      data-decision={propio != null ? "propia" : "hereda"}
      data-open={abierto || undefined}
      data-collapsible={!abierto || undefined}
      onClick={abierto ? undefined : () => setAbierto(true)}
    >
      <button
        type="button"
        className="cmv2-chfp-crit-head"
        aria-expanded={abierto}
        onClick={(e) => {
          e.stopPropagation();
          setAbierto((v) => !v);
        }}
      >
        <span className="cmv2-chfp-crit-head-label">
          <span className="cmv2-chfp-crit-chevron" aria-hidden="true">
            {abierto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          {/* G29 · Gonzalo: «el criterio debe ser Mínimo de alumnos elegibles,
              y como ya conversamos, es el primer criterio con su tarjeta
              estándar». Había dos cosas con nombre de mínimo —«Matriculados /
              población» y ésta— y sólo una decide: la de alumnos elegibles. */}
          <strong>Mínimo de alumnos elegibles</strong>
        </span>
        <span className="cmv2-chfp-crit-state" data-decision={propio != null ? "propia" : "hereda"}>
          {propio != null ? `Propio: ≥ ${fmtInt(propio)}` : `Por defecto: ≥ ${fmtInt(umbralGeneral)}`}
        </span>
      </button>
      {abierto ? (
        <>
          {radiografiaCard && criterioEvidence ? (
            <CriterioFacultadRadiografia
              card={radiografiaCard}
              facultyKey={minKey}
              facultyLabel={fac.facultad}
              evidence={criterioEvidence}
            />
          ) : null}
          <div className="cmv2-chfp-min">
            {/* G16 · El nivelador, en el hueco que estaba bajo el conmutador.
                Gonzalo: «en Ingeniería quiero establecer un mínimo y ser capaz
                de modificarlo: quizás 15, quizás 20».

                El deslizador sirve para BUSCAR —recorrerlo con la distribución
                al lado enseña qué recorta cada posición— y el campo para FIJAR.
                Su tope sale del P90 de la facultad, no de una constante: un
                rango que llega al doble del máximo observado deja la mitad del
                recorrido en una zona donde no hay nada que decidir. */}
            <ControlUmbral
              alineadoConEje
              valor={propio ?? umbralGeneral}
              min={1}
              max={topeNivelador}
              etiqueta="Mínimo propio de la facultad"
              descripcion={
                propio == null
                  ? `Sin mínimo propio usa el general (${fmtInt(umbralGeneral)}).`
                  : undefined
              }
              onCambio={(v) => onMinimoFacultad(minKey, v)}
            />
            {propio != null ? (
              <button
                type="button"
                className="cmv2-crit-tsf-heredar"
                onClick={() => onMinimoFacultad(minKey, null)}
              >
                Quitar el mínimo propio
              </button>
            ) : null}
          </div>
          {/* Ronda 3 · Aquí iba "Elegibles por curso-horario aquí: mediana X"
              cuando faltaba la radiografía. Esa mediana es de la exploración,
              que agrupa por la facultad del aula, y el embudo va por la del
              curso: se lee en Alumnos por CH. */}
          {tasa != null && sugerido != null ? (
            <p className="cmv2-chfp-min-sug" role="note">
              <Lightbulb size={13} aria-hidden="true" />
              Con asistencia del {Math.round(tasa * 100)} %, un mínimo de {fmtInt(base)} encuentra ~
              {fmtInt(presentes ?? 0)} presentes; para encontrar {fmtInt(base)} matriculados hay que exigir{" "}
              <strong>{fmtInt(sugerido)}</strong>. La sugerencia no se aplica sola.
              {sugerido !== base ? (
                <button
                  type="button"
                  className="cmv2-crit-sug-btn"
                  onClick={() => onMinimoFacultad(minKey, sugerido)}
                >
                  Usar sugerido ({fmtInt(sugerido)})
                </button>
              ) : null}
            </p>
          ) : null}
        </>
      ) : null}
      {confirmador}
    </section>
  );
}

/** Evidencia local de un criterio cuyo control, por contrato, sigue siendo
 * transversal. No repite ni simula un override por facultad: nombra dónde se
 * decide y mantiene la radiografía de ESTA facultad junto al criterio. */
function CriterioTransversalFacultadCard({
  card,
  facKey,
  facLabel,
  criterioEvidence,
  confirmador,
}: {
  card: CriterioRadiografiaCard;
  facKey: string;
  facLabel: string;
  criterioEvidence: CriterioFacultadEvidence;
  /** G10 · El confirmador de ESTE criterio. Va dentro de la tarjeta que se
      edita: confirmar es parte de decidir, no un trámite en otra zona. */
  confirmador?: ReactNode;
}) {
  const [abierto, setAbierto] = usarPlegado(true);
  return (
    <section
      className="cmv2-chfp-crit"
      data-qa-geometry-member
      data-decision="transversal"
      data-open={abierto || undefined}
      data-collapsible={!abierto || undefined}
      onClick={abierto ? undefined : () => setAbierto(true)}
    >
      <button
        type="button"
        className="cmv2-chfp-crit-head"
        aria-expanded={abierto}
        onClick={(event) => {
          event.stopPropagation();
          setAbierto((value) => !value);
        }}
      >
        <span className="cmv2-chfp-crit-head-label">
          <span className="cmv2-chfp-crit-chevron" aria-hidden="true">
            {abierto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <strong>{card.label}</strong>
        </span>
        <span className="cmv2-chfp-crit-state">Regla común</span>
      </button>
      {abierto ? (
        <>
          <CriterioFacultadRadiografia
            card={card}
            facultyKey={facKey}
            facultyLabel={facLabel}
            evidence={criterioEvidence}
          />
          <p className="cmv2-chfp-transversal-note">
            La evidencia es de {facLabel}; esta regla no admite un override por facultad en el contrato vigente.{" "}
            <a href="#cmv2-chfp-global-adjustments">Ajustar la regla común</a>
          </p>
        </>
      ) : null}
      {confirmador}
    </section>
  );
}

export function FacultadDecisionBloque({
  bloque,
  variablesToggle,
  rangeVariable,
  seleccion,
  exploracion,
  criteriosRadiografia,
  criterioCards,
  criterioEvidence,
  aulaFrame,
  umbralGeneral,
  tasa,
  defaultOpen,
  onToggleVariable,
  onRango,
  onMinimoFacultad,
  onToggleAula,
  onReactivarAulas,
  marcoDesactualizado,
  descartadasSet,
  sinPlegado,
  confirmadorDe,
  lleganDe,
  repartoDe,
  cierreDelRecorrido,
  pasos = [],
  cascada = null,
}: {
  bloque: FacultadBloque;
  /** Criterios de set decidibles por facultad (session/condition/teacher). */
  variablesToggle: CriterioVariable[];
  /** Variable de nivel del curso (kind range), decidible por facultad; null si el catálogo no la trae. */
  rangeVariable?: CriterioVariable | null;
  /** Borrador de la selección de criterios. */
  seleccion: CriteriosSeleccionMarco;
  exploracion: CalcMuestraAulasExploracion | null;
  criteriosRadiografia: CalcMuestraAulasCriteriosRadiografia | null;
  criterioCards: ReadonlyMap<string, CriterioRadiografiaCard>;
  criterioEvidence: CriterioFacultadEvidence | null;
  /** Lista individual de CH del último marco (para la selección manual final). */
  aulaFrame: MonitoreoRow[];
  umbralGeneral: number;
  tasa: number | null;
  defaultOpen?: boolean;
  onToggleVariable: (variableId: string, next: CriterioSeleccion) => void;
  onRango: (facultad: string, rangos: Array<[number, number]>) => void;
  onMinimoFacultad: (minKey: string, valor: number | null) => void;
  /** Enciende/apaga un curso-horario puntual (excluida=true lo saca del marco). */
  onToggleAula: (classroomId: string, excluida: boolean) => void;
  /** Reactiva todos los CH apagados de esta facultad (claves en text_key). */
  onReactivarAulas: (clavesTextKey: string[]) => void;
  /** El marco vigente ya no refleja los criterios: la lista final lo declara. */
  marcoDesactualizado?: boolean;
  /** `classroom_id` que el borrador descarta; la lista final deja de listarlos. */
  descartadasSet?: ReadonlySet<string>;
  /** F41 · Se muestra una sola facultad: nada que plegar. */
  sinPlegado?: boolean;
  /** ADR 0057 · Criterio que abre el embudo (matriculados / población). */
  /**
   * G10 · Devuelve el confirmador de un criterio. Una sola prop en vez de
   * repartir `pendientes`, `confirmar` y `descartar` por seis tarjetas: la
   * lógica de confirmación se queda en un sitio.
   */
  confirmadorDe?: (criterioId: string) => ReactNode;
  /** G39 · Cuántos cursos-horario llegan a cada criterio en esta facultad. */
  lleganDe?: (criterioId: string) => { llegan: number; universo: number } | null;
  /** G41 · De los que llegan, cuántos son de cada categoría del criterio. */
  repartoDe?: (criterioId: string) => RepartoCriterio | null;
  /** G39 · Con cuántos se termina, tras el último criterio. */
  cierreDelRecorrido?: { quedan: number; universo: number } | null;
  /**
   * Los pasos de la cascada en esta facultad, desde el primer criterio de
   * curso-horario (embudoCursosHorarioModel.pasosDeFacultad). Fijan el orden
   * de las tarjetas y nombran en su turno los pasos que no tienen tarjeta.
   */
  pasos?: PasoFacultad[];
  /** La cascada viva, para ordenar sin pasos publicados de esta facultad. */
  cascada?: CalcMuestraCriteriosCascada | null;
}) {
  // F41 · Sin plegado, la facultad mostrada se ve entera. El acordeón sólo
  // sobrevive para usos que aún listan varias facultades a la vez.
  const [abierto, setAbierto] = usarPlegado(Boolean(defaultOpen) || Boolean(sinPlegado));
  /*
   * G39 · La orden de plegado que escuchan los criterios de este bloque.
   *
   * Arranca en «abierto» con versión 0 para que su rótulo diga qué hará al
   * pulsarlo —«Plegar todos»— sin haber tocado a nadie: el hook ignora las
   * versiones negativas, así que la versión 0 tampoco fuerza nada hasta que el
   * usuario incrementa.
   */
  const [ordenPlegado, setOrdenPlegado] = useState<OrdenPlegado>(ORDEN_PLEGADO_INICIAL);
  const { fac, facLabel, excKey, minKey } = bloque;
  // Lista final de cursos-horario supervivientes de la facultad (el criterio más
  // granular): sale del aula_frame del build, ya filtrado por facultad.
  const aulasFinales = useMemo(() => aulasSupervivientesFacultad(aulaFrame, facLabel), [aulaFrame, facLabel]);
  const resumen = resumenDecisionFacultad(seleccion, variablesToggle, excKey, minKey);
  const estadoTexto =
    resumen.propias === 0
      ? "Sin ajustes propios"
      : `${resumen.propias} ${resumen.propias === 1 ? "criterio propio" : "criterios propios"}`;

  /*
   * G41 · El titular de la facultad cuenta lo mismo que su embudo.
   *
   * Decía «592 de 849 CH elegibles» mientras el recorrido, dos dedos más abajo,
   * empezaba en 798 y terminaba en 554. No era un error de cálculo sino dos
   * censos distintos: la exploración agrupa por la columna `faculty` del
   * curso-horario y el motor de criterios evalúa por facultad efectiva, así que
   * los compartidos con otra facultad entran en uno y no en el otro.
   *
   * Manda el embudo: es el que ejecuta el marco y el que la pantalla desglosa
   * paso a paso. Sin cascada —un `.pulso` viejo, un marco a medio construir— se
   * cae a la exploración, que es lo que había.
   */
  /*
   * Las tarjetas de esta facultad, por id del criterio. Se montan en el orden
   * del motor: el de los pasos publicados si los hay, si no el de ordenEmbudo.
   * Antes este archivo tenía su propio orden (docente antes que sesión, el tipo
   * de sesión al fondo), distinto del motor y del respaldo de ordenEmbudo.
   */
  const tarjetas = new Map<string, ReactNode>();
  tarjetas.set(ELEGIBLES_POR_AULA_ID, (
    <MinFacultadCard
      confirmador={confirmadorDe?.(ELEGIBLES_POR_AULA_ID)}
      seleccion={seleccion}
      minKey={minKey}
      fac={fac}
      umbralGeneral={umbralGeneral}
      tasa={tasa}
      radiografiaCard={criterioCards.get("minEligible") ?? null}
      criterioEvidence={criterioEvidence}
      onMinimoFacultad={onMinimoFacultad}
    />
  ));
  for (const variable of variablesToggle) {
    tarjetas.set(variable.id, (
      <CriterioFacultadCard
        confirmador={confirmadorDe?.(variable.id)}
        variable={variable}
        seleccion={seleccion}
        excKey={excKey}
        facLabel={facLabel}
        fac={fac}
        exploracion={exploracion}
        criteriosRadiografia={criteriosRadiografia}
        radiografiaCard={criterioCards.get(variable.id) ?? null}
        criterioEvidence={criterioEvidence}
        reparto={repartoDe?.(variable.id) ?? null}
        onSel={(next) => onToggleVariable(variable.id, next)}
      />
    ));
  }
  if (rangeVariable) {
    tarjetas.set(rangeVariable.id, (
      <NivelFacultadCard
        confirmadorDe={confirmadorDe}
        variable={rangeVariable}
        seleccion={seleccion}
        facKey={excKey}
        facLabel={facLabel}
        fac={fac}
        radiografiaCard={criterioCards.get(rangeVariable.id) ?? null}
        criterioEvidence={criterioEvidence}
        onRango={onRango}
      />
    ));
  }
  type ItemRecorrido =
    | { tipo: "tarjeta"; id: string; nodo: ReactNode }
    | { tipo: "paso"; id: string; paso: PasoFacultad };
  const recorrido: ItemRecorrido[] = [];
  const montadas = new Set<string>();
  for (const paso of pasos) {
    const nodo = tarjetas.get(paso.id);
    if (nodo) {
      recorrido.push({ tipo: "tarjeta", id: paso.id, nodo });
      montadas.add(paso.id);
    } else if (paso.quita > 0 || (paso.aplicado && !paso.operativo)) {
      // Un paso apagado y sin tarjeta no cambia nada en esta facultad, y un paso
      // operativo (facultad del curso, exclusiones manuales) solo se nombra si
      // aquí quita algo: repetir lo normal enterraría lo que sí recorta (ADR
      // 0057, patrón 10).
      recorrido.push({ tipo: "paso", id: paso.id, paso });
    }
  }
  // Las tarjetas que la cascada no publica para esta facultad van al final del
  // tramo de tarjetas, en el orden del motor, y siguen siendo decidibles.
  const sinPaso = ordenarPorEmbudo([...tarjetas.keys()].filter((id) => !montadas.has(id)), cascada);
  const ultimaTarjeta = recorrido.reduce((acc, item, i) => (item.tipo === "tarjeta" ? i : acc), -1);
  recorrido.splice(
    ultimaTarjeta + 1,
    0,
    ...sinPaso.map((id): ItemRecorrido => ({ tipo: "tarjeta", id, nodo: tarjetas.get(id) })),
  );

  const chFacultad = cierreDelRecorrido
    ? { elegibles: cierreDelRecorrido.quedan, total: cierreDelRecorrido.universo }
    : null;

  return (
    <article className="cmv2-chfp-bloque" data-open={abierto} data-decidido={resumen.propias > 0 || undefined}>
      {/* F41 · Sin plegado la cabecera es un rótulo, no un control: ofrecer un
          botón que no hace nada es peor que no ofrecerlo. */}
      {sinPlegado ? (
      <div className="cmv2-chfp-bloque-head" data-fijo="true">
        <span className="cmv2-chfp-bloque-title">
          <span className="cmv2-chfp-bloque-nombre">{facLabel}</span>
          {chFacultad ? (
            <span className="cmv2-chfp-bloque-meta">
              {fmtInt(chFacultad.elegibles)} de {fmtInt(chFacultad.total)} CH elegibles
            </span>
          ) : null}
        </span>
        <span className="cmv2-chfp-bloque-estado" data-decidido={resumen.propias > 0 || undefined}>
          {estadoTexto}
        </span>
      </div>
      ) : (
      <button
        type="button"
        className="cmv2-chfp-bloque-head"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        <span className="cmv2-chfp-bloque-chevron" aria-hidden="true">
          {abierto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </span>        <span className="cmv2-chfp-bloque-title">
          <span className="cmv2-chfp-bloque-nombre">{facLabel}</span>
          {chFacultad ? (
            <span className="cmv2-chfp-bloque-meta">
              {fmtInt(chFacultad.elegibles)} de {fmtInt(chFacultad.total)} CH elegibles
            </span>
          ) : null}
        </span>
        <span className="cmv2-chfp-bloque-estado" data-decidido={resumen.propias > 0 || undefined}>
          {estadoTexto}
        </span>
      </button>
      )}

      {abierto ? (
        <div className="cmv2-chfp-bloque-body">
          {/* 2026-11-15 · Sale "Información de la facultad": sus cifras
              (matrículas elegibles, mediana por aula, condición, multi-facultad)
              venían de la exploración, que agrupa por la facultad del aula, y
              el embudo va por la del curso (decisión de Gonzalo). La condición
              se lee en su tarjeta, por facultad del curso; la mediana y las
              matrículas, en Alumnos por CH; los cursos multi-facultad, en
              Particularidades. */}
          <PlegadoContexto.Provider value={ordenPlegado}>
          <div
            className="cmv2-chfp-decision"
            aria-label={`Decisión de criterios para ${facLabel}`}
            data-qa-geometry-group="calc-muestra/decision-ch-facultad"
            data-qa-geometry-contract="intrinsic"
          >
            <span className="cmv2-chfp-section-eyebrow">Decisión para esta facultad</span>
            <div className="cmv2-chfp-decision-barra">
              <p className="cmv2-chfp-decision-hint">
                Los criterios van en el orden en que se aplican. Cada uno admite todo hasta que lo restrinjas para
                esta facultad; nada cambia el marco hasta recalcular.
              </p>
              {/* G39 · Plegar o desplegar todos. Gonzalo: «arriba debe haber un
                  botón para comprimir todos o descomprimir todos de forma
                  elegante».
                  Un solo botón que alterna, y no dos: con dos, uno de los
                  siempre está de más —el estado ya dice cuál toca— y ocupan el
                  doble en una barra que es contexto, no acción principal. */}
              <button
                type="button"
                className="cmv2-chfp-plegar-todos"
                onClick={() => setOrdenPlegado(siguienteOrden)}
              >
                {ordenPlegado.abierto ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}
                {ordenPlegado.abierto ? "Plegar todos" : "Desplegar todos"}
              </button>
            </div>
            {/* G39 · Los bloques comunes también llevan su barra: se montan por
                otra vía (slots) y por eso se quedaron sin ella en la primera
                pasada. Gonzalo: «entre tipo de sesión y composición del curso
                también falta su barra de cuántos CH nos quedan y el porcentaje».
                Se toma el primer paso que cada bloque cubre en el orden del
                embudo — `enrolled_total` abre, `c7` abre la composición. */}
            {/* Un solo orden, el del motor (ordenEmbudo.ts): cada criterio con
                tarjeta en su turno, precedido por lo que le llega; los pasos que
                corren aquí y se deciden en otra sección (composición,
                matriculados, exclusiones manuales) se nombran en su sitio para
                que el recorrido de la facultad cuadre de arriba abajo. */}
            {recorrido.map((item) =>
              item.tipo === "tarjeta" ? (
                <Fragment key={item.id}>
                  <LleganAlCriterio {...(lleganDe?.(item.id) ?? { llegan: null, universo: null })} />
                  {item.nodo}
                </Fragment>
              ) : (
                <PasoSinTarjeta key={item.id} paso={item.paso} />
              ),
            )}
            {/* G39 · El cierre del recorrido y, después, la lista de la
                facultad: lo que queda y, uno por uno, qué es. */}
            <CierreDelRecorrido
              {...(cierreDelRecorrido ?? { quedan: null, universo: null })}
            />
            <AulasFinalesCard
              tasaAsistencia={tasaAsistencia(seleccion)}
              aulas={aulasFinales}
              seleccion={seleccion}
              facLabel={facLabel}
              onToggle={onToggleAula}
              onReactivarTodas={onReactivarAulas}
              marcoDesactualizado={marcoDesactualizado}
              /* Cuántas de las que la lista enseña ya no pasan el borrador. Se
                 compara contra las ACTIVAS: las que el analista apagó a mano ya
                 están descontadas en las dos cifras. */
              descartadas={descartadasSet}
            />
          </div>
          </PlegadoContexto.Provider>
        </div>
      ) : null}
    </article>
  );
}
