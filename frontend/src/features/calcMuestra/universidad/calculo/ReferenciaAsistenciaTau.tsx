import { History } from "lucide-react";
import type { CalcMuestraReferenciaAsistencia } from "../../../../api/calcMuestra";
import type { CalcMuestraHistorico } from "../../../../api/calcMuestraHistorico";
import { anioDeReferencia, estudioDeReferencia } from "../historico/historicoModel";
import "./referenciaAsistenciaTau.css";
import { fraseTasaVigente } from "./fraseTasaVigente";
import { EstadoVacio } from "../../../../components/EstadoVacio";

const PERCENT = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function fmtRate(value: number | null): string {
  return value == null ? "—" : PERCENT.format(value);
}

function fmtInterval(low: number | null, high: number | null): string {
  if (low == null || high == null) return "IC 95% —";
  return `IC 95% ${fmtRate(low)}–${fmtRate(high)}`;
}

export function ReferenciaAsistenciaTau({
  tauActual,
  referencia,
  historico = null,
}: {
  tauActual: number;
  referencia: CalcMuestraReferenciaAsistencia | null;
  /** ADR 0146: qué rendimiento usa el cálculo y cuál es el estudio de referencia. */
  historico?: CalcMuestraHistorico | null;
}) {
  const h = historico;
  const estudioRef = estudioDeReferencia(h);
  const anio = anioDeReferencia(h, referencia);
  const vigente = fraseTasaVigente(h);
  const hayDegradacion = referencia?.dimensiones.some((dimension) =>
    dimension.filas.some((celda) => celda.fuente_publicada === "global"),
  ) ?? false;

  return (
    <section
      className="cmv2-ref-tau"
      aria-label="Referencia histórica de rendimiento"
      data-qa-geometry-group="calc-muestra/referencia-asistencia-tau"
      data-qa-geometry-contract="intrinsic"
    >
      {referencia == null ? (
        <div role="status" data-qa-geometry-member>
          <EstadoVacio
            icono={<History size={16} aria-hidden="true" />}
            titulo="Sin referencia histórica para calibrar τ"
            descripcion="Sube una base de control en Datos › Fuentes para comparar la tasa vigente con la del estudio anterior."
          />
        </div>
      ) : (
        <>
          <header className="cmv2-ref-tau-head" data-qa-geometry-member>
            <span>Estudio de referencia</span>
            <strong>{estudioRef?.nombre ?? referencia.estudio.label}</strong>
            <small>{anio != null ? String(anio) : referencia.estudio.periodo}</small>
            {vigente ? <p className="cmv2-ref-tau-vigente">El cálculo usa {vigente}.</p> : null}
          </header>

          <div className="cmv2-ref-tau-comparison" data-qa-geometry-member>
            <div>
              {/* El símbolo se explica en otro punto de la página, no aquí: un
                  chip suelto con «τ» obliga a buscar su definición. */}
              <span title="Encuestas efectivas por elegible del padrón. En el embudo del histórico esto es el rendimiento, no la efectividad, que se mide sobre los presentes.">
                Tasa de la facultad, vigente
              </span>
              <strong>{fmtRate(tauActual)}</strong>
            </div>
            <div>
              <span>Rendimiento del estudio de referencia</span>
              <strong>{fmtRate(referencia.cadena.rendimiento.tasa)}</strong>
            </div>
          </div>

          <div className="cmv2-ref-tau-chain" aria-label="Cadena histórica de rendimiento">
            {[
              referencia.cadena.asistencia,
              referencia.cadena.apertura,
              referencia.cadena.efectividad,
            ].map((tramo) => (
              <article key={tramo.key} data-qa-geometry-member>
                <div>
                  <span>{tramo.label}</span>
                  <strong>{fmtRate(tramo.tasa)}</strong>
                </div>
                <p>
                  <span>k={tramo.k}</span>
                  <span>{fmtInterval(tramo.ic_low, tramo.ic_high)}</span>
                </p>
              </article>
            ))}
          </div>

          {hayDegradacion ? (
            <p
              className="cmv2-ref-tau-alert"
              role="alert"
              data-qa-geometry-member
              data-qa-geometry-capacity="owned"
            >
              Referencia degradada al global
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
