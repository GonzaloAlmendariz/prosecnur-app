// Detalle de una plantilla (revamp "formato del informe", escena 1 del prototipo): una plantilla es una estructura con un
// formato. A la izquierda, las láminas que arma; a la derecha, la tarjeta del formato con que salen, dibujada con el
// modelo único (formato/). Reemplaza al adelanto con ramas fijas por ACNUR y Pulso (AdelantoPlantilla).

import { Panel } from "../../../components/Panel";
import type { AparienciaFormato } from "../formato/modeloFormato";
import { TarjetaDeFormato } from "../formato/TarjetaDeFormato";
import type { TextosLamina } from "../formato/LaminaDeFormato";
import type { FilaEstructura } from "./modeloAdelanto";
import { IdasAFormato } from "./IdasAFormato";

export function EstructuraYFormato({ nombre, estructura, formato, textos, enBlanco = false }: {
  nombre: string;
  enBlanco?: boolean;
  estructura: readonly FilaEstructura[];
  formato: AparienciaFormato;
  textos: TextosLamina;
}) {
  return (
    <div className="pulso-plantillas-ecuacion" data-qa-geometry-group="graficos/plantillas-ecuacion" data-qa-geometry-contract="intrinsic">
      <section className="pulso-plantillas-pieza" aria-labelledby="pulso-plantillas-estructura" data-qa-geometry-member>
        <h4 id="pulso-plantillas-estructura" className="pulso-plantillas-pieza-rotulo">Estructura</h4>
        <Panel noPadding className="pulso-plantillas-estructura-marco">
        <ol className="pulso-plantillas-estructura" aria-label={`Estructura de ${nombre}`}
          data-qa-geometry-group="graficos/plantillas-estructura" data-qa-geometry-contract="intrinsic">
          {estructura.map((f) => (
            <li key={f.clave} data-qa-geometry-member className={`pulso-plantillas-estructura-fila${f.esPregunta ? " is-pregunta" : ""}`}>
              <span className="pulso-plantillas-estructura-nombre">{f.nombre}</span>
              {f.detalle && <span className="pulso-plantillas-estructura-detalle">{f.detalle}</span>}
            </li>
          ))}
        </ol>
        </Panel>
      </section>
      <span className="pulso-plantillas-mas" aria-hidden="true">+</span>
      <section className="pulso-plantillas-pieza" aria-labelledby="pulso-plantillas-formato" data-qa-geometry-member>
        <h4 id="pulso-plantillas-formato" className="pulso-plantillas-pieza-rotulo">Formato</h4>
        <TarjetaDeFormato f={formato} textos={textos} pie={<IdasAFormato enBlanco={enBlanco} />} />
      </section>
    </div>
  );
}
