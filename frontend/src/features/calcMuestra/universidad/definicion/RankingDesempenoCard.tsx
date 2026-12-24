/**
 * «Qué cursos-horario rindieron mejor» — el ranking del estudio anterior, por
 * facultad, en el Histórico de Datos.
 *
 * Pedido textual de Gonzalo en el checklist (I15). La tarjeta responde sus
 * cinco preguntas por columna: qué curso, de qué tipo, de qué ciclo, con
 * cuántos alumnos, qué porcentaje asistió — y EN QUÉ SEMANA del campo se
 * aplicó, porque un aula tardía rinde contra un marco más agotado.
 *
 * Tres coberturas se declaran en el encabezado en vez de esconderse: cuántas
 * aulas aplicadas hay, cuántas traen semana (la base 2025 no fecha todas) y
 * cuántas existen en el catálogo vigente (tipo/ciclo salen de ese join). Un
 * ranking sin denominadores se leería como censo, y no lo es.
 */
import { Termino } from "../../../../components/Termino";
import type { CalcMuestraReferenciaAsistencia } from "../../../../api/calcMuestra";
import { fmtInt } from "../../sharedCore";
import {
  columnasDelRanking,
  construirRankingDesempeno,
  type AulaFrameRowLike,
} from "./rankingDesempenoModel";
import { baseSinSexo, textoQuedanFuera } from "./rankingSexo";
import "../shared/tablas.css";
import "./rankingDesempeno.css";

/** Texto corto del módulo para un dato que falta con causa ("Resp. M/H" sin sexo). */
const SIN_DATO = "sin dato";

function pctTxt(v: number | null): string {
  return v == null ? "" : `${Math.round(v * 100)} %`;
}

/** "9, 7" (mujeres, hombres); un lado sin dato lo dice, nunca va como 0; sin los dos, la celda queda vacía. */
function parSexo(mujeres: number | null, hombres: number | null): string {
  if (mujeres == null && hombres == null) return "";
  const m = mujeres == null ? SIN_DATO : fmtInt(mujeres);
  const h = hombres == null ? SIN_DATO : fmtInt(hombres);
  return `${m}, ${h}`;
}

/** Bajo el nombre: el código (si hubo nombre) y el rol si no es titular. */
function detalleCurso(fila: { nombreCurso: string; cursoHorario: string; rol: string }): string {
  const partes: string[] = [];
  if (fila.nombreCurso) partes.push(fila.cursoHorario);
  if (fila.rol.toLowerCase() !== "titular") partes.push(fila.rol.toLowerCase());
  return partes.join(", ");
}

