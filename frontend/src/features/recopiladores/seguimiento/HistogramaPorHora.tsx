// Completas por hora del día (hora de Lima), una fila de 24 barras por serie,
// cada una a su propia escala: lo que se compara es la forma del día, no el
// volumen. El nombre accesible dice la hora con más completas.

import type { ResultadoDeSerie } from "../../../api/mailMedicion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { barrasPorHora, estiloDeSerie, rotuloDeHora } from "./modeloMedicion";

const MARCAS = [0, 6, 12, 18, 23];

export function HistogramaPorHora({ series }: { series: readonly ResultadoDeSerie[] }) {
  return (
    <figure className="rec-med-grafico" aria-labelledby="rec-med-horas-titulo">
      <figcaption id="rec-med-horas-titulo" className="rec-seg-subtitulo">Completas por hora del día</figcaption>
      <div className="rec-med-horas" data-qa-geometry-group="material-campo/correo/seguimiento/flujo/horas-por-serie" data-qa-geometry-contract="intrinsic">
        {series.map((s, i) => {
          const { altos, pico, total } = barrasPorHora(s.hora_del_dia);
          const { color } = estiloDeSerie(i);
          const etiqueta = pico == null
            ? `${s.nombre}: sin completas`
            : `${s.nombre}: ${formatoConteo(total)} completas, más a las ${rotuloDeHora(pico)} (${formatoConteo(s.hora_del_dia[pico])})`;
          return (
            <div key={s.id} className="rec-med-horas-fila">
              <span className="rec-med-horas-nombre" title={s.nombre}>{s.nombre}</span>
              <div className="rec-med-horas-barras" role="img" aria-label={etiqueta} data-qa-geometry-group="material-campo/correo/seguimiento/flujo/barras-por-hora" data-qa-geometry-contract="intrinsic">
                {altos.map((alto, h) => (
                  <span
                    // Las 24 horas del día son fijas: el índice es la hora.
                    key={`h${h}`}
                    className="rec-med-horas-barra"
                    // El alto de la barra es la cifra: la capacidad es suya, no espacio sobrante.
                    data-qa-geometry-capacity="owned"
                    style={{ height: `${Math.max(alto, s.hora_del_dia[h] > 0 ? 4 : 0)}%`, background: color }}
                    title={`${rotuloDeHora(h)}: ${formatoConteo(s.hora_del_dia[h])}`}
                  />
                ))}
              </div>
            </div>
          );
        })}
        <div className="rec-med-horas-fila is-eje" aria-hidden>
          <span />
          <div className="rec-med-horas-eje">
            {MARCAS.map((h) => (
              <span key={h} style={{ left: `${((h + 0.5) / 24) * 100}%` }}>{rotuloDeHora(h)}</span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
