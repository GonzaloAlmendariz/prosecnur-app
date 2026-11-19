import { enumerar } from "../../../../lib/enumerar";
import { fmtInt } from "../../sharedCore";
import type { CifrasFacultad } from "./embudoCursosHorarioModel";
import type { FacultadBloque, ResumenDecisionFacultad } from "./facultadDecisionModel";
import "../shared/tablas.css";
import "./panoramaCursosHorario.css";
import { alClicDeFilaQueReenvia } from "../../../../components/filaQueReenvia";

/**
 * Panorama de los criterios de curso-horario: las facultades y sus decisiones
 * en UNA vista.
 *
 * El acordeón por facultad resolvió bien la decisión —cada criterio con su dato
 * al lado— pero solo deja ver **una facultad a la vez**, y abrir una cuesta
 * ~1.960 px. Con 17 facultades, comparar exigía abrir, recordar y cerrar: la
 * información completa de los criterios de CH no se podía ver nunca junta.
 *
 * Este panorama es la **foto**; el acordeón sigue siendo el taller. Presenta
 * solo lo que el marco ya publicó por facultad (CH elegibles, CH totales,
 * mediana de elegibles por aula) y lo que la selección ya declara (qué criterios
 * decide propio cada facultad). No calcula ni agrega nada.
 *
 * 2026-11-15 · Las cifras son las de la cascada, por facultad del curso, las
 * mismas de la cabecera de cada facultad (`cifrasPorFacultad`). Antes salían de
 * la exploración, que agrupa por la facultad del aula: Karina E Karina decía
 * 577 de 798 en su bloque y 577 de 907 aquí. La mediana por aula solo existe
 * por facultad del aula y se lee en Alumnos por CH.
 */
export type PanoramaFila = {
  bloque: FacultadBloque;
  resumen: ResumenDecisionFacultad;
  /** Universo y cursos-horario que quedan en la cascada; null sin cascada. */
  cifras: CifrasFacultad | null;
};

/** Escala común de CH totales: sin ella las barras no se pueden comparar. */
export function panoramaEscala(filas: ReadonlyArray<PanoramaFila>): number {
  let max = 0;
  for (const fila of filas) {
    const total = fila.cifras?.universo ?? 0;
    if (Number.isFinite(total) && total > max) max = total;
  }
  return max;
}

/**
 * Columnas que informan: un criterio se dibuja solo si alguna facultad se
 * aparta de la regla general. Una columna en la que todas heredan era una fila
 * de marcas iguales; esos criterios se nombran en la leyenda.
 */
export function panoramaColumnas(
  filas: ReadonlyArray<PanoramaFila>,
  criterios: ReadonlyArray<{ id: string; label: string }>,
): { criterios: Array<{ id: string; label: string }>; nivel: boolean; minimo: boolean; sinExcepcion: string[] } {
  const visibles = criterios.filter((c) =>
    filas.some((f) => f.resumen.detalles.some((d) => d.variableId === c.id && d.propia)));
  const nivel = filas.some((f) => Boolean(f.resumen.nivelRegla));
  const minimo = filas.some((f) => Boolean(f.resumen.minPropio));
  const sinExcepcion = [
    ...criterios.filter((c) => !visibles.includes(c)).map((c) => c.label),
    ...(nivel ? [] : ["Nivel del curso"]),
    ...(minimo ? [] : ["Mínimo"]),
  ];
  return { criterios: visibles, nivel, minimo, sinExcepcion };
}

/** Celda que hereda: vacía a la vista, con nombre para el lector de pantalla. */
function Hereda({ texto }: { texto: string }) {
  return <span className="pulso-sr-only">{texto}</span>;
}

