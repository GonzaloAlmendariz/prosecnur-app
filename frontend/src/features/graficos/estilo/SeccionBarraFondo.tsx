// Barras de los gráficos de todo el informe. Color de la columna Top Two Box (Gonzalo, 2026-12-23): se guarda en
// `estilo_cliente.formato_informe.color_top_two_box` (lamina_color_box.R) y un gráfico puede llevar el suyo.
// Barra de fondo (Gonzalo, 2026-12-20): las barras sueltas (agrupadas, categóricas y cobertura) van
// todas con su barra gris hasta el 100 % o todas sin ella, en el PPT y en el Word. Un gráfico puede apartarse en su panel.
// Porcentaje e inicio de los gráficos (Gonzalo, 2026-12-29): `cifra_barra` e `inicio_grafico` del mismo bloque (lamina_inicio.R).
// Se guarda en `estilo_cliente.formato_informe.barra_fondo` (graficos_formato_informe.R, `.barra_fondo_fijar`).

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { COLORES_TOP_TWO_BOX } from "./ColorDelInforme";
import { Color, Opciones } from "./SeccionFormatoInforme";
import { NumeroAcotado } from "../laminas/NumeroAcotado";
import { conFormatoInforme, INICIO_GRAFICO, leerFormatoInforme, OPCIONES_FORMATO } from "./modeloFormatoInforme";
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
      <Opciones id="f6-fi-cifra-barra" rotulo="Porcentaje" clave="cifra_barra" opciones={OPCIONES_FORMATO.cifra_barra}
        estilo={estilo} onCambiar={onCambiar} />
      <InicioGrafico estilo={estilo} onCambiar={onCambiar} />
      <Color clave="color_top_two_box" estilo={estilo} onCambiar={onCambiar} muestras={COLORES_TOP_TWO_BOX} />
    </section>
  );
}

/** Sin valor hay dos inicios: 9.1 cm si los rótulos entran en una línea y 13.2 cm si no. Con valor, todos empiezan ahí. */
function InicioGrafico({ estilo, onCambiar }: { estilo: EstiloCliente; onCambiar: Cambiar }) {
  const guardado = leerFormatoInforme(estilo).inicio_grafico;
  return (
    <div className="pulso-f6-fi-fila">
      <label htmlFor="f6-fi-inicio-grafico" className="pulso-f6-fi-fila-rotulo">Inicio de los gráficos (cm)</label>
      <NumeroAcotado id="f6-fi-inicio-grafico" rotulo="Inicio de los gráficos"
        arg={{ name: "inicio_grafico", label: "Inicio de los gráficos", tipo_input: "number", min: INICIO_GRAFICO.min, max: INICIO_GRAFICO.max, step: 0.1 } as never}
        valor={guardado === undefined ? null : Number(guardado)} placeholder={`${INICIO_GRAFICO.corto} o ${INICIO_GRAFICO.defecto}`}
        onCambio={(v) => onCambiar((e) => conFormatoInforme(e, "inicio_grafico", v === null ? undefined : String(v)))} />
    </div>
  );
}
