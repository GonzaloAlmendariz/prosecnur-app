/**
 * Medidor semicircular de la coincidencia entre la base principal y el catálogo
 * (oleada 3b, 5.8). Describe la tasa que publica el motor en
 * `relation_audit.match_rate_classrooms`; no dibuja umbrales: el veredicto lo
 * da el motor y se lee en el chip de la cabecera.
 */
import { porcentajeDeCoincidencia } from "../marco/inventarioUnicosModel";

const R = 48;
const CX = 60;
const CY = 60;

export function MedidorCoincidencia({ tasa, detalle }: { tasa: number; detalle: string }) {
  const valida = Number.isFinite(tasa);
  const v = valida ? Math.max(0, Math.min(1, tasa)) : 0;
  const angulo = Math.PI * (1 - v);
  const x = CX + R * Math.cos(angulo);
  const y = CY - R * Math.sin(angulo);
  const rotulo = porcentajeDeCoincidencia(tasa);
  return (
    <figure className="cmv2-medidor">
      <svg viewBox="0 0 120 68" role="img" aria-label={`Coincidencia por curso y horario: ${rotulo}. ${detalle}`}>
        <path className="cmv2-medidor-pista" d={`M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`} />
        {v > 0 ? (
          <path className="cmv2-medidor-valor" d={`M${CX - R} ${CY} A${R} ${R} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} />
        ) : null}
        <text x={CX} y={CY - 4} textAnchor="middle" fontSize={16} fontWeight={700}>{rotulo}</text>
      </svg>
      <figcaption>{detalle}</figcaption>
    </figure>
  );
}
