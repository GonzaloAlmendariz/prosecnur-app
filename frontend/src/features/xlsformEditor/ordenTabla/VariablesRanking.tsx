// Ficha de un ranking escrito fila por fila (la Encuesta de medios): cuántos lugares y opciones tiene y las variables
// que deja en la base. Se lee del formulario; sus filas siguen en Hojas tal como vinieron.

import { BloqueFicha } from "../canvas/ficha/piezasFicha";
import "./ordenTabla.css";
import { ordinal } from "./modeloOrdenTabla";
import type { RankingExpandido } from "./rankingExpandido";

export function VariablesRanking({ ranking }: { ranking: RankingExpandido }) {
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