export function PanoramaCursosHorario({
  filas,
  criterios,
  facultadAbierta,
  onAbrirFacultad,
}: {
  filas: ReadonlyArray<PanoramaFila>;
  /** Criterios de CH decidibles por facultad, en el orden del catálogo. */
  criterios: ReadonlyArray<{ id: string; label: string }>;
  facultadAbierta?: string | null;
  onAbrirFacultad?: (excKey: string) => void;
}) {
  if (!filas.length) return null;
  const escala = panoramaEscala(filas);
  const columnas = panoramaColumnas(filas, criterios);
  const pct = (valor: number | null | undefined) => {
    if (!escala || valor == null || !Number.isFinite(valor)) return 0;
    return Math.max(0, Math.min(100, (valor / escala) * 100));
  };

  return (
    <section
      className="cmv2-panorama"
      aria-label="Panorama de criterios de curso-horario por facultad"
      data-qa-geometry-group="calc-muestra/panorama-cursos-horario"
      data-qa-geometry-contract="intrinsic"
    >
      <header className="cmv2-panorama-head">
        <h3>Panorama por facultad</h3>
        <p className="cmv2-panorama-escala">
          {fmtInt(filas.length)} facultades, barra sobre escala común 0 – {fmtInt(escala)} CH.{" "}
          {columnas.criterios.length || columnas.nivel || columnas.minimo
            ? "Una celda vacía aplica la regla general del estudio."
            : "Todas las facultades aplican la regla general del estudio en cada criterio."}
          {columnas.sinExcepcion.length && (columnas.criterios.length || columnas.nivel || columnas.minimo)
            ? ` Sin excepciones por facultad: ${enumerar(columnas.sinExcepcion)}.`
            : null}
        </p>
      </header>

      <div className="cmv2-panorama-scroll" tabIndex={0}>
        <table className="cmv2-tabla cmv2-panorama-table">
          <thead>
            <tr>
              <th scope="col">Facultad</th>
              <th scope="col">CH elegibles del total</th>
              {/* Sin `title`: repetía exactamente el texto visible y la cabecera
                  no trunca, así que el tooltip no aportaba nada. Un `title`
                  redundante es ruido que además compite con los que sí explican
                  algo. */}
              {columnas.criterios.map((criterio) => (
                <th key={criterio.id} scope="col">{criterio.label}</th>
              ))}
              {/* El nivel del curso ES decidible por facultad (rangos +
                  exenciones) y el panorama lo omitía: la vista que existe para
                  ver quién se aparta callaba el criterio donde más facultades
                  se apartan (12 con rango y 3 exentas en HSVG2026). */}
              {columnas.nivel ? <th scope="col">Nivel del curso</th> : null}
              {columnas.minimo ? <th scope="col">Mínimo</th> : null}
            </tr>
          </thead>
          <tbody data-filas-reenvian="" data-clic-delegado="la fila entera elige o abre su caso" onClick={alClicDeFilaQueReenvia}>
            {filas.map(({ bloque, resumen, cifras }) => {
              const fac = bloque.fac;
              const abierta = facultadAbierta === bloque.excKey;
              return (
                <tr
                  key={bloque.excKey}
                  data-abierta={abierta ? "true" : "false"}
                  data-qa-geometry-member
                  data-qa-geometry-capacity="owned"
                >
                  <th scope="row">
                    <button
                      type="button"
                      onClick={() => onAbrirFacultad?.(bloque.excKey)}
                      aria-label={`Abrir ${bloque.facLabel}`}
                    >
                      {bloque.facLabel}
                    </button>
                  </th>
                  <td className="cmv2-panorama-barra-celda">
                    <span className="cmv2-panorama-barra" aria-hidden="true">
                      <i style={{ width: `${pct(cifras?.universo)}%` }} data-capa="total" />
                      <i style={{ width: `${pct(cifras?.quedan)}%` }} data-capa="elegibles" />
                    </span>
                    <span className="cmv2-panorama-cifra">
                      {cifras ? (
                        <>
                          <strong>{fmtInt(cifras.quedan)}</strong> de {fmtInt(cifras.universo)}
                        </>
                      ) : "Sin dato"}
                    </span>
                  </td>
                  {columnas.criterios.map((criterio) => {
                    const detalle = resumen.detalles.find((d) => d.variableId === criterio.id);
                    const propia = Boolean(detalle?.propia);
                    /* ADR 0057 evolucionado · Lo informativo es quién se APARTA
                       y QUÉ decide. "propio" a secas tampoco informaba (Gonzalo:
                       "¿cómo que propio?"), así que la celda dice la regla en
                       corto ("además TALLER", "sólo TEORICO +2"). Heredar sigue
                       es el caso normal: la celda queda vacía y no compite. */
                    const regla = detalle?.regla ?? "propio";
                    return (
                      <td
                        key={criterio.id}
                        className="cmv2-panorama-estado"
                        data-propia={propia ? "true" : "false"}
                        title={propia
                          ? `${fac.facultad}: en ${criterio.label} decide ${regla}`
                          : `${fac.facultad}: aplica el criterio general en ${criterio.label}`}
                      >
                        {propia ? regla : <Hereda texto="aplica el criterio general" />}
                      </td>
                    );
                  })}
                  {columnas.nivel ? <td
                    className="cmv2-panorama-estado"
                    data-propia={resumen.nivelRegla ? "true" : "false"}
                    title={resumen.nivelRegla
                      ? `${fac.facultad}: ${resumen.nivelRegla === "exenta"
                        ? "exenta del criterio de nivel"
                        : `admite ${resumen.nivelRegla}`}`
                      : `${fac.facultad}: admite todos los niveles`}
                  >
                    {resumen.nivelRegla ?? <Hereda texto="admite todos los niveles" />}
                  </td> : null}
                  {columnas.minimo ? <td
                    className="cmv2-panorama-estado"
                    data-propia={resumen.minPropio ? "true" : "false"}
                    title={resumen.minPropio
                      ? `${fac.facultad}: exige ${resumen.minRegla ?? "un mínimo propio"} elegibles por curso-horario`
                      : `${fac.facultad}: aplica el mínimo general`}
                  >
                    {resumen.minPropio
                      ? (resumen.minRegla ?? "propio")
                      : <Hereda texto="aplica el mínimo general" />}
                  </td> : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
