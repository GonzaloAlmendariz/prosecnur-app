// El histograma del valor por caso (prototipo, `histo`; capturas 05, 08, 09 y
// 10): las barras que da el motor sobre toda la base, con su porcentaje
// ponderado, y los cortes de una clasificación marcados encima. Sin casos
// suficientes o sin distribución que dibujar, lo dice con su texto: nunca un
// histograma vacío.

import { useId, type CSSProperties } from "react";

import type { DistribucionDeIndicador } from "../../../api/indicadores";
import { Skeleton } from "../../../components/Skeleton";
import { formatoNumero } from "./modeloDeIndicadores";
import type { DistribucionLeida } from "./useVistaPrevia";

function numero(v: number): string {
  return formatoNumero(v, Number.isInteger(v) ? 0 : Math.abs(v) < 10 ? 2 : 1);
}

export function DistribucionDelValor({ titulo, leida, cortes = [] }: {
  titulo: string;
  /** `null` mientras no hay vista previa que leer. */
  leida: DistribucionLeida | null;
  /** Dónde terminan los tramos de una clasificación, para marcarlos sobre las barras. */
  cortes?: readonly number[];
}) {
  const id = useId();
  const d: DistribucionDeIndicador | null = leida?.fase === "lista" ? leida.distribucion : null;
  let cuerpo;
  if (!leida || leida.fase === "cargando") {
    cuerpo = <div aria-busy="true"><Skeleton forma="fila" /></div>;
  } else if (leida.fase === "error") {
    cuerpo = <p className="ind-tenue" role="alert">No se pudo leer la distribución: {leida.mensaje}</p>;
  } else if (!d || d.estado === "sin") {
    cuerpo = <p className="ind-tenue">Menos de 5 casos con valor: la distribución no se publica.</p>;
  } else if (d.estado === "no_aplica") {
    cuerpo = <p className="ind-tenue">{d.motivo}</p>;
  } else {
    const mayor = Math.max(...d.barras.map((b) => b.porcentaje), 0) || 1;
    const lo = d.barras[0].desde;
    const hi = d.barras[d.barras.length - 1].hasta;
    const span = hi - lo || 1;
    const marcas = cortes.filter((c) => c > lo && c < hi);
    cuerpo = (
      <>
        <div
          className="ind-histograma"
          role="img"
          aria-label={d.barras.map((b) => `${numero(b.desde)} a ${numero(b.hasta)}: ${formatoNumero(b.porcentaje, 1)} %`).join(", ")}
        >
          {d.barras.map((b) => (
            <i
              key={`${b.desde}-${b.hasta}`}
              title={`${numero(b.desde)} a ${numero(b.hasta)}: ${b.n} (${formatoNumero(b.porcentaje, 1)} %)`}
              style={{ "--ind-alto": `${Math.max(2, (b.porcentaje / mayor) * 100)}%` } as CSSProperties}
            />
          ))}
          {marcas.map((c) => (
            <span key={c} className="ind-histograma-corte" style={{ "--ind-izquierda": `${((c - lo) / span) * 100}%` } as CSSProperties}>
              <b>{numero(c)}</b>
            </span>
          ))}
        </div>
        <div className="ind-histograma-eje" aria-hidden="true">
          <span>{numero(lo)}</span>
          <span>{numero((lo + hi) / 2)}</span>
          <span>{numero(hi)}</span>
        </div>
      </>
    );
  }
  return (
    <section className="ind-ficha-seccion" aria-labelledby={`${id}-rotulo`}>
      <h3 id={`${id}-rotulo`} className="ind-ficha-rotulo">{titulo}</h3>
      {cuerpo}
    </section>
  );
}
