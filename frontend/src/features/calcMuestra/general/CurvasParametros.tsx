import { Panel } from "../../../components/Panel";
import { CampanaZ, CurvaP } from "../universidad/calculo/parametrosVisuales";
import type { CurvasDeParametros } from "./modeloParametros";
import "../universidad/calculo/calculo.css";
import "./general.css";

/**
 * Método › Parámetros: la campana de la confianza y la curva p·(1−p), las
 * mismas de aulas en su forma de un solo ámbito. Se redibujan con el valor que
 * se acaba de elegir, antes de recalcular.
 */
export function CurvasParametros({ curvas }: { curvas: CurvasDeParametros }) {
  return (
    <Panel
      className="cmg-curvas"
      aria-labelledby="cmg-curvas-titulo"
      title={<span id="cmg-curvas-titulo">Cómo pesan la confianza y la proporción en el n</span>}
    >
      <div className="cmg-curvas-par" data-qa-geometry-group="calc-muestra/general-curvas" data-qa-geometry-contract="equal">
        <figure className="cmg-curva" data-qa-geometry-member>
          <CampanaZ z={curvas.z} nivel={curvas.nivel ?? undefined} />
        </figure>
        <figure className="cmg-curva" data-qa-geometry-member>
          <CurvaP p={curvas.p} />
        </figure>
      </div>
    </Panel>
  );
}
