// El panel de la mesa de edición: su cabecera (el tipo del gráfico y las dos pestañas) y la zona de Variables. El contenido lo pone el panel del gráfico
// (EnZona). La pestaña Ajustes es el inspector de siempre, que ocupa la misma zona (mesaEdicion.css).

import { forwardRef } from "react";
import { RadioSegmentado } from "../../subpestanas/RadioSegmentado";
import { useEdicionUi, type VistaEdicion } from "./graficoEnEdicion";

export function PestanasDeEdicion({ zonaTipo, zonaAvisos }: { zonaTipo: (el: HTMLElement | null) => void; zonaAvisos: (el: HTMLElement | null) => void }) {
  const vista = useEdicionUi((s) => s.vista);
  return (
    <div className="pulso-mesa-cabecera">
      <div ref={zonaTipo} className="pulso-mesa-tipo" />
      <RadioSegmentado<VistaEdicion> etiqueta="Panel del gráfico" className="pulso-mesa-vistas" valor={vista}
        onCambiar={(v) => useEdicionUi.setState({ vista: v })}
        opciones={[{ clave: "variables", rotulo: "Variables" }, { clave: "ajustes", rotulo: "Ajustes" }]} />
      <div ref={zonaAvisos} className="pulso-mesa-avisos" />
    </div>
  );
}

export const ZonaVariables = forwardRef<HTMLDivElement>(function ZonaVariables(_, ref) {
  return (
    <section className="pulso-mesa-variables pulso-f6-inspector-zona" aria-labelledby="pulso-mesa-variables-titulo">
      <h3 id="pulso-mesa-variables-titulo" className="pulso-sr-only">Variables</h3>
      <div ref={ref} className="pulso-mesa-variables-cuerpo pulso-f6-datos pulso-f6-panel-grafico" tabIndex={-1}
        data-qa-geometry-group="graficos/mesa-variables" data-qa-geometry-contract="intrinsic" />
    </section>
  );
});
