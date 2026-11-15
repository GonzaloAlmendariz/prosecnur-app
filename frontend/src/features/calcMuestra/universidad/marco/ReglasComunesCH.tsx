/**
 * Reglas comunes a todas las facultades (estudio del embudo, sección 7, paso 5).
 *
 * La composición del curso-horario y el orden de jerarquía docente se montaban
 * dentro del bloque de la facultad abierta, como si fueran suyos, y cambian a
 * las diecisiete. Van aparte, después del recorrido por facultad: la
 * composición con lo que quita en todas, y la jerarquía rotulada como lo que
 * es, una etiqueta que no filtra.
 */
import type { ReactNode } from "react";
import { Panel } from "../../../../components/Panel";

export function ReglasComunesCH({
  composicion,
  jerarquia,
}: {
  /** Composición del curso-horario (CursosHorarioBaseGlobal) con su confirmador. */
  composicion: ReactNode;
  /** Orden de jerarquía docente con su confirmador; null si el catálogo no lo trae. */
  jerarquia: ReactNode;
}) {
  return (
    <Panel
      id="cmv2-chfp-reglas-comunes"
      className="cmv2-chfp-reglas"
      aria-labelledby="cmv2-chfp-reglas-titulo"
      title={<span id="cmv2-chfp-reglas-titulo">Reglas comunes a todas las facultades</span>}
    >
      <div
        className="cmv2-chfp-reglas-cuerpo"
        data-qa-geometry-group="calc-muestra/reglas-comunes"
        data-qa-geometry-contract="intrinsic"
      >
        <div className="cmv2-chfp-reglas-item" data-qa-geometry-member>{composicion}</div>
        {jerarquia ? <div className="cmv2-chfp-reglas-item" data-qa-geometry-member>{jerarquia}</div> : null}
      </div>
    </Panel>
  );
}
