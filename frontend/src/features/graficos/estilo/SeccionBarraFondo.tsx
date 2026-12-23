// Barras de los gráficos de todo el informe. Color de la columna Top Two Box (Gonzalo, 2026-12-23): se guarda en
// `estilo_cliente.formato_informe.color_top_two_box` (lamina_color_box.R) y un gráfico puede llevar el suyo.
// Barra de fondo (Gonzalo, 2026-12-20): las barras sueltas (agrupadas, categóricas y cobertura) van
// todas con su barra gris hasta el 100 % o todas sin ella, en el PPT y en el Word. Un gráfico puede apartarse en su panel.
// Se guarda en `estilo_cliente.formato_informe.barra_fondo` (graficos_formato_informe.R, `.barra_fondo_fijar`).

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { COLORES_TOP_TWO_BOX } from "./ColorDelInforme";
import { Color, Opciones } from "./SeccionFormatoInforme";
import { OPCIONES_FORMATO } from "./modeloFormatoInforme";
import "./formatoInforme.css";

type Cambiar = (f: (e: EstiloCliente) => EstiloCliente) => void;

export function SeccionBarraFondo({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: Cambiar }) {
  return (
    <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-barra-fondo-titulo" data-qa-geometry-member>
      <header className="pulso-f6-estilo-seccion-cabecera">
        <h3 id="f6-estilo-barra-fondo-titulo">Barras de los gráficos</h3>
      </header>
      <Opciones id="f6-fi-barra-fondo" rotulo="Barra de fondo" clave="barra_fondo" opciones={OPCIONES_FORMATO.barra_fondo}
        estilo={estilo} onCambiar={onCambiar} />
      <Color clave="color_top_two_box" estilo={estilo} onCambiar={onCambiar} muestras={COLORES_TOP_TWO_BOX} />
    </section>
  );
}
