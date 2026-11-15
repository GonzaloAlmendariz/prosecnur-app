/**
 * Ajuste fino por curso-horario (estudio del embudo, sección 7, paso 6): la
 * lista de códigos pegada y las particularidades que detecta el motor. Las dos
 * cambian el marco curso-horario a curso-horario y las dos quedan en borrador
 * hasta confirmar, como los criterios.
 *
 * Las particularidades vivían en la pestaña Cursos-horario y se guardaban al
 * instante. Decisión de Gonzalo (2026-11-15): todo lo que cambia el marco pide
 * confirmar, así que pasan aquí, junto al resto de lo que lo decide.
 */
import type { ReactNode } from "react";
import { Panel } from "../../../../components/Panel";
import { fmtInt } from "../../sharedCore";

export function AjusteFinoCH({
  excluidasAMano,
  excluidasPorParticularidad,
  lista,
  particularidades,
}: {
  /** Cursos-horario excluidos a mano en el borrador. */
  excluidasAMano: number;
  /** Particularidades marcadas "excluir" en el borrador. */
  excluidasPorParticularidad: number;
  /** Excluir por código, con su confirmador. */
  lista: ReactNode;
  /** Particularidades, con su confirmador. */
  particularidades: ReactNode;
}) {
  const total = excluidasAMano + excluidasPorParticularidad;
  return (
    <Panel
      id="cmv2-chfp-ajuste-fino"
      className="cmv2-chfp-ajuste"
      aria-labelledby="cmv2-chfp-ajuste-titulo"
      title={<span id="cmv2-chfp-ajuste-titulo">Ajuste fino por curso-horario</span>}
      actions={
        <span className="cmv2-chfp-ajuste-cifra">
          {total === 0
            ? "Ningún curso-horario excluido por decisión manual"
            : `${fmtInt(excluidasAMano)} ${excluidasAMano === 1 ? "excluido" : "excluidos"} a mano y ${fmtInt(excluidasPorParticularidad)} por particularidades`}
        </span>
      }
    >
      <div
        className="cmv2-chfp-ajuste-cuerpo"
        data-qa-geometry-group="calc-muestra/ajuste-fino"
        data-qa-geometry-contract="intrinsic"
      >
        <div className="cmv2-chfp-ajuste-item" data-qa-geometry-member>{lista}</div>
        <div className="cmv2-chfp-ajuste-item" data-qa-geometry-member>{particularidades}</div>
      </div>
    </Panel>
  );
}
