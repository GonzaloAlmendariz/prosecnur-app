import { Panel } from "../../../components/Panel";
import { VOCABULARIO } from "../../../lib/vocabulario";

/** Ajustes, Vocabulario: los términos de la app con la misma definición que da cada rótulo subrayado. */
export function SeccionVocabulario() {
  return (
    <div className="ajustes-seccion">
      {VOCABULARIO.map((grupo) => (
        <Panel key={grupo.titulo} className="ajustes-grupo" title={grupo.titulo}>
          <dl className="ajustes-vocabulario">
            {grupo.entradas.map((entrada) => (
              <div key={entrada.termino}>
                <dt>{entrada.termino}</dt>
                <dd>{entrada.definicion}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ))}
    </div>
  );
}
