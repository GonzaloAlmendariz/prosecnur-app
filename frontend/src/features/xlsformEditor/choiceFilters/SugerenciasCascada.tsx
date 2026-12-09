// Filtros sugeridos en la pestaña Filtros de opciones (2026-12-09): las cascadas que el formulario ya trae sin declarar
// (sugerenciasCascadaModelo.ts). Cada una dice de dónde sale la propuesta y se arma con un botón; Deshacer la revierte.

import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import type { SugerenciaCascada } from "./sugerenciasCascadaModelo";

type Props = {
  sugerencias: readonly SugerenciaCascada[];
  onAplicar: ((s: SugerenciaCascada) => void) | null;
};

export function evidenciaDe(s: SugerenciaCascada): string {
  const cuantas = s.cubiertas === s.total ? `Las ${s.total} opciones` : `${s.cubiertas} de ${s.total} opciones`;
  return s.columnaExistente
    ? `La columna "${s.columna}" de la lista ya dice a qué respuesta de ${s.tituloMadre} corresponde cada opción (${formatoConteoDe(s.cubiertas, "opción", "opciones")}).`
    : `${cuantas} de ${s.tituloHija} empiezan con el código de una respuesta de ${s.tituloMadre}.`;
}

export function SugerenciasCascada({ sugerencias, onAplicar }: Props) {
  if (sugerencias.length === 0) return null;
  return (
    <section className="xcf-sugerencias" aria-labelledby="xcf-sugerencias-titulo">
      <h3 id="xcf-sugerencias-titulo">Filtros sugeridos</h3>
      <ul>
        {sugerencias.map((s) => (
          <li key={s.fila} className="xcf-sugerencia">
            <div className="xcf-sugerencia__texto">
              <strong>{s.tituloHija} según {s.tituloMadre}</strong>
              <span>{evidenciaDe(s)} Sin filtro, quien responde ve todas.</span>
            </div>
            {onAplicar ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => onAplicar(s)}>
                Filtrar {s.tituloHija}
              </PulsoButton>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
