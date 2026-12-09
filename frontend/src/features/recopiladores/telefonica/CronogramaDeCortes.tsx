// Cronograma de los cortes de supervisión (prototipo v42, `.crono`): un día por columna con "Hoy" marcado y
// los fines de semana en gris, una fila-botón por corte (aria-pressed) con su barra coloreada por estado, y
// la leyenda de estados debajo.
//
// Contrato de Superficie: el cronograma es dueño de su desplazamiento horizontal cuando los días no caben
// (C4); las celdas de días son un dibujo y van exentas del runner. Las filas son pares y comparten alto (C2).

import type { CSSProperties } from "react";

import type { EstadoDeCorte } from "../../../api/materialTelefonicaSupervision";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import {
  columnasDelCorte,
  estadosDeLaLeyenda,
  rangoCorto,
  ROTULO_DE_ESTADO,
  rotuloDelEstado,
  type CorteConNombre,
  type DiaDelCronograma,
} from "./modeloCortes";

type Props = {
  dias: readonly DiaDelCronograma[];
  cortes: readonly (CorteConNombre & { estadoVigente: EstadoDeCorte })[];
  seleccionado: string | null;
  onSeleccionar: (id: string) => void;
};

export function CronogramaDeCortes({ dias, cortes, seleccionado, onSeleccionar }: Props) {
  const estilo = { "--rec-sup-dias": dias.length } as CSSProperties;
  const leyenda = estadosDeLaLeyenda(cortes.map((c) => c.estadoVigente));
  return (
    <>
      <div className="rec-sup-crono" style={estilo}>
        <div className="rec-sup-crono-cabeza" aria-hidden data-qa-geometry-exento="cabecera de días del cronograma">
          <span />
          {dias.map((d) => (
            <span key={d.iso} className={`${d.hoy ? "is-hoy" : ""}${d.finDeSemana ? " is-fin" : ""}`}>
              {d.hoy ? <b>Hoy</b> : null}
              <span>{d.dia}</span>
              <span>{d.fecha}</span>
            </span>
          ))}
        </div>
        <div className="rec-sup-crono-filas" role="group" aria-label="Cortes de supervisión" data-qa-geometry-group="material-campo/telefonica/supervision/cronograma" data-qa-geometry-contract="equal">
          {cortes.map((c) => {
            const { inicio, fin } = columnasDelCorte(c, dias);
            const activo = seleccionado === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className="rec-sup-crono-fila"
                aria-pressed={activo}
                onClick={() => onSeleccionar(c.id)}
                data-qa-geometry-member
              >
                <span className="rec-sup-crono-nombre">
                  <b>{c.nombre}</b>
                  <span>{c.casos === null ? "sin casos aún" : formatoConteoDe(c.casos, "caso")}{c.origen === "monitoreo" ? ", de Monitoreo" : ""}</span>
                </span>
                {/* Las celdas de día son el dibujo de la grilla, no superficies: van en una caja `contents` exenta del runner. */}
                <span className="rec-sup-crono-dias" aria-hidden data-qa-geometry-exento="celdas de día del cronograma">
                  {dias.map((d, i) => (
                    <span
                      key={d.iso}
                      className={`rec-sup-crono-dia${d.hoy ? " is-hoy" : ""}${d.finDeSemana ? " is-fin" : ""}`}
                      style={{ gridColumn: i + 2, gridRow: 1 }}
                    />
                  ))}
                </span>
                <span className="rec-sup-crono-barra" data-estado={c.estadoVigente} style={{ gridColumn: `${inicio + 2} / ${fin + 3}`, gridRow: 1 }}>
                  {rangoCorto(c)}
                </span>
                <span className="pulso-sr-only">, {rotuloDelEstado(c, c.estadoVigente)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <ul className="rec-sup-leyenda" aria-label="Estados de un corte">
        {leyenda.map((e) => (
          <li key={e}><span className="rec-sup-muestra" data-estado={e} aria-hidden />{ROTULO_DE_ESTADO[e]}</li>
        ))}
      </ul>
    </>
  );
}
