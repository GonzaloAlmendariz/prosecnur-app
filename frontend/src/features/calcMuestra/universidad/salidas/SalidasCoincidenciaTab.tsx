/**
 * Pestaña "Coincidencia" (id `salidas-coincidencia`), la primera de Entrega.
 *
 * Gonzalo la pidió acá y no en Marco, textual: «no sé si la información deba ser
 * mostrada en Marco, parece algo más apropiado al cierre en Entrega **para ver
 * si todo coincide**, no sé qué hace en Marco cuando aún ni definimos los
 * criterios de estudiantes o de cursos horarios». Tenía razón y estaba medido:
 * en Marco las fichas salían vacías porque las cuentas por facultad no existen
 * hasta que el motor resuelve los estratos.
 *
 * Acá sí existen, y la pregunta que contesta la pestaña es una sola: **¿esto
 * coincide con el estudio anterior, en números y en método?** Arriba lo que rige
 * para todas las facultades; debajo la ficha de cada una con sus criterios
 * propios y sus seis cuentas. Las dos con la columna de 2025 al lado.
 */
import { Scale } from "lucide-react";
import type {
  CalcMuestraAulasSelection,
  CalcMuestraCertificacionFacultad,
  CalcMuestraReferenciaAsistencia,
  CalcMuestraReferenciaCriterios,
} from "../../../../api/calcMuestra";
import { CriteriosGeneralesCard, type CriterioGeneralFila } from "../criterios/CriteriosGeneralesCard";
import { EmbudoComparadoFacultades } from "./EmbudoComparadoFacultades";
import { pasosComparables } from "./embudoComparadoModel";
import { CertificacionFacultadCard } from "../aulas/CertificacionFacultadCard";
import { SeleccionComparadaCard } from "./SeleccionComparadaCard";
import { FichaPorFacultadCard } from "../criterios/FichaPorFacultadCard";
import type { FichaFacultad } from "../criterios/fichaFacultadModel";
import "./coincidencia.css";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import type { CalcMuestraHistorico } from "../../../../api/calcMuestraHistorico";
import { useHistoricoStore } from "../historico/historicoStore";
import {
  anioDeReferencia,
  estudioDeReferencia,
  etiquetaEstudio,
  textoRendimientoVigente,
} from "../historico/historicoModel";

