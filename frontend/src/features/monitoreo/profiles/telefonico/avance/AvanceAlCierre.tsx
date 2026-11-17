import type { RitmoAlCierre, VentanaDeCampo } from "./ritmoAlCierre";
import { fechaCorta } from "./cuotasFaltanteModel";
import { fmt } from "../formato";

function decimal(valor: number) {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(valor);
}

/**
 * Efectivas sobre la meta en una escala común a todas las filas: la meta cae
 * en el mismo punto y una categoría al 32 % se ve lejos de otra al 104 %. La
 * segunda marca es lo esperado al corte si el avance fuera parejo en los días
 * del campo; la barra que no la alcanza va en el tono de aviso.
 */
export function BarraAlCierre({
  pct,
  tope,
  ventana,
  conRotulo,
}: {
  pct: number | null;
  tope: number;
  ventana: VentanaDeCampo | null;
  conRotulo: boolean;
}) {
  if (pct == null) return <span className="mon-tel-cuotas-sin-serie">Sin meta</span>;
  const x = (valor: number) => `${(Math.min(valor, tope) / tope) * 100}%`;
  const esperado = ventana && ventana.esperadoPct < 100 ? ventana.esperadoPct : null;
  const atrasada = esperado != null && pct < esperado;
  return (
    <span className={`mon-tel-cuotas-barra${atrasada ? " is-atrasada" : ""}`} aria-hidden="true">
      <i className="mon-tel-cuotas-barra-pista" />
      <i className="mon-tel-cuotas-barra-valor" style={{ width: x(pct) }} />
      {esperado != null ? <i className="mon-tel-cuotas-barra-esperado" style={{ left: x(esperado) }} /> : null}
      <i className="mon-tel-cuotas-barra-meta" style={{ left: x(100) }} />
      {conRotulo ? (
        <>
          <em className="is-meta" style={{ left: x(100) }}>meta</em>
          {esperado != null && ventana ? <em className="is-esperado" style={{ left: x(esperado) }}>{`al ${fechaCorta(ventana.corte)}`}</em> : null}
        </>
      ) : null}
    </span>
  );
}

/** Lo que falta por día hasta el cierre frente a lo que se lleva por día con envíos. */
export function RitmoAlCierreCelda({
  ritmo,
  ventana,
  proyeccion = null,
}: {
  ritmo: RitmoAlCierre;
  ventana: VentanaDeCampo | null;
  /** Efectivas al cierre si sigue el ritmo actual (`proyeccionAlCierre`). */
  proyeccion?: number | null;
}) {
  if (ritmo.estado === "cumplida") return <span className="mon-tel-cuotas-ritmo is-cumple"><b>Meta cumplida</b></span>;
  if (ritmo.estado === "cerrado") {
    return <span className="mon-tel-cuotas-ritmo"><b>Campo cerrado</b>{ventana ? <small>{`el ${fechaCorta(ventana.cierre)}`}</small> : null}</span>;
  }
  if (ritmo.estado === "sin-dato") {
    return <span className="mon-tel-cuotas-ritmo" title={ventana ? undefined : "Sin fechas del campo declaradas"}><b>—</b></span>;
  }
  const alcanza = ritmo.estado === "alcanza";
  return (
    <span
      className={`mon-tel-cuotas-ritmo${alcanza ? " is-alcanza" : " is-no-alcanza"}`}
      title={ventana ? `Lo que falta entre los ${ventana.diasRestantes} días que quedan hasta el ${fechaCorta(ventana.cierre)}` : undefined}
    >
      <b className="is-num">{`necesita ${decimal(ritmo.necesario)} por día`}</b>
      <small className="is-num">{`lleva ${decimal(ritmo.actual)} por día`}</small>
      {proyeccion != null && ventana ? <small className="is-num">{`llega a ${fmt(proyeccion)} el ${fechaCorta(ventana.cierre)}`}</small> : null}
      <span className="pulso-sr-only">{alcanza ? ", alcanza" : ", no alcanza"}</span>
    </span>
  );
}
