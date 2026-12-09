// Debajo de los rangos de una numérica: una barra por valor observado, pintada con el color de su rango.
// Los rangos son ordinales y se pintan con la secuencia de datos (`--pulso-data-seq-*`); lo que queda sin
// rango va en gris con trama. El modelo vive en `distribucionDeRangosModelo.ts`.

import type { Grupo, RespuestaUnica } from "../../../api/codificacion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { distribucionDeRangos, escalonDeRango } from "./distribucionDeRangosModelo";

/** Con más barras que esto los valores del eje se pisan: solo se rotulan el primero y el último. */
const TOPE_CON_ROTULO = 32;

export function DistribucionDeRangos({ grupos, respuestas }: { grupos: readonly Grupo[]; respuestas: readonly RespuestaUnica[] }) {
  const d = distribucionDeRangos(grupos, respuestas);
  if (!d) return null;
  const total = grupos.length;
  const rotularTodos = d.barras.length <= TOPE_CON_ROTULO;
  const haySinRango = d.barras.some((b) => b.rango === null);
  const nombre = (i: number) => grupos[i]?.etiqueta.trim() || `Rango ${i + 1}`;
  return (
    <section className="pulso-cn-dist" aria-label="Casos por valor y su rango">
      <h3 className="pulso-cn-sin-titulo">Casos por valor</h3>
      <div className="pulso-cn-dist-barras" role="list">
        {d.barras.map((b, i) => {
          const rango = b.rango === null ? "Sin rango" : nombre(b.rango);
          const casos = `${formatoConteo(b.casos)} ${b.casos === 1 ? "caso" : "casos"}`;
          return (
            <div key={b.texto} className="pulso-cn-dist-col" role="listitem" title={`${b.texto}: ${casos} (${rango})`} aria-label={`${b.texto}: ${casos}, ${rango}`}>
              <span
                className="pulso-cn-dist-barra"
                data-escalon={b.rango === null ? undefined : escalonDeRango(b.rango, total)}
                data-sin-rango={b.rango === null ? "" : undefined}
                style={{ blockSize: `${Math.max(4, Math.round(b.alto * 100))}%` }}
              />
              <span className="pulso-cn-dist-valor" aria-hidden="true">
                {rotularTodos || i === 0 || i === d.barras.length - 1 ? b.texto : ""}
              </span>
            </div>
          );
        })}
      </div>
      <ul className="pulso-cn-dist-leyenda">
        {grupos.map((g, i) => (
          <li key={g.id}>
            <i data-escalon={escalonDeRango(i, total)} aria-hidden="true" />
            {nombre(i)}
          </li>
        ))}
        {haySinRango ? (
          <li>
            <i data-sin-rango="" aria-hidden="true" />
            Sin rango
          </li>
        ) : null}
      </ul>
      {d.noNumericos > 0 ? (
        <p className="pulso-cn-dist-nota">
          {d.noNumericos === 1 ? "1 respuesta no es un número y no entra en el gráfico." : `${formatoConteo(d.noNumericos)} respuestas no son números y no entran en el gráfico.`}
        </p>
      ) : null}
    </section>
  );
}
