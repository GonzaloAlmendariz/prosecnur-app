/**
 * "Cuánto recorta cada criterio": una barra por criterio de estudiante, medida
 * SOLO (las mordidas no se suman), con su capa declarada: marco recorta el
 * marco; instrumento actúa al encuestar. El acumulado real lo dice el pie con
 * el dato del motor, nunca sumando barras. Desde 5.11 es un Panel propio
 * debajo de la grilla de criterios, como la maqueta.
 */
import { Panel } from "../../../../components/Panel";
import { fmtInt } from "../../sharedCore";
import { escalaBarra } from "../shared/graficos/escalaBarra";
import { mordidasEstudiante } from "./mordidasEstudianteModel";
import "./mordidasEstudiante.css";

export function MordidasEstudianteCard({
  reporte,
  elegiblesFinal,
}: {
  reporte: Parameters<typeof mordidasEstudiante>[0];
  /** eligible_student_rows del audit del marco; null si no viaja. */
  elegiblesFinal: number | null;
}) {
  const datos = mordidasEstudiante(reporte);
  if (!datos) return null;
  const maxFuera = Math.max(1, ...datos.mordidas.map((m) => m.fuera));

  return (
    <Panel
      className="cmv2-mordidas"
      aria-labelledby="cmv2-mordidas-titulo"
      title={<span id="cmv2-mordidas-titulo">Cuánto recorta cada criterio</span>}
      hint={`Cada barra mide su criterio por separado sobre las ${fmtInt(datos.filasTotal)} filas de matrícula; las mordidas se superponen, no se suman.`}
    >
      <ul className="cmv2-mordidas-lista">
        {datos.mordidas.map((m) => (
          <li key={m.clave} className="cmv2-mordidas-fila">
            <span className="cmv2-mordidas-nombre">
              {m.etiqueta}
              {m.capa === "instrumento" ? (
                <small title="No recorta el marco: se aplica al encuestar, dentro del aula">
                  al encuestar
                </small>
              ) : null}
            </span>
            <span className="cmv2-mordidas-track" data-capa={m.capa}>
              <i style={escalaBarra(Math.max(0.015, m.fuera / maxFuera))} />
            </span>
            <b className="cmv2-mordidas-cifra">
              −{fmtInt(m.fuera)} <small>({m.pctFuera.toFixed(1)} %)</small>
            </b>
          </li>
        ))}
      </ul>
      {elegiblesFinal != null && (
        <p className="cmv2-mordidas-pie">
          Aplicados juntos, los criterios de marco dejan{" "}
          <strong>{fmtInt(elegiblesFinal)}</strong> de {fmtInt(datos.filasTotal)} filas de matrícula
          ({((elegiblesFinal / datos.filasTotal) * 100).toFixed(1)} %); los de "al
          encuestar" actúan dentro del aula, no reducen el marco.
        </p>
      )}
    </Panel>
  );
}
