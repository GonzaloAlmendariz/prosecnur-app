// La zona de variables de la mesa de edición. El panel del gráfico pone aquí su contenido (EnZona); un gráfico sin
// preguntas que elegir la deja vacía y no se muestra (mesaEdicion.css).

import { forwardRef } from "react";

export const ZonaVariables = forwardRef<HTMLDivElement>(function ZonaVariables(_, ref) {
  return (
    <section className="pulso-mesa-variables pulso-f6-inspector-zona" aria-labelledby="pulso-mesa-variables-titulo">
      <h3 id="pulso-mesa-variables-titulo" className="pulso-sr-only">Variables</h3>
      <div ref={ref} className="pulso-mesa-variables-cuerpo pulso-f6-datos pulso-f6-panel-grafico" tabIndex={-1}
        data-qa-geometry-group="graficos/mesa-variables" data-qa-geometry-contract="intrinsic" />
    </section>
  );
});