export function SalidasCoincidenciaTab({
  criteriosGenerales,
  criteriosMarco,
  fichas,
  referencia,
  certificacion = null,
  referenciaAsistencia = null,
  seleccion = null,
  historico,
}: {
  criteriosGenerales: CriterioGeneralFila[];
  criteriosMarco: CriterioGeneralFila[];
  fichas: FichaFacultad[];
  referencia: CalcMuestraReferenciaCriterios | null;
  /** El estudio anterior (asistencia), para el cumplimiento por sexo ref. */
  referenciaAsistencia?: CalcMuestraReferenciaAsistencia | null;
  /** El sello de la selección vigente, en modo lectura: la Entrega muestra
   *  la garantía junto a la coincidencia (la ACCIÓN vive en Selección). */
  certificacion?: CalcMuestraCertificacionFacultad | null;
  /** La selección vigente: alimenta «la selección nueva contra lo aplicado». */
  seleccion?: CalcMuestraAulasSelection | null;
  /** ADR 0146: estudio de referencia y modo de la tasa. Sin prop, el del store. */
  historico?: CalcMuestraHistorico | null;
}) {
  const historicoDelStore = useHistoricoStore((s) => s.historico);
  const h = historico === undefined ? historicoDelStore : historico;
  const estudioRef = estudioDeReferencia(h);
  const anio = anioDeReferencia(h, referenciaAsistencia);
  // La columna del estudio anterior se rotula con el año del estudio de
  // referencia; sin año, con el periodo que declara su base (nunca uno fijo).
  const periodoRef = anio != null ? String(anio) : referencia?.periodo ?? "";
  const vigente = textoRendimientoVigente(h);
  // ¿Las tres tarjetas del grupo del resultado van a devolver null? Se calcula
  // con las MISMAS condiciones con que ellas se rinden —fichas para el embudo,
  // filas para la certificación, selección para el rendimiento comparado— en
  // vez de adivinarlo: si alguna cambia su condición, este cálculo se queda
  // corto y el test de abajo lo dice.
  // Cada condición se toma de la MISMA función con que la tarjeta decide
  // rendirse, no de una paráfrasis: el embudo exige `pasosComparables`, no
  // sólo fichas —medido: con 17 fichas y sin selección seguía sin pintar—, y
  // una paráfrasis que dijera «hay fichas» dejaría el rótulo colgando igual.
  const grupoResultadoVacio =
    pasosComparables(fichas).length === 0 &&
    !(certificacion && Array.isArray(certificacion.filas) && certificacion.filas.length > 0) &&
    !(seleccion && Array.isArray(seleccion.selection) && seleccion.selection.length > 0);

  // Sin encabezado propio: la barra de pestañas ya dice «Coincidencia · criterios
  // y cuentas contra el estudio anterior», y repetirlo debajo con un parrafo mas
  // largo es texto que nadie lee dos veces.
  return (
    <section
      className="cmv2-coincidencia"
      aria-label="Coincidencia con el estudio anterior"
      // La geometría ya se declaraba (abajo); faltaba la readiness, y sin ella
      // el puente cortaba con `sin-marca-de-readiness`: la pestaña quedaba SIN
      // MEDIR, que no es lo mismo que conforme. `true` al montar porque recibe
      // sus datos por props ya resueltas, vacío incluido — un bloque sin
      // selección también terminó de cargar.
      data-audit-ready="true"
      // La superficie declara su geometría: sin esto `ui-quick-check` sólo
      // auditaba el resumen del toolbar y devolvía «ok=true» sin haber medido
      // nada de esta pestaña. Verde por ausencia, no por conformidad.
      // `intrinsic` porque sus tres grupos tienen alturas propias —el método,
      // el resultado y el detalle no miden lo mismo ni deben.
      data-qa-geometry-group="calc-muestra/salidas-coincidencia"
      data-qa-geometry-contract="intrinsic"
    >
      {/* Tres grupos rotulados (revamp 2026-08-19): el método, el resultado y
          el detalle. Antes las seis tarjetas iban apiladas al mismo nivel y la
          página no tenía dónde apoyar la vista.
          C1 (E12 · A5): «El método» declara su geometría porque apila las
          tarjetas de criterios (la general quedaba sin declarar). Los otros
          dos siguen como miembros de la sección: declarados como grupos,
          medían como capacidad ociosa el interlineado y el borde de su
          última tarjeta (3.8 y 11 px) y dejaban el gate en rojo. */}
      <div className="cmv2-coincidencia-grupo" aria-label="El método" data-qa-geometry-group="calc-muestra/salidas-coincidencia-metodo" data-qa-geometry-contract="intrinsic">
        <h3 className="cmv2-coincidencia-rotulo">
          {estudioRef ? `El método, contra ${etiquetaEstudio(estudioRef)}` : "El método, contra el estudio anterior"}
        </h3>
        <CriteriosGeneralesCard filas={criteriosGenerales} referencia={referencia} />
        {/* Los criterios del MARCO, que son los que deciden qué aulas entran.
            La tarjeta de arriba compara el DISEÑO; esto es el método. */}
        <CriteriosGeneralesCard
          titulo="Los criterios que arman el marco"
          subtitulo="qué aulas entran: modalidad, sesión, nivel, mínimo y exclusiones"
          filas={criteriosMarco}
          referencia={referencia}
        />
      </div>
      <div className="cmv2-coincidencia-grupo" aria-label="El resultado" data-qa-geometry-member>
        <h3 className="cmv2-coincidencia-rotulo">Lo que produce la selección</h3>
        {vigente && !grupoResultadoVacio ? (
          <p className="cmv2-coincidencia-vigente">Rendimiento que usa el cálculo: {vigente}</p>
        ) : null}
        {/* Medido en vivo con un proyecto sin selección: las tres tarjetas de
            abajo devuelven null y el grupo quedaba en 13 px de alto — un
            rótulo que anuncia contenido seguido de nada. Un vacío se declara,
            no se deja en blanco (C3). */}
        {grupoResultadoVacio && (
          <EstadoVacio
            icono={<Scale size={16} aria-hidden="true" />}
            titulo="Todavía no hay una selección que comparar"
            descripcion={<>El embudo por facultad, la garantía y el rendimiento esperado salen de una selección corrida en <i>Selección › Cursos-horario titulares</i>.</>}
          />
        )}
        {/* El gráfico que faltaba: las quince facultades, hoy contra 2025, a la
            misma escala y paso por paso. Va antes de las fichas porque es el
            vistazo; la ficha es el detalle de una facultad. */}
        <EmbudoComparadoFacultades fichas={fichas} periodo={periodoRef} />
        {/* La garantía de la selección vigente cierra el relato: coincide con
            2025 Y cumple sus propias metas. Solo lectura — la acción «+1 aula»
            vive en Selección, donde se decide. */}
        <CertificacionFacultadCard certificacion={certificacion} referencia={referenciaAsistencia} anioReferencia={anio} />
        {/* El rendimiento comparado: lo que la selección nueva ESPERA (con las
            tasas del año anterior) contra lo que el año anterior LOGRÓ. */}
        <SeleccionComparadaCard
          seleccion={seleccion}
          referencia={referenciaAsistencia}
          periodo={periodoRef}
        />
      </div>
      <div className="cmv2-coincidencia-grupo" aria-label="El detalle por facultad" data-qa-geometry-member>
        <h3 className="cmv2-coincidencia-rotulo">El detalle, facultad por facultad</h3>
        <FichaPorFacultadCard fichas={fichas} periodo={periodoRef} />
      </div>
    </section>
  );
}
