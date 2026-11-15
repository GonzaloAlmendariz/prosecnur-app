/**
 * La decisión que sigue a los criterios de curso-horario: el estadístico de
 * alumnos por curso-horario de cada facultad. Se calcula sobre el marco que
 * esta pestaña deja y se firma con él, así que reconstruir pide confirmarlo de
 * nuevo (estudio del embudo, lista de lo que no puede desaparecer, punto 20).
 */
import { Panel } from "../../../../components/Panel";
import { ArrowRight } from "../../../../vendor/lucide-react";

export function SiguienteDecisionCH({
  firmada,
  hayDistribucion,
  onIr,
}: {
  /** La decisión está confirmada para el marco vigente. */
  firmada: boolean;
  /** El marco vigente publica la distribución de alumnos por curso-horario. */
  hayDistribucion: boolean;
  onIr?: () => void;
}) {
  const estado = !hayDistribucion
    ? "Se calcula al construir el marco."
    : firmada
      ? "Confirmado para el marco vigente."
      : "Falta confirmarlo para el marco vigente.";
  return (
    <Panel
      className="cmv2-chfp-siguiente"
      aria-labelledby="cmv2-chfp-siguiente-titulo"
      data-firmada={firmada || undefined}
    >
      <div className="cmv2-chfp-siguiente-cuerpo">
        <div className="cmv2-chfp-siguiente-texto">
          <strong id="cmv2-chfp-siguiente-titulo">Alumnos por CH</strong>
          <span>Estadístico por facultad sobre los cursos-horario elegibles. {estado}</span>
        </div>
        {onIr ? (
          <button type="button" className="cmv2-btn" onClick={onIr}>
            Ir a Alumnos por CH
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </Panel>
  );
}
