// Ficha de un ranking escrito fila por fila (la Encuesta de medios): cuántos lugares y opciones tiene y las variables
// que deja en la base. Se lee del formulario; sus filas siguen en Hojas tal como vinieron hasta que se pide editarlo:
// entonces pasa a ser una pregunta de ranking como las del editor (contraerRanking.ts).

import { BloqueFicha } from "../canvas/ficha/piezasFicha";
import "./ordenTabla.css";
import { ordinal } from "./modeloOrdenTabla";
import type { RankingExpandido } from "./rankingExpandido";

export function VariablesRanking({ ranking, motivoParaNoEditar, onEditar }: {
  ranking: RankingExpandido;
  /** Por qué no se puede editar desde aquí; null si se puede. */
  motivoParaNoEditar: string | null;
  onEditar: () => void;
}) {
  const n = ranking.ordenables.length;
  const filas: { codigo: string; que: string }[] = [
    { codigo: ranking.nombre, que: "Opciones marcadas" },
    ...(ranking.conOtro ? [{ codigo: `${ranking.nombre}_otro`, que: "Texto de la opción con texto" }] : []),
    ...ranking.puestos.map((p, i) => ({ codigo: p, que: `Opción en el ${ordinal(i + 1)} lugar` })),
  ];
  return (
    <>
      <BloqueFicha titulo="Ranking">
        <p className="xfot-resumen">
          {ranking.lugares} {ranking.lugares === 1 ? "lugar" : "lugares"} para {n} {n === 1 ? "opción" : "opciones"}.
        </p>
        <div className="xfot-editar">
          <button type="button" className="xfh-boton" onClick={onEditar} disabled={Boolean(motivoParaNoEditar)}>Editar el ranking</button>
          <p className="xfot-resumen">
            {motivoParaNoEditar ?? "Sus filas pasan a ser una sola pregunta, con sus lugares y opciones editables aquí. Al exportar se escriben de nuevo con la tabla de lugares."}
          </p>
        </div>
      </BloqueFicha>
      <BloqueFicha titulo="Variables en la base">
        <ul className="xfot-vars" aria-label="Variables en la base" data-qa-geometry-group="xlsform/orden-tabla-variables" data-qa-geometry-contract="intrinsic">
          {filas.map((f) => (
            <li key={f.codigo} data-qa-geometry-member="">
              <code>{f.codigo}</code>
              <span>{f.que}</span>
            </li>
          ))}
        </ul>
      </BloqueFicha>
    </>
  );
}