export function RankingDesempenoCard({
  referencia,
  aulaFrame,
}: {
  referencia: CalcMuestraReferenciaAsistencia;
  aulaFrame: ReadonlyArray<AulaFrameRowLike> | null;
}) {
  const ranking = construirRankingDesempeno(
    referencia.cadenas_reemplazo?.filas ?? null,
    aulaFrame,
  );
  // C3: sin cadenas con detalle por aula no hay ranking posible, y la tarjeta
  // lo dice en vez de desaparecer o fingir un top vacío.
  if (!ranking) {
    return (
      <section className="cmv2-rankdes" aria-label="Desempeño por curso-horario del estudio anterior">
        <header className="cmv2-rankdes-head">
          <span className="cmv2-eyebrow">Lo que mejor rindió</span>
          <h4>Qué cursos-horario rindieron mejor</h4>
          <p>
            La base del estudio anterior no trae el detalle por aula, así que
            no se pueden ordenar sus cursos-horario por asistencia.
          </p>
        </header>
      </section>
    );
  }
  const { cobertura, minElegibles, topPorFacultad } = ranking;
  const sinSexo = baseSinSexo(ranking.grupos.flatMap((g) => g.filas));
  // QA final, 11: una columna sin dato en ninguna fila no se muestra, y el
  // encabezado dice por qué.
  const columnas = columnasDelRanking(ranking, Boolean(aulaFrame?.length));
  const textoSexo = sinSexo
    ? ` La base no trae el sexo de quienes respondieron. M/H es mujeres y hombres${columnas.elegiblesHoy ? "; los elegibles por sexo son del marco vigente" : ""}.`
    : columnas.elegiblesHoy
      ? " M/H es mujeres y hombres: las respuestas son del estudio anterior y los elegibles, del marco vigente."
      : " M/H es mujeres y hombres.";

  return (
    <section className="cmv2-rankdes" aria-label="Desempeño por curso-horario del estudio anterior">
      <header className="cmv2-rankdes-head">
        <span className="cmv2-eyebrow">Lo que mejor rindió</span>
        <h4>Qué cursos-horario rindieron mejor</h4>
        <p>
          Las {fmtInt(topPorFacultad)} aulas aplicadas con mayor asistencia de cada facultad,
          entre las que tienen {fmtInt(minElegibles)} o más elegibles.
          {textoQuedanFuera(cobertura.descartadasPorMinimo, cobertura.desbordadas)}
          {textoSexo}
        </p>
        {columnas.nota ? <p className="cmv2-rankdes-nota">{columnas.nota}</p> : null}
      </header>
      {/* C1: una tarjeta por facultad, pares del mismo rol (contrato equal). */}
      <ul
        className="cmv2-rankdes-grid"
        data-qa-geometry-group="calc-muestra/historico-ranking"
        data-qa-geometry-contract="equal"
      >
        {ranking.grupos.map((grupo) => (
          <li key={grupo.facultad} className="cmv2-rankdes-fac" data-qa-geometry-member>
            <header>
              <strong>{grupo.facultad}</strong>
              <span>{fmtInt(grupo.consideradas)} aulas compiten</span>
            </header>
            <table className="cmv2-tabla">
              <thead>
                <tr>
                  <th scope="col"><Termino>Curso-horario</Termino></th>
                  {columnas.tipo ? <th scope="col">Tipo</th> : null}
                  {columnas.ciclo ? <th scope="col" className="cmv2-num">Ciclo</th> : null}
                  <th scope="col" className="cmv2-num">Alumnos</th>
                  <th scope="col" className="cmv2-num">Asistencia</th>
                  <th scope="col" className="cmv2-num">Resp. M/H</th>
                  {columnas.elegiblesHoy ? <th scope="col" className="cmv2-num">Eleg. hoy M/H</th> : null}
                  <th scope="col" className="cmv2-num">Semana</th>
                </tr>
              </thead>
              <tbody>
                {grupo.filas.map((fila) => (
                  <tr key={`${fila.cursoHorario}-${fila.rol}`}>
                    <th scope="row">
                      <span className="cmv2-rankdes-curso">{fila.nombreCurso || fila.cursoHorario}</span>
                      {detalleCurso(fila) ? <small>{detalleCurso(fila)}</small> : null}
                    </th>
                    {/* Celda sin dato: vacía. Con "—" o "sin dato" en cada fila, las
                        columnas de tipo y ciclo se partían en dos líneas y
                        empujaban "Semana" fuera de la tarjeta; la cobertura
                        ya la declara el encabezado. */}
                    {columnas.tipo ? <td>{fila.tipo ? fila.tipo.toLowerCase() : ""}</td> : null}
                    {columnas.ciclo ? <td className="cmv2-num">{fila.ciclo == null ? "" : fmtInt(fila.ciclo)}</td> : null}
                    <td className="cmv2-num">{fmtInt(fila.elegibles)}</td>
                    <td className="cmv2-num">
                      <strong>{pctTxt(fila.rendimiento)}</strong>
                    </td>
                    <td className="cmv2-num">{sinSexo ? <span className="cmv2-rankdes-sin-dato" title="La base no trae el sexo de quienes respondieron">{SIN_DATO}</span> : parSexo(fila.efectivasMujeres, fila.efectivasHombres)}</td>
                    {columnas.elegiblesHoy ? <td className="cmv2-num">{parSexo(fila.elegiblesHoyMujeres, fila.elegiblesHoyHombres)}</td> : null}
                    <td className="cmv2-num">{fila.semana == null ? "" : fmtInt(fila.semana)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
    </section>
  );
}
