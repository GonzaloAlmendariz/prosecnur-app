/**
 * Punto de partida del embudo de cursos-horario (estudio del embudo, sección 7,
 * paso 2): de qué universo se parte, qué pasa antes del primer criterio de
 * curso-horario y qué facultades participan.
 *
 * "Facultad del curso entre las N facultades declaradas" es el mayor recorte
 * inicial (835 de 5,263 en qa_final) y no se veía en ninguna parte: las barras
 * de cada facultad empezaban después de él. Aquí se nombra con el rótulo y la
 * cifra que publica el motor.
 */
import type { ReactNode } from "react";
import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { Panel } from "../../../../components/Panel";
import { fmtInt } from "../../sharedCore";
import type { PuntoDePartida } from "./embudoCursosHorarioModel";

export function PuntoDePartidaCH({
  punto,
  poblacion,
  facultades,
}: {
  punto: PuntoDePartida | null;
  /** Población objetivo que dejan los criterios del estudiante. */
  poblacion: number | null;
  /** Facultades que participan, con su confirmador. */
  facultades: ReactNode;
}) {
  return (
    <Panel
      id="cmv2-chfp-partida"
      className="cmv2-chfp-partida"
      aria-labelledby="cmv2-chfp-partida-titulo"
      title={<span id="cmv2-chfp-partida-titulo">Punto de partida</span>}
    >
      <div
        className="cmv2-chfp-partida-cuerpo"
        data-qa-geometry-group="calc-muestra/punto-de-partida"
        data-qa-geometry-contract="intrinsic"
      >
        <div data-qa-geometry-member>
          <CifrasEnTarjeta
            grupo="calc-muestra/punto-de-partida-cifras"
            cifras={[
              {
                id: "universo",
                rotulo: "Cursos-horario en la base",
                valor: punto ? fmtInt(punto.universo) : "Sin dato",
              },
              {
                id: "poblacion",
                rotulo: "Población objetivo",
                valor: poblacion != null ? fmtInt(poblacion) : "Sin dato",
                nota: "estudiantes que pasan los criterios del estudiante",
              },
              {
                id: "llegan",
                rotulo: "Llegan al primer criterio de curso-horario",
                valor: punto ? fmtInt(punto.alLlegarAlMinimo) : "Sin dato",
                de: punto?.universo,
              },
            ]}
          />
        </div>
        <div className="cmv2-chfp-partida-recorrido" data-qa-geometry-member>
          {punto && punto.pasos.length ? (
            <ol className="cmv2-chfp-partida-pasos" aria-label="Antes del primer criterio de curso-horario">
              {punto.pasos.map((p) => (
                <li key={p.id} data-quita={p.quita > 0 || undefined}>
                  <span className="cmv2-chfp-partida-paso">
                    {p.id === "criterios_estudiante"
                      ? "Criterios del estudiante (quitan un curso-horario solo si lo dejan sin elegibles)"
                      : p.rotulo}
                  </span>
                  <span className="cmv2-chfp-partida-quita">
                    {p.quita > 0 ? `quita ${fmtInt(p.quita)}` : "no quita ninguno"}
                  </span>
                  <span className="cmv2-chfp-partida-quedan">quedan {fmtInt(p.quedan)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="cmv2-chfp-partida-vacio">
              Los pasos previos aparecen al construir el marco con criterios declarados.
            </p>
          )}
          <p className="cmv2-chfp-partida-nota">
            En todo este embudo cada curso-horario cuenta en la facultad del curso. La facultad de sus alumnos
            solo se usa en Alumnos por CH.
          </p>
        </div>
        <div className="cmv2-chfp-partida-facultades" data-qa-geometry-member>
          {facultades}
        </div>
      </div>
    </Panel>
  );
}
