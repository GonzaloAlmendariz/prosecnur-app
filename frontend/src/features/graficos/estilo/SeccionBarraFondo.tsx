// Barra de fondo de todo el informe (Gonzalo, 2026-12-20): las barras sueltas (agrupadas, categóricas y cobertura) van
// todas con su barra gris hasta el 100 % o todas sin ella, en el PPT y en el Word. Un gráfico puede apartarse en su panel.
// Se guarda en `estilo_cliente.formato_informe.barra_fondo` (graficos_formato_informe.R, `.barra_fondo_fijar`).

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { Opciones } from "./SeccionFormatoInforme";
import { OPCIONES_FORMATO } from "./modeloFormatoInforme";
import "./formatoInforme.css";

type Cambiar = (f: (e: EstiloCliente) => EstiloCliente) => void;

export function SeccionBarraFondo({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: Cambiar }) {
  return (
    <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-barra-fondo-titulo" data-qa-geometry-member>
      <header className="pulso-f6-estilo-seccion-cabecera">
        <h3 id="f6-estilo-barra-fondo-titulo">Barras</h3>
      </header>
      <p className="pulso-f6-estilo-ayuda">Barras agrupadas, categóricas y de cobertura del informe, en el PPT y en el Word. Un gráfico puede apartarse en su panel.</p>
      <Opciones id="f6-fi-barra-fondo" rotulo="Barra de fondo" clave="barra_fondo" opciones={OPCIONES_FORMATO.barra_fondo}
        estilo={estilo} onCambiar={onCambiar} />
    </section>
  );
}
